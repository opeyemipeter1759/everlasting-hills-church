"use client";

import { useState } from "react";
import { List, Plus } from "lucide-react";
import { dayLabel, naira, ordinalDay } from "@/lib/api/leader-pledges";
import type { PledgeRow } from "@/lib/api/pledge-admin";
import { StatusBadge } from "../StatusBadge";
import { LeaderPayments } from "./LeaderPayments";
import { RecordPayment } from "./RecordPayment";

const FILTERS = ["ALL", "OVERDUE", "DUE", "PARTIAL", "PAID"] as const;

/** Each leader's pledge for the month: expected, received, Paid, Partial, Due or Overdue, and recording a payment. */
export function MonthTable({ rows, month }: { rows: PledgeRow[]; month: string }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("ALL");
  const [paying, setPaying] = useState<PledgeRow | null>(null);
  const [viewing, setViewing] = useState<PledgeRow | null>(null);
  const shown = rows.filter((r) => filter === "ALL" || r.status === filter);
  const count = (f: string) => (f === "ALL" ? rows.length : rows.filter((r) => r.status === f).length);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
        {FILTERS.map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${filter === f ? "bg-[#87102C] text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-white/10 dark:text-white/75"}`}>
            {f === "ALL" ? "All" : f[0] + f.slice(1).toLowerCase()} ({count(f)})
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500 dark:border-white/10 dark:text-white/50">No pledges here.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-white/10">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:bg-white/[0.04] dark:text-white/50">
              <tr><th className="px-4 py-3">Leader</th><th className="px-4 py-3 text-right">Expected</th><th className="px-4 py-3 text-right">Received</th><th className="px-4 py-3 text-right">Total given</th><th className="px-4 py-3">Due</th><th className="px-4 py-3">Status</th><th className="px-4 py-3"><span className="sr-only">Record</span></th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/[0.06]">
              {shown.map((r) => (
                <tr key={r.id} className="align-top text-gray-800 dark:text-white/85">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#111] dark:text-white">{r.name}</p>
                    <p className="text-xs text-gray-500 dark:text-white/50">{naira(r.monthlyAmountKobo)} on the {r.dueDay ? ordinalDay(r.dueDay) : "?"}{r.pledgeStatus !== "ACTIVE" ? ` · ${r.pledgeStatus.toLowerCase()}` : ""}</p>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{naira(r.expectedKobo)}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">{naira(r.receivedKobo)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{naira(r.totalGivenKobo)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{r.dueDate ? dayLabel(r.dueDate) : "n/a"}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button type="button" onClick={() => setViewing(r)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-gray-700 hover:bg-gray-100 dark:text-white/75 dark:hover:bg-white/10">
                      <List size={13} aria-hidden="true" /> Payments
                    </button>
                    <button type="button" onClick={() => setPaying(r)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-[#87102C] hover:bg-[#87102C]/[0.06] dark:text-[#FFB3C1]">
                      <Plus size={13} aria-hidden="true" /> Record payment
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <RecordPayment row={paying} month={month} onClose={() => setPaying(null)} />
      <LeaderPayments row={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
