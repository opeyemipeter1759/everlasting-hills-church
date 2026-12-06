export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "1 service", "2 services": the word given is the plural. */
export function plural(n: number, word: string): string {
  return `${n.toLocaleString()} ${n === 1 ? word.replace(/s$/, "") : word}`;
}

/** Up to two initials for a name, for people without a photo. */
export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}

/** "Sunday, 11 January", in Lagos time. */
export function lagosDay(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" })
    .formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("weekday")}, ${get("day")} ${get("month")}`;
}
