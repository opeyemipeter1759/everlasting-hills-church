"use client";

import { FileText, Loader2 } from "lucide-react";
import FormModal from "@/components/ui/overlay/FormModal";
import { showToast } from "@/components/ui/toast/toast";
import { userMessageForError } from "@/lib/api/user-message";
import { dayLabel, monthLabel, naira } from "@/lib/api/leader-pledges";
import { adminStatementUrl, usePledgePayments, type PledgeRow } from "@/lib/api/pledge-admin";
import { HOW } from "../my-giving-csv";

const WHO = { online: "paid online", leader: "recorded by the leader", admin: "recorded by an admin" } as const;

/** Opens a statement in a new tab; the tab is opened first so the browser does not block it as a pop-up. */
async function openStatement(id: string) {
  const tab = window.open("", "_blank");
  try {
    const url = await adminStatementUrl(id);
    if (tab) tab.location.href = url;
    else window.location.href = url;
  } catch (err) {
    tab?.close();
    showToast.error(userMessageForError(err, "The statement couldn't be opened. Please try again."));
  }
}

/** Every payment one leader has made, with who recorded it and any bank statement they attached. */
export function LeaderPayments({ row, onClose }: { row: PledgeRow | null; onClose: () => void }) {
  const payments = usePledgePayments(row?.id ?? null);
  return (
    <FormModal open={!!row} title={row ? `${row.name}: payments` : "Payments"} subtitle={row ? `${naira(row.totalGivenKobo)} given in all` : undefined} onClose={onClose}>
      {payments.isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="animate-spin text-[#87102C]" aria-label="Loading" /></div>
      ) : payments.isError ? (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">The payments could not be loaded.</p>
      ) : !payments.data?.length ? (
        <p className="text-sm text-gray-600 dark:text-white/65">No payments yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-white/10">
          {payments.data.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold tabular-nums text-gray-900 dark:text-white">{naira(p.amountKobo)} <span className="text-sm font-normal text-gray-500 dark:text-white/50">for {monthLabel(p.periodMonth)}</span></p>
                <p className="text-xs text-gray-500 dark:text-white/50">
                  {HOW[p.method] ?? p.method} · {dayLabel(p.paidAt.slice(0, 10))} · {WHO[p.recordedBy]}{p.reference ? ` · ref ${p.reference}` : ""}{p.note ? ` · ${p.note}` : ""}
                </p>
              </div>
              {p.hasStatement && (
                <button type="button" onClick={() => openStatement(p.id)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#87102C] hover:bg-[#87102C]/[0.06] dark:text-[#FFB3C1]">
                  <FileText size={14} aria-hidden="true" /> Statement
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </FormModal>
  );
}
