export function makeTestTitle(prefix: string, seed: string): string {
  const alphabet = "bcdfghjklmnpqrvy";
  const suffix = [...seed.replaceAll("-", "").slice(0, 8)].map((character) => alphabet[Number.parseInt(character, 16)]).join("");
  return `${prefix} qz${suffix}`;
}
