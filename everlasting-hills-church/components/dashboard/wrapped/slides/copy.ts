export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "1 service", "2 services": the word given is the plural. */
export function plural(n: number, word: string): string {
  return `${n} ${n === 1 ? word.replace(/s$/, "") : word}`;
}

/** Up to two initials for a name, for people without a photo. */
export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}
