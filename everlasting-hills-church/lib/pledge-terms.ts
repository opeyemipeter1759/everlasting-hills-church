import { formatNaira, pledgePlan, type Pledge } from "@/lib/api/pledges";

/**
 * A pledge in words, the same on every screen. Monthly giving with no end date
 * has no total: it reads as an amount a month on a day. A one-off gift reads
 * as an amount on a date. Older pledges, made as a total with a plan, read as
 * they did.
 */

export const ordinalDay = (day: number) => {
  const tens = day % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[day % 10] ?? "th";
  return `${day}${suffix}`;
};

const longDate = (date: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

type Terms = Pick<Pledge, "amount" | "method" | "methodOther" | "installmentAmount" | "payDay" | "completeBy">;

/** Monthly giving with no end date. */
export const isMonthlyGiving = (pledge: Pick<Pledge, "amount">) => pledge.amount === null;

/** "₦50,000 a month", or the total for any other pledge. */
export function pledgeHeadline(pledge: Terms): string {
  return isMonthlyGiving(pledge) ? `${formatNaira(pledge.installmentAmount ?? 0)} a month` : formatNaira(pledge.amount ?? 0);
}

/** When they give: "on the 5th of every month", "on 1 March 2027", or the older plan and date. */
export function pledgeWhen(pledge: Terms): string {
  if (isMonthlyGiving(pledge)) return pledge.payDay ? `on the ${ordinalDay(pledge.payDay)} of every month` : "every month";
  if (!pledge.completeBy) return pledgePlan(pledge);
  if (pledge.method === "ONE_TIME") return `given once, on ${longDate(pledge.completeBy)}`;
  return `${pledgePlan(pledge)} · to complete by ${longDate(pledge.completeBy)}`;
}
