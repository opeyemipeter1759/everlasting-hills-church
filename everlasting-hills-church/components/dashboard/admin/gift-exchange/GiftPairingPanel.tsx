"use client";

import { useState } from "react";
import { Loader2, Lock, Shuffle, Unlock } from "lucide-react";
import { showToast } from "@/components/ui/toast/toast";
import { useApproveGiftDraw, useGiftDraw, useRedoGiftDraw, useReopenGiftDraw, type GiftDraw } from "@/lib/api/gift-exchange-draw";
import { GiftDrawChanges, StatusBadge } from "./GiftDrawNotices";
import GiftPairGroupCard from "./GiftPairGroupCard";
import GiftDrawCountdownControls from "./GiftDrawCountdownControls";
import GiftPartnerEmails from "./GiftPartnerEmails";
import GiftRemoveFromPairs from "./GiftRemoveFromPairs";
import { GROUP_LABEL, btnOutline, btnSolid, failed, when } from "./gift-pairing-ui";

/**
 * Gift partners. Admins control the countdown, shuffle one circle per group,
 * adjust who buys for whom, then approve so members can see their partner.
 */
export default function GiftPairingPanel() {
  const { data, isLoading, isError, refetch } = useGiftDraw();

  return (
    <section aria-labelledby="gift-pairs-title" className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-white/10 dark:bg-white/[0.02]">
      <header className="flex flex-wrap items-center gap-3 border-b border-gray-100 px-4 py-4 sm:px-5 dark:border-white/[0.06]">
        <h2 id="gift-pairs-title" className="min-w-0 flex-1 text-base font-bold text-[#111] dark:text-white">Gift partners</h2>
        {data?.draw && <StatusBadge approved={data.draw.status === "APPROVED"} />}
      </header>

      {isLoading ? (
        <div className="flex justify-center py-12 text-gray-400"><Loader2 className="animate-spin" aria-label="Loading" /></div>
      ) : isError || !data ? (
        <div role="alert" className="p-6 text-sm text-gray-700 dark:text-white/75">
          The pairs could not load. <button type="button" onClick={() => refetch()} className="font-semibold underline">Try again</button>
        </div>
      ) : !data.draw ? (
        <div className="px-5 py-8 text-sm text-gray-600 dark:text-white/65">
          <p>Pair members when you&apos;re ready. The system shuffles the registered members; you can adjust pairs before approval. Members only see their match once you approve.</p>
          <GiftDrawCountdownControls opensAt={data.opensAt} />
        </div>
      ) : (
        <DrawBody draw={data.draw} />
      )}
    </section>
  );
}

function DrawBody({ draw }: { draw: GiftDraw }) {
  const redo = useRedoGiftDraw();
  const approve = useApproveGiftDraw();
  const reopen = useReopenGiftDraw();
  const [confirming, setConfirming] = useState(false);
  const draft = draw.status === "DRAFT";
  const busy = redo.isPending || approve.isPending || reopen.isPending;
  const total = draw.groups.reduce((n, g) => n + g.pairs.length, 0);

  return (
    <div className="space-y-5 px-4 py-5 sm:px-5">
      <p className="text-sm text-gray-600 dark:text-white/65">
        {draft
          ? "Each person buys a gift for the person beside their name. Change anyone's partner with the menu, or reshuffle a group. Members see nothing until you approve."
          : `Approved ${draw.approvedAt ? when(draw.approvedAt) : ""}. Members can now see who they're buying for. Remove one person below, or reopen to make other changes.`}
      </p>

      <GiftDrawChanges draw={draw} />

      {!draft && <GiftPartnerEmails key={draw.approvedAt} total={total} />}

      {!draft && <GiftRemoveFromPairs groups={draw.groups} />}

      <div className="grid gap-4 lg:grid-cols-2">
        {draw.groups.map((g) => (
          <GiftPairGroupCard key={g.group} group={g.group} pairs={g.pairs} draft={draft} busy={busy}
            onShuffle={() => redo.mutate(g.group, { onSuccess: () => showToast.success(`${GROUP_LABEL[g.group]} reshuffled.`), onError: failed })} />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-4 dark:border-white/[0.06]">
        {draft ? (
          confirming ? (
            <>
              <p className="w-full text-sm font-semibold text-[#111] dark:text-white">
                Approve {total} pair{total === 1 ? "" : "s"}? Every member will see who they&apos;re buying for.
              </p>
              <button type="button" disabled={busy} className={btnSolid}
                onClick={() => approve.mutate(undefined, {
                  onSuccess: () => { setConfirming(false); showToast.success("Pairs approved. Members can now see their partner."); },
                  onError: failed,
                })}>
                {approve.isPending ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Lock size={13} aria-hidden="true" />} Yes, approve
              </button>
              <button type="button" disabled={busy} className={btnOutline} onClick={() => setConfirming(false)}>Cancel</button>
            </>
          ) : (
            <>
              <button type="button" disabled={busy || total === 0} className={btnSolid} onClick={() => setConfirming(true)}>
                <Lock size={13} aria-hidden="true" /> Approve pairs
              </button>
              <button type="button" disabled={busy} className={btnOutline}
                onClick={() => redo.mutate(undefined, { onSuccess: () => showToast.success("Everyone reshuffled."), onError: failed })}>
                {redo.isPending ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Shuffle size={13} aria-hidden="true" />} Reshuffle everyone
              </button>
            </>
          )
        ) : (
          <button type="button" disabled={busy} className={btnOutline}
            onClick={() => reopen.mutate(undefined, { onSuccess: () => showToast.success("Reopened. Members won't see partners until you approve again."), onError: failed })}>
            {reopen.isPending ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Unlock size={13} aria-hidden="true" />} Reopen to make changes
          </button>
        )}
      </div>
    </div>
  );
}
