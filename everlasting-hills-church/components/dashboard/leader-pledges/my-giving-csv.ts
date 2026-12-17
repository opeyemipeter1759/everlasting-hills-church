import { datedFilename } from "@/lib/export-date";
import { monthLabel, type MyPledge } from "@/lib/api/leader-pledges";
import { cell } from "./admin/pledges-csv";

export const HOW: Record<string, string> = { PAYSTACK: "Online (Paystack)", FLUTTERWAVE: "Online (Flutterwave)", OPAY: "Online (OPay)", TRANSFER: "Bank transfer", CASH: "Cash", OTHER: "Other" };

/** Everything a leader has given, oldest first, with the total at the bottom. */
export function myGivingCsv(pledge: MyPledge, campaignTitle: string) {
  const rows = [...pledge.payments].sort((a, b) => a.paidAt.localeCompare(b.paidAt));
  const total = rows.reduce((s, p) => s + p.amountKobo, 0);
  const lines = [
    [`${campaignTitle}: my giving`],
    ["Date given", "Towards", "Amount (NGN)", "How", "Statement attached", "Note"],
    ...rows.map((p) => [p.paidAt.slice(0, 10), monthLabel(p.periodMonth), p.amountKobo / 100, HOW[p.method] ?? p.method, p.hasStatement ? "Yes" : "No", p.note]),
    [],
    ["Total given", null, total / 100],
    ["Monthly pledge", null, pledge.monthlyAmountKobo / 100],
    ["Pledge started", monthLabel(pledge.startMonth)],
  ];
  return lines.map((row) => row.map(cell).join(",")).join("\n");
}

export function downloadMyGiving(pledge: MyPledge, campaignTitle: string) {
  const url = URL.createObjectURL(new Blob([myGivingCsv(pledge, campaignTitle)], { type: "text/csv;charset=utf-8" }));
  Object.assign(document.createElement("a"), { href: url, download: datedFilename("my-pledge-giving", "csv") }).click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
