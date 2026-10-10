const PROHIBITED_PATTERNS: RegExp[] = [
  /\b(porno|pornografia|pornografico|porn)\b/i,
  /\b(garcha|garchar|garcharon|garchada|garcho)\b/i,
  /\b(coger|cojer|cogieron|cojieron|cogida|cojida)\b/i,
  /\b(teta|tetas|goma|gomas|pecho|pechos)\b/i,
  /\b(culo|culos|orto|ortos|trasero)\b/i,
  /\b(pija|pijas|verga|vergas|chota|chotas|pito|pitos)\b/i,
  /\b(concha|conchas|vagina|vaginas|pene|penes)\b/i,
  /\b(anal|anales|sexo|sexual|sexuales)\b/i,
  /\b(petera|peteras|petear|pete)\b/i,
  /\b(masturbar|masturbacion|paja|pajas)\b/i,
  /\b(semen|acabar|acabo)\b/i,
  /\b(desnuda|desnudo|desnudos|desnudas|en bolas|nudes)\b/i,
];

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/7/g, "t")
    .replace(/[$]/g, "s")
    .replace(/[@]/g, "a");
}

export function containsProhibitedText(input: string): boolean {
  if (!input || input.trim().length === 0) {
    return false;
  }

  const normalized = normalizeText(input);

  for (const pattern of PROHIBITED_PATTERNS) {
    if (pattern.test(normalized)) {
      return true;
    }
  }

  const collapsed = normalized.replace(/[^a-z0-9]/g, "");
  for (const pattern of PROHIBITED_PATTERNS) {
    const source = pattern.source.replace(/^\\b|\\b$/g, "");
    if (new RegExp(source, "i").test(collapsed)) {
      return true;
    }
  }

  return false;
}
