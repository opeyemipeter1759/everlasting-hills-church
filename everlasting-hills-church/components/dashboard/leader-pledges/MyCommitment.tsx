"use client";

import { useState } from "react";
import Link from "next/link";
import { CreditCard, History, Pause, Pencil, Play } from "lucide-react";
import FormModal from "@/components/ui/overlay/FormModal";
import { dayLabel, monthLabel, naira, ordinalDay, usePledgeAction, type MyPledge, type Provider, type Together } from "@/lib/api/leader-pledges";
import { GiveModal } from "./GiveModal";
import { PledgeForm } from "./PledgeForm";
import { PledgeTotals } from "./PledgeTotals";
import { StatusBadge } from "./StatusBadge";

const btn = "inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-[#87102C] hover:bg-[#87102C]/[0.06] dark:text-[#FFB3C1]";

interface Props {
  campaign: { id: string; title: string; minPledgeKobo: number; startMonth: string; endMonth: string | null };
  pledge: MyPledge;
  providers: Provider[];
  together?: Together;
  /** On the dashboard home: a link to the full page with the giving history. */
  historyLink?: boolean;
}

/** A leader's pledge once made: amount, day, next due date, what they have given so far, this month's standing once something is due, and what they can do about it. */
export function MyCommitment({ campaign, pledge, providers, together, historyLink }: Props) {
  const action = usePledgeAction();
  const [editing, setEditing] = useState(false);
  const [giving, setGiving] = useState(false);
  const m = pledge.thisMonth;
  const given = pledge.payments.reduce((sum, p) => sum + p.amountKobo, 0);
  const left = Math.max(m.expectedKobo - m.receivedKobo, 0);

  return (
    <section aria-labelledby="my-commitment-title" className="rounded-2xl border border-[#E7CDD3]/60 bg-white p-5 dark:border-white/[0.09] dark:bg-white/[0.05] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#87102C] dark:text-[#FFB3C1]">My Commitment · {campaign.title}</p>
          <h2 id="my-commitment-title" className="mt-1 text-2xl font-bold tabular-nums text-[#111] dark:text-white">
            {naira(pledge.monthlyAmountKobo)} <span className="text-sm font-semibold text-gray-500 dark:text-white/50">on the {ordinalDay(pledge.dueDay)} of every month</span>
          </h2>
          {pledge.status === "PAUSED" && <p className="mt-1 text-sm font-semibold text-amber-700 dark:text-amber-300">Paused</p>}
          {pledge.nextDueDate && <p className="mt-1 text-sm text-gray-600 dark:text-white/65">Next due: {dayLabel(pledge.nextDueDate)}</p>}
          {pledge.upcomingChange && (
            <p className="mt-1 text-xs text-gray-500 dark:text-white/50">
              From {monthLabel(pledge.upcomingChange.fromMonth)}: {pledge.upcomingChange.status === "ACTIVE" ? `${naira(pledge.upcomingChange.monthlyAmountKobo)} on the ${ordinalDay(pledge.upcomingChange.dueDay)}` : pledge.upcomingChange.status.toLowerCase()}
            </p>
          )}
        </div>
        <div className="w-full rounded-xl bg-gray-50 px-4 py-3 text-sm dark:bg-white/[0.04] sm:w-auto sm:min-w-64">
          <h3 className="font-bold text-gray-800 dark:text-white/85">My pledge so far</h3>
          <dl className="mt-2 space-y-1 text-gray-600 dark:text-white/65">
            <div className="flex justify-between gap-6"><dt>Pledged every month</dt><dd className="font-bold tabular-nums text-gray-900 dark:text-white">{naira(pledge.monthlyAmountKobo)}</dd></div>
            <div className="flex justify-between gap-6"><dt>Given so far</dt><dd className="font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{naira(given)}</dd></div>
          </dl>
          {(m.expectedKobo > 0 || m.receivedKobo > 0) && (
            <div className="mt-3 border-t border-gray-200 pt-2 dark:border-white/10">
              <p className="flex items-center gap-2 font-semibold text-gray-800 dark:text-white/85">{monthLabel(m.month)} <StatusBadge status={m.status} /></p>
              <p className="mt-1 tabular-nums text-gray-600 dark:text-white/65">{naira(m.receivedKobo)} of {naira(m.expectedKobo)}</p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 empty:hidden"><PledgeTotals together={together} /></div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setGiving(true)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24]">
          <CreditCard size={15} aria-hidden="true" /> {left > 0 ? `Give (${naira(left)} left this month)` : "Give"}
        </button>
        <button type="button" onClick={() => setEditing(true)} className={btn}><Pencil size={14} aria-hidden="true" /> Edit</button>
        {pledge.status === "ACTIVE" ? (
          <button type="button" onClick={() => action.mutate("pause")} disabled={action.isPending} className={btn}><Pause size={14} aria-hidden="true" /> Pause</button>
        ) : (
          <button type="button" onClick={() => action.mutate("resume")} disabled={action.isPending} className={btn}><Play size={14} aria-hidden="true" /> Resume</button>
        )}
        {historyLink && <Link href="/dashboard/my-pledge" className={btn}><History size={14} aria-hidden="true" /> My giving</Link>}
      </div>

      {giving && <GiveModal open onClose={() => setGiving(false)} pledge={pledge} providers={providers} />}
      <FormModal open={editing} title="Change my commitment" subtitle="Applies from your next unpaid month" onClose={() => setEditing(false)}>
        <PledgeForm campaign={campaign} pledge={pledge} onDone={() => setEditing(false)} />
      </FormModal>
    </section>
  );
}
