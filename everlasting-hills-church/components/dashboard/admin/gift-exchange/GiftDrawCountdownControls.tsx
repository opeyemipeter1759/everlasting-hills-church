"use client";

import { useEffect, useState } from "react";
import { Clock3, Loader2, Shuffle } from "lucide-react";
import { showToast } from "@/components/ui/toast/toast";
import { useSetGiftDrawTarget, useShuffleGiftDrawNow, useStartGiftCountdown } from "@/lib/api/gift-exchange-draw";
import { btnOutline, btnSolid, failed, when } from "./gift-pairing-ui";

const LAGOS_OFFSET_MS = 60 * 60 * 1000;

function toLagosInput(iso: string) {
  return new Date(Date.parse(iso) + LAGOS_OFFSET_MS).toISOString().slice(0, 16);
}

function fromLagosInput(value: string) {
  return new Date(`${value}:00+01:00`).toISOString();
}

/** Admin controls for setting the deadline, starting a three-hour countdown, or shuffling now. */
export default function GiftDrawCountdownControls({ opensAt }: { opensAt: string }) {
  const [target, setTarget] = useState(() => toLagosInput(opensAt));
  const start = useStartGiftCountdown();
  const adjust = useSetGiftDrawTarget();
  const shuffle = useShuffleGiftDrawNow();
  const busy = start.isPending || adjust.isPending || shuffle.isPending;
  const expired = Date.parse(opensAt) <= Date.now();

  useEffect(() => setTarget(toLagosInput(opensAt)), [opensAt]);

  return (
    <div className="mt-4 space-y-3 rounded-xl bg-gray-50 p-4 dark:bg-white/[0.04]">
      <p className="text-sm text-gray-600 dark:text-white/65">
        {expired ? "The countdown is complete. Pairing waits for you to shuffle." : `The countdown ends ${when(opensAt)}. Pairing waits for you to shuffle.`}
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[220px] flex-1 text-xs font-semibold text-gray-600 dark:text-white/65">
          Countdown deadline (Lagos time)
          <input type="datetime-local" value={target} onChange={(e) => setTarget(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-gray-200 bg-white px-2 text-sm text-gray-900 dark:border-white/10 dark:bg-[#181316] dark:text-white" />
        </label>
        <button type="button" disabled={busy || !target} className={btnOutline}
          onClick={() => adjust.mutate(fromLagosInput(target), {
            onSuccess: () => showToast.success("Countdown deadline updated."),
            onError: failed,
          })}>
          <Clock3 size={14} aria-hidden="true" /> Save deadline
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} className={btnOutline}
          onClick={() => start.mutate(undefined, {
            onSuccess: () => showToast.success("Three-hour countdown started."),
            onError: failed,
          })}>
          {start.isPending ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Clock3 size={14} aria-hidden="true" />}
          Start 3-hour countdown
        </button>
        <button type="button" disabled={busy} className={btnSolid}
          onClick={() => shuffle.mutate(undefined, {
            onSuccess: () => showToast.success("Countdown stopped. Members shuffled into draft pairs."),
            onError: failed,
          })}>
          {shuffle.isPending ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Shuffle size={14} aria-hidden="true" />}
          Shuffle now
        </button>
      </div>
    </div>
  );
}
