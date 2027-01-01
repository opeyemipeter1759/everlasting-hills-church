import { exportDate } from "@/lib/export-date";
import { normalizePledge, pledgePlan, type Pledge } from "@/lib/api/pledges";
import { isMonthlyGiving } from "@/lib/pledge-terms";

/** The Building Project pledges as a spreadsheet: monthly giving, one-off gifts and older pledges made as a total. */

function csvCell(value: string | number | null) {
  let text = value == null ? "" : String(value);
  // A cell starting with = or @ is a formula to a spreadsheet.
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function pledgesCsv(pledges: Pledge[]) {
  const header = [
    "Full name", "Phone (WhatsApp)", "Email", "Type", "Pledge (NGN)", "Given (NGN)", "Balance (NGN)",
    "Progress", "How", "Monthly or per installment (NGN)", "Day of month", "Installment history", "Complete by",
    "Contact about pledge", "Pledged on", "Last updated",
  ];
  const rows = pledges.map((rawPledge) => {
    const pledge = normalizePledge(rawPledge);
    return [
      pledge.fullName,
      pledge.phone,
      pledge.email,
      isMonthlyGiving(pledge) ? "Monthly giving" : pledge.method === "ONE_TIME" ? "Once" : "Total",
      pledge.amount,
      pledge.amountGiven,
      pledge.balance,
      pledge.progressPercent === null ? "" : `${pledge.progressPercent}%`,
      isMonthlyGiving(pledge) ? "Monthly giving" : pledgePlan({ ...pledge, installmentAmount: null }),
      pledge.installmentAmount,
      pledge.payDay ?? "",
      pledge.installments.map((item) => `${item.givenOn}: ${item.amount}${item.note ? ` (${item.note})` : ""}`).join("; "),
      pledge.completeBy,
      pledge.contactMe ? "Yes" : "No",
      pledge.createdAt.slice(0, 10),
      pledge.updatedAt.slice(0, 10),
    ];
  });
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

export function downloadCsv(pledges: Pledge[]) {
  const url = URL.createObjectURL(new Blob([pledgesCsv(pledges)], { type: "text/csv;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url });
  link.download = `sound-media-pledges-${exportDate()}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
