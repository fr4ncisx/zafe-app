import type { RedactionBox, RecognizedLine } from "@/validations/photo-review";

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
const documentContext = /\b(DNI|DOCUMENTO|IDENTIDAD|IDENTITY|TRAMITE|PASAPORTE|PASSPORT|TARJETA|CREDITO|DEBITO|VISA|MASTERCARD|CARD|CVV|CVC|CBU|CVU|IBAN)\b/;
const sensitiveLabel = /\b(DNI|DOCUMENT\s*(?:NO|NUMBER|NUMERO)|TRAMITE|DOMICILIO|ADDRESS|NACIMIENTO|BIRTH|VENCIMIENTO|VENCE|VALID|EXPIR|CVV|CVC|SECURITY|SEGURIDAD|CBU|CVU|IBAN|CUENTA|ACCOUNT|FIRMA|SIGNATURE|SEXO|SEX|EJEMPLAR|CUIL|CUIT|NACIONALIDAD|NATIONALITY)\b/;

export function detectSensitiveRegions(lines: RecognizedLine[]): RedactionBox[] {
  if (!documentContext.test(lines.map((line) => normalize(line.text)).join(" "))) return [];
  const regions: RedactionBox[] = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const text = normalize(line.text);
    const sensitive = sensitiveLabel.test(text);
    const numeric = /\d(?:[\s.\-/]*\d){2,}/.test(text);
    if (sensitive || numeric || /[A-Z0-9<]{15,}/.test(text)) {
      const wholeField = /\b(DOMICILIO|ADDRESS|NACIMIENTO|BIRTH|FIRMA|SIGNATURE|NACIONALIDAD|NATIONALITY)\b/.test(text);
      const numericWords = line.words?.filter((word) => /\d|[A-Z<]{15,}/.test(normalize(word.text)));
      if (numeric && !wholeField && numericWords?.length) regions.push(...numericWords.map((word) => word.box));
      else regions.push(line.box);
    }
    if (sensitive && !/\d/.test(text) && lines[index + 1]) {
      const next = lines[index + 1];
      const near = next.box.y >= line.box.y && next.box.y <= line.box.y + line.box.height * 3;
      const nextText = normalize(next.text);
      if (near && !/\b(NOMBRE|NAME|APELLIDO|SURNAME)\b/.test(nextText) && /\b(DOMICILIO|ADDRESS|FIRMA|SIGNATURE)\b/.test(text)) regions.push(next.box);
    }
  }
  return regions.filter((box, index) => regions.findIndex((other) => other.x === box.x && other.y === box.y && other.width === box.width && other.height === box.height) === index);
}
