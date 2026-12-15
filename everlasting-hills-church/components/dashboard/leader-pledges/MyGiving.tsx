"use client";

import { Download, FileText } from "lucide-react";
import { showToast } from "@/components/ui/toast/toast";
import { userMessageForError } from "@/lib/api/user-message";
import { dayLabel, monthLabel, naira, ownStatementUrl, type MyPledge } from "@/lib/api/leader-pledges";
import { downloadMyGiving, HOW } from "./my-giving-csv";

const link = "inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#87102C] hover:bg-[#87102C]/[0.06] dark:text-[#FFB3C1]";

/** Opens a statement in a new tab; the tab is opened first so a phone does not block it as a pop-up. */
async function openStatement(id: string) {
  const tab = window.open("", "_blank");
  try {
    const url = await ownStatementUrl(id);
    if (tab) tab.location.href = url;
    else window.location.href = url;
  } catch (err) {
    tab?.close();
    showToast.error(userMessageForError(err, "The statement couldn't be opened. Please try again."));
  }
}

/** Everything a leader has given towards their pledge, newest first. Once recorded, a payment cannot be deleted. */
export function MyGiving({ pledge, campaignTitle }: { pledge: MyPledge; campaignTitle: string }) {
  const total = pledge.payments.reduce((s, p) => s + p.amountKobo, 0);

  return (
    <section aria-labelledby="my-giving-title" className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="my-giving-title" className="text-base font-bold text-gray-900 dark:text-white">My giving</h2>
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{naira(total)} given</p>
          <button type="button" onClick={() => downloadMyGiving(pledge, campaignTitle)} className={link}><Download size={14} aria-hidden="true" /> Download CSV</button>
        </div>
      </div>
      {pledge.payments.length === 0 ? (
        <p className="mt-2 text-sm text-gray-600 dark:text-white/65">Nothing given yet. Online gifts appear here by themselves; record a transfer or cash gift under &quot;Record a payment&quot; above.</p>
      ) : (
        <ul className="mt-3 divide-y divide-gray-100 dark:divide-white/10">
          {pledge.payments.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold tabular-nums text-gray-900 dark:text-white">{naira(p.amountKobo)} <span className="text-sm font-normal text-gray-500 dark:text-white/50">for {monthLabel(p.periodMonth)}</span></p>
                <p className="text-xs text-gray-500 dark:text-white/50">
                  {HOW[p.method] ?? p.method} · {dayLabel(p.paidAt.slice(0, 10))}{p.recordedByYou ? " · recorded by you" : ""}{p.note ? ` · ${p.note}` : ""}
                </p>
              </div>
              {p.hasStatement && (
                <button type="button" onClick={() => openStatement(p.id)} className={link}><FileText size={14} aria-hidden="true" /> Statement</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
