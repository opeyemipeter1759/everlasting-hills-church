"use client";

import { useEffect, useState } from "react";
import { HandCoins } from "lucide-react";
import FormModal from "@/components/ui/overlay/FormModal";
import { usePledgeAction, useMyPledge, type Me } from "@/lib/api/leader-pledges";
import { MyCommitment } from "./MyCommitment";
import { PledgeForm } from "./PledgeForm";
import { PledgeTotals } from "./PledgeTotals";

/**
 * Leaders' pledges on the dashboard home, for leaders only (the API answers
 * { eligible: false } to everyone else and this renders nothing).
 *
 * Until a leader pledges to the active campaign: a card at the top that cannot
 * be dismissed, and the form opens by itself unless they chose "Remind me
 * later" (three days, kept on the server). Once pledged: "My Commitment".
 */
export function LeaderPledgeHome() {
  const { data } = useMyPledge();
  const snooze = usePledgeAction();
  const [open, setOpen] = useState(false);
  const [autoOpened, setAutoOpened] = useState(false);
  const live = (data?.eligible ? data : null) as Extract<Me, { eligible: true }> | null;

  useEffect(() => {
    if (live?.prompt && !autoOpened) {
      setOpen(true);
      setAutoOpened(true);
    }
  }, [live?.prompt, autoOpened]);

  if (!live?.campaign) return null;
  const { campaign, pledge } = live;
  if (pledge) return <MyCommitment campaign={campaign} pledge={pledge} providers={live.providers} together={live.together} historyLink />;

  return (
    <>
      <section aria-labelledby="pledge-banner-title" className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#3f0615] via-[#87102C] to-[#b8182f] p-5 text-white shadow-lg shadow-[#87102C]/20 sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25"><HandCoins size={20} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#f2b84b]">Leaders · {campaign.title}</p>
            <h2 id="pledge-banner-title" className="mt-1 text-lg font-bold">Make your monthly commitment</h2>
            {campaign.description && <p className="mt-1 text-sm text-white/80">{campaign.description}</p>}
          </div>
          <button type="button" onClick={() => setOpen(true)} className="min-h-11 w-full rounded-xl bg-[#f2b84b] px-5 text-sm font-bold text-[#3a0612] hover:bg-[#ffc85e] sm:w-auto">
            Make my commitment
          </button>
        </div>
      </section>
      {live.together && <section aria-label="Leaders' pledges so far" className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03]"><PledgeTotals together={live.together} /></section>}
      <FormModal open={open} title="My monthly commitment" subtitle={campaign.title} onClose={() => setOpen(false)}>
        <div className="space-y-4">
          <PledgeForm campaign={campaign} onDone={() => setOpen(false)} />
          <button
            type="button"
            onClick={() => {
              snooze.mutate("snooze");
              setOpen(false);
            }}
            className="w-full rounded-xl py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 dark:text-white/70 dark:hover:bg-white/10"
          >
            Remind me later
          </button>
        </div>
      </FormModal>
    </>
  );
}
