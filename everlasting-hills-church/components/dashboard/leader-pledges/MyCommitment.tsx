"use client";

import { useState } from "react";
import { CreditCard, Loader2, Pause, Pencil, Play, X } from "lucide-react";
import ConfirmDialog from "@/components/ui/overlay/ConfirmDialog";
import FormModal from "@/components/ui/overlay/FormModal";
import { showToast } from "@/components/ui/toast/toast";
import { userMessageForError } from "@/lib/api/user-message";
import { dayLabel, monthLabel, naira, ordinalDay, usePayPledge, usePledgeAction, type MyPledge, type Provider } from "@/lib/api/leader-pledges";
import { PledgeForm } from "./PledgeForm";
import { StatusBadge } from "./StatusBadge";

const btn = "inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-[#87102C] hover:bg-[#87102C]/[0.06] dark:text-[#FFB3C1]";

interface Props {
  campaign: { id: string; title: string; minPledgeKobo: number; startMonth: string; endMonth: string | null };
  pledge: MyPledge;
  providers: Provider[];
}

/** A leader's pledge once made: amount, day, next due date, this month's standing, and what they can do about it. */
export function MyCommitment({ campaign, pledge, providers }: Props) {
  const action = usePledgeAction();
  const pay = usePayPledge();
  const [editing, setEditing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const m = pledge.thisMonth;
  const left = Math.max(m.expectedKobo - m.receivedKobo, 0);

  async function payWith(provider?: Provider["id"]) {
    try {
      const { authorizationUrl } = await pay.mutateAsync({ provider });
      window.location.href = authorizationUrl;
    } catch (err) {
      showToast.error(userMessageForError(err, "The payment could not be started. Please try again."));
    }
  }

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
        <div className="rounded-xl bg-gray-50 px-4 py-3 text-sm dark:bg-white/[0.04]">
          <p className="flex items-center gap-2 font-semibold text-gray-800 dark:text-white/85">{monthLabel(m.month)} <StatusBadge status={m.status} /></p>
          <p className="mt-1 tabular-nums text-gray-600 dark:text-white/65">{naira(m.receivedKobo)} of {naira(m.expectedKobo)}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {left > 0 && providers.length > 0 && (
          providers.length === 1 ? (
            <button type="button" onClick={() => payWith(providers[0].id)} disabled={pay.isPending} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24] disabled:opacity-60">
              {pay.isPending ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <CreditCard size={15} aria-hidden="true" />} Pay this month ({naira(left)})
            </button>
          ) : (
            providers.map((p) => (
              <button key={p.id} type="button" onClick={() => payWith(p.id)} disabled={pay.isPending} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24] disabled:opacity-60">
                <CreditCard size={15} aria-hidden="true" /> Pay {naira(left)} with {p.label}
              </button>
            ))
          )
        )}
        <button type="button" onClick={() => setEditing(true)} className={btn}><Pencil size={14} aria-hidden="true" /> Edit</button>
        {pledge.status === "ACTIVE" ? (
          <button type="button" onClick={() => action.mutate("pause")} disabled={action.isPending} className={btn}><Pause size={14} aria-hidden="true" /> Pause</button>
        ) : (
          <button type="button" onClick={() => action.mutate("resume")} disabled={action.isPending} className={btn}><Play size={14} aria-hidden="true" /> Resume</button>
        )}
        <button type="button" onClick={() => setCancelling(true)} className={btn}><X size={14} aria-hidden="true" /> Cancel pledge</button>
      </div>

      <FormModal open={editing} title="Change my commitment" subtitle="Applies from your next unpaid month" onClose={() => setEditing(false)}>
        <PledgeForm campaign={campaign} pledge={pledge} onDone={() => setEditing(false)} />
      </FormModal>
      <ConfirmDialog
        open={cancelling}
        title="Cancel your pledge?"
        description="It stops from your next unpaid month. What you have already given stays recorded. You can make a new pledge later."
        confirmLabel="Cancel pledge"
        cancelLabel="Keep it"
        tone="danger"
        loading={action.isPending}
        onConfirm={async () => {
          await action.mutateAsync("cancel");
          setCancelling(false);
        }}
        onCancel={() => setCancelling(false)}
      />
    </section>
  );
}
