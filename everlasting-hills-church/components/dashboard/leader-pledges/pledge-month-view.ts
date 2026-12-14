import { addMonths, amountFor, committedThrough, monthLabel, ordinalDay, type LeaderPledge } from "@/lib/api/leader-pledges";
import { csvCell } from "./csv";

/** Months to pick from: the first pledge's month through a year ahead, newest first. */
export function monthOptions(pledges: LeaderPledge[], current: string): string[] {
  const starts = pledges.map((p) => p.startMonth).sort();
  const last = [addMonths(current, 12), ...pledges.flatMap((p) => p.months.map((m) => m.month))].sort().reverse()[0];
  const out: string[] = [];
  for (let m = starts[0] && starts[0] < current ? starts[0] : current; m <= last; m = addMonths(m, 1)) out.push(m);
  return out.reverse();
}

/** One leader's line for a month: their regular amount, what they committed that month, and everything so far. */
export function rowFor(p: LeaderPledge, month: string, current: string) {
  const own = p.months.find((m) => m.month === month);
  return { pledge: p, regular: p.amount, forMonth: amountFor(p, month), different: !!own, monthNote: own?.note ?? null, soFar: committedThrough(p, current) };
}

/**
 * The chosen month's pledges as CSV, one row per leader. Everyone here pledged
 * as a leader, so the role column says so rather than their admin rank.
 */
export function buildingPledgesCsv(pledges: LeaderPledge[], month: string, current: string) {
  const header = ["Name", "Email", "Role", "Month", "Pledge for the month (NGN)", "Regular monthly pledge (NGN)", "Pays on", "Committed so far (NGN)", "Note", "Pledged on"];
  const rows = pledges
    .map((p) => rowFor(p, month, current))
    .filter((r) => r.forMonth > 0)
    .map((r) => [
      r.pledge.name, r.pledge.email, "Leader", monthLabel(month), r.forMonth, r.regular,
      r.pledge.dayOfMonth ? `the ${ordinalDay(r.pledge.dayOfMonth)}` : null, r.soFar,
      [r.monthNote, r.pledge.note].filter(Boolean).join(" / ") || null, r.pledge.createdAt.slice(0, 10),
    ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}
