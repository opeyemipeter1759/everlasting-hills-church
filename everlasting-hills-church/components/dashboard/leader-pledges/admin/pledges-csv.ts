import { datedFilename } from "@/lib/export-date";
import { monthLabel, ordinalDay } from "@/lib/api/leader-pledges";
import type { PledgeRow } from "@/lib/api/pledge-admin";

const STATUS: Record<string, string> = { PAID: "Paid", PARTIAL: "Partial", DUE: "Due", OVERDUE: "Overdue", NONE: "Nothing due" };

/** One CSV cell, quoted when needed; a leading = + - @ is defused so a spreadsheet does not run it. */
export function cell(value: string | number | null) {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** The month's pledges, one row per leader, with who has not pledged after them. */
export function pledgesCsv(rows: PledgeRow[], month: string, notPledged: { name: string }[]) {
  const header = ["Leader", "Email", "Phone", "Month", "Monthly pledge (NGN)", "Due day", "Expected (NGN)", "Received (NGN)", "Total given (NGN)", "Status", "Pledge status"];
  const lines = rows.map((r) => [
    r.name, r.email, r.phone, monthLabel(month), r.monthlyAmountKobo / 100, r.dueDay ? ordinalDay(r.dueDay) : null,
    r.expectedKobo / 100, r.receivedKobo / 100, r.totalGivenKobo / 100, STATUS[r.status], r.pledgeStatus.toLowerCase(),
  ]);
  const missing = notPledged.map((l) => [l.name, null, null, monthLabel(month), null, null, null, null, null, "Not pledged", null]);
  return [header, ...lines, ...missing].map((row) => row.map(cell).join(",")).join("\n");
}

export function downloadPledgesCsv(rows: PledgeRow[], month: string, notPledged: { name: string }[]) {
  const url = URL.createObjectURL(new Blob([pledgesCsv(rows, month, notPledged)], { type: "text/csv;charset=utf-8" }));
  Object.assign(document.createElement("a"), { href: url, download: datedFilename(`leader-pledges-${month}`, "csv") }).click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
