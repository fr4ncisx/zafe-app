import { foldForSearch } from "@/lib/search";

/**
 * Reads what kind of thing a notice is, and which attributes it carries, out of
 * the text the person wrote.
 *
 * Two rules shape this file, both from the owner:
 *
 * 1. There is no list of things people lose. Exclusion lists cover grammar,
 *    generic descriptions, and common location words; categories are discovered
 *    from each title at runtime.
 * 2. Nothing is invented. A notice gets the category its text supports, and no
 *    category at all when the text does not make one stand out.
 *
 * Known limitation: this is statistics over one notice, not a language model. It
 * is good at "perdí las llaves" and poor at "cosa brown". `TAGGER=llm` is the
 * documented upgrade, and this file is the seam where it lands.
 */

/**
 * Words that say nothing about what was lost.
 *
 * Three groups: Spanish grammar, the verbs people use when they report losing
 * or finding something, and the generic nouns they reach for when they do not
 * want to name the object. None of them is a category, and none of them is a
 * thing anybody loses. The vocabulary of real categories is never written here,
 * it is discovered from what people write.
 */
const FUNCTION_WORDS = new Set([
  // Grammar.
  "aqui", "algo", "algun", "alli", "ante", "antes", "aquel", "asi", "cada",
  "como", "con", "contra", "cual", "cuando", "debe", "deben", "del", "desde",
  "donde", "dos", "durante", "ella", "ellos", "entre", "era", "eran", "eres",
  "esta", "estaba", "estan", "estar", "este", "esto", "estoy", "estuv", "fue",
  "fueron", "habia", "hace", "hacen", "hasta", "hay", "la", "las", "le",
  "les", "lo", "los", "mas", "me", "mi", "mis", "mientras", "muy", "nada",
  "nadie", "ni", "no", "nos", "nuestra", "nuestro", "nunca", "o", "otro",
  "para", "pero", "poco", "por", "porque", "primera", "primero", "pude",
  "pudo", "que", "quedo", "quien", "se", "segun", "ser", "si", "sido",
  "siempre", "sin", "sobre", "sola", "solo", "son", "soy", "su", "sus", "tal",
  "tambien", "tanto", "tenia", "tengo", "tiene", "tienen", "todo", "todos",
  "tras", "tu", "tus", "un", "una", "uno", "unos", "usted", "va", "van", "ver",
  "vez", "y", "ya",
  // Verbs of reporting a loss or a find. Without these, "perdi" outranks the
  // thing that was actually lost.
  "ayuda", "ayudo", "busco", "cayo", "deje", "dejo", "devuelvo", "encontre",
  "encontrada", "encontrado", "extravie", "extravio", "necesito", "ofreces",
  "ofrezco", "perdia", "perdida", "perdido", "perdi", "pierde", "pierdo",
  "quiero", "tiene", "tienes",
  // Generic nouns and vague places. These are what people write when they do
  // not want to name the object, and they make terrible categories.
  "asunto", "avenida", "aviso", "avisos", "calle", "camino", "caso", "cosa",
  "cosas", "detalle", "detalles", "dia", "domingo", "largo", "lugar", "manana",
  "forma", "fotos", "foto", "imagen", "medida", "mensaje", "momento", "noche",
  "parte", "publicacion", "publicado", "publicada", "ruta", "tarde", "tiempo", "zona", "ayer", "hoy",
  // Calendar: months and days.
  "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
  "septiembre", "setiembre", "octubre", "noviembre", "diciembre",
  "lunes", "martes", "miercoles", "jueves", "viernes", "sabado",
  // Temporal and interaction filler.
  "semana", "pasado", "pasada", "proximo", "proxima", "mediodia", "madrugada",
  "temprano", "despues", "alrededor", "inmediaciones", "favor", "gracias",
  "contacto", "telefono", "celular", "comunicarse", "recompensa",
]);

/**
 * Descriptors and place words are useful for search, but not for naming the
 * object in a filter. Keeping this list semantic rather than object-based lets
 * new kinds of lost things remain discoverable without turning every adjective
 * into a category.
 */
const NON_OBJECT_TERMS = new Set([
  "amarillo", "azul", "blanco", "bordado", "brillante", "cerca", "chico",
  "chica", "grande", "gris", "marron", "mediano", "mediana", "negro",
  "naranja", "nuevo", "nueva", "pequeno", "pequena", "rojo", "roja",
  "verde", "viejo", "vieja", "terminal", "plaza", "parque", "vereda",
  "barrio", "centro", "esquina", "estacion", "colectivo", "ruta", "santa",
  "bulevar", "boulevard", "costanera", "peatonal", "paseo", "puente",
]);

const LOCATION_TERMS = new Set([
  "terminal", "plaza", "parque", "vereda", "barrio", "centro", "esquina",
  "estacion", "colectivo", "ruta", "santa", "bulevar", "boulevard",
  "costanera", "peatonal", "paseo", "puente",
]);

/** A term shorter than this is an initial or a number, not a thing. */
const MIN_TERM_LENGTH = 4;

/** Longest term kept, so one pasted paragraph cannot become a category. */
const MAX_TERM_LENGTH = 24;

/** Terms attached to a notice as tags. */
const MAX_TAGS = 5;

/** How much a mention is worth, by where it appears. */
const TITLE_WEIGHT = 3;
const DESCRIPTION_WEIGHT = 1;

/**
 * A term has to reach this to become the category. One mention in the title is
 * the minimum: a word buried once in a long description is not what the notice
 * is about.
 */
const MIN_CATEGORY_SCORE = TITLE_WEIGHT;

export type TaggerInput = {
  title: string;
  description: string;
  locationLabel: string;
};

function locationTerms(locationLabel: string): Set<string> {
  return new Set(
    foldForSearch(locationLabel)
      .split(/[^a-z0-9]+/)
      .filter(
        (term) =>
          term.length >= MIN_TERM_LENGTH &&
          term.length <= MAX_TERM_LENGTH &&
          !/^\d+$/.test(term),
      )
      .map(normalizeTerm),
  );
}

/**
 * Detects keyboard-mashing or random non-words.
 */
export function isGibberishTerm(term: string): boolean {
  if (term.length < MIN_TERM_LENGTH) return true;

  const vowels = (term.match(/[aeiou]/g) || []).length;
  if (vowels === 0) return true;

  if (vowels / term.length < 0.20 && term.length >= 6) return true;
  if (vowels / term.length > 0.85 && term.length >= 6) return true;

  if (/[bcdfghjklmnpqrstvwxyz]{4,}/.test(term)) return true;

  if (/(.)\1{2,}/.test(term)) return true;

  if (/(.{2,3})\1{1,}/.test(term) && term.length >= 5) return true;

  if (/^(..+)\1+$/.test(term)) return true;

  if (/^(?:as|sa|da|ad|sd|ds){2,}[a-z]?$/i.test(term)) return true;

  if (/^[asdfghjkl]{5,}$/.test(term) && !/^[a-z]*(?:lla|cha|aja|ala|ada|aza)[a-z]*$/.test(term) && (term.includes("asd") || term.includes("sda") || term.includes("dsa") || term.includes("asdf"))) {
    return true;
  }

  const mashingPatterns = [
    /^[asdfghjkl]{6,}$/,
    /^[qwertyuiop]{6,}$/,
    /^[zxcvbnm]{5,}$/,
  ];
  if (mashingPatterns.some((pattern) => pattern.test(term)) && vowels <= 1) {
    return true;
  }

  return false;
}

/**
 * Folds a term to a single form so "llaves" and "llave" do not become two
 * categories.
 *
 * It only removes a trailing "s", never "es", because stripping the plural of
 * "dientes" the usual way leaves "dient". It is a heuristic and it is allowed to
 * be wrong: the worst case is a category and a tag that almost match.
 */
export function normalizeTerm(term: string): string {
  if (term.length > MIN_TERM_LENGTH && term.endsWith("s") && !term.endsWith("ss")) {
    return term.slice(0, -1);
  }

  return term;
}

/** Splits text into terms worth scoring. Exported for the tests. */
export function tokenize(text: string): string[] {
  const folded = foldForSearch(text);

  return folded
    .split(/[^a-z0-9]+/)
    .filter((term) => {
      if (term.length < MIN_TERM_LENGTH || term.length > MAX_TERM_LENGTH) {
        return false;
      }

      if (/^\d+$/.test(term)) {
        return false;
      }

      if (FUNCTION_WORDS.has(term)) {
        return false;
      }

      if (isGibberishTerm(term)) {
        return false;
      }

      return true;
    })
    .map(normalizeTerm)
    .filter((term) => term.length >= MIN_TERM_LENGTH && !isGibberishTerm(term));
}

/** Weighted frequency of title and description terms, best first. */
export function scoreTerms(input: TaggerInput): { term: string; score: number }[] {
  const scores = new Map<string, number>();
  /** Where the term first shows up in the title, which decides a tie. */
  const firstSeen = new Map<string, number>();
  const excludedLocationTerms = locationTerms(input.locationLabel);

  const add = (text: string, weight: number, trackPosition: boolean) => {
    const terms = tokenize(text).filter((term) => !excludedLocationTerms.has(term));

    terms.forEach((term, index) => {
      scores.set(term, (scores.get(term) ?? 0) + weight);

      if (trackPosition && !firstSeen.has(term)) {
        firstSeen.set(term, index);
      }
    });
  };

  add(input.title, TITLE_WEIGHT, true);
  add(input.description, DESCRIPTION_WEIGHT, false);

  return [...scores.entries()]
    .map(([term, score]) => ({ term, score }))
    .sort((a, b) => {
      // Score first.
      if (b.score !== a.score) {
        return b.score - a.score;
      }

      // Then word order in the title. Breaking a tie alphabetically or by
      // length would hand the category to whichever noun happened to be longer.
      const positionA = firstSeen.get(a.term) ?? Number.MAX_SAFE_INTEGER;
      const positionB = firstSeen.get(b.term) ?? Number.MAX_SAFE_INTEGER;

      if (positionA !== positionB) {
        return positionA - positionB;
      }

      return b.term.length - a.term.length || a.term.localeCompare(b.term);
    });
}

/**
 * What kind of thing this notice is, or null when the text does not say.
 *
 * A null category is an honest answer. Filling it with the most common thing
 * anyone ever loses would be worse than showing no category.
 */
export function suggestCategory(input: TaggerInput): string | null {
  const [best] = scoreTerms({ ...input, description: "" }).filter(
    (entry) =>
      !NON_OBJECT_TERMS.has(entry.term) && !LOCATION_TERMS.has(entry.term),
  );

  if (!best || best.score < MIN_CATEGORY_SCORE) {
    return null;
  }

  return best.term;
}

/**
 * The attributes the notice carries. The category is left out, because a chip
 * repeating the category is noise.
 */
export function suggestTags(input: TaggerInput): string[] {
  const category = suggestCategory(input);

  return scoreTerms(input)
    .filter(
      (entry) =>
        entry.term !== category &&
        !LOCATION_TERMS.has(entry.term),
    )
    .slice(0, MAX_TAGS)
    .map((entry) => entry.term);
}

/** Both answers at once, which is what the create service needs. */
export function readListing(input: TaggerInput): { category: string | null; tags: string[] } {
  const category = suggestCategory(input);

  return { category, tags: suggestTags(input) };
}
