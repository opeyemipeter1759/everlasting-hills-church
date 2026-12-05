"use client";

import { ArrowRight, Shuffle } from "lucide-react";
import { showToast } from "@/components/ui/toast/toast";
import { useSetGiftReceiver, type GiftDraw, type GiftPairGroup } from "@/lib/api/gift-exchange-draw";
import { GROUP_LABEL, btnOutline, failed } from "./gift-pairing-ui";

/** One group's circle: who buys for whom, with a menu to change each partner while the draw is a draft. */
export default function GiftPairGroupCard({ group, pairs, draft, busy, onShuffle }: {
  group: GiftPairGroup;
  pairs: GiftDraw["groups"][number]["pairs"];
  draft: boolean;
  busy: boolean;
  onShuffle: () => void;
}) {
  const setReceiver = useSetGiftReceiver();
  const people = [...pairs].map((p) => ({ id: p.receiverId, name: p.receiverName })).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="rounded-xl border border-gray-200 dark:border-white/10">
      <div className="flex items-center gap-2 border-b border-gray-100 px-4 py-3 dark:border-white/[0.06]">
        <h3 className="min-w-0 flex-1 text-sm font-bold text-[#111] dark:text-white">
          {GROUP_LABEL[group]} <span className="font-semibold text-gray-400">· {pairs.length}</span>
        </h3>
        {draft && pairs.length > 1 && (
          <button type="button" disabled={busy || setReceiver.isPending} onClick={onShuffle} className={btnOutline}>
            <Shuffle size={13} aria-hidden="true" /> Reshuffle
          </button>
        )}
      </div>
      {pairs.length === 0 ? (
        <p className="px-4 py-6 text-center text-xs text-gray-500 dark:text-white/45">Nobody to pair in this group (it needs at least two people).</p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-white/[0.06]">
          {pairs.map((p) => (
            <li key={p.giverId} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-4 py-2.5 text-sm">
              <span className="truncate font-semibold text-[#111] dark:text-white">{p.giverName}</span>
              <ArrowRight size={14} className="text-gray-400" aria-label="buys for" />
              {draft ? (
                <>
                  <label htmlFor={`recv-${p.giverId}`} className="sr-only">Who {p.giverName} buys for</label>
                  <select id={`recv-${p.giverId}`} value={p.receiverId} disabled={busy || setReceiver.isPending}
                    onChange={(e) => setReceiver.mutate({ giverId: p.giverId, receiverId: e.target.value }, {
                      onSuccess: () => showToast.success("Partner changed. The person who had them now buys for " + p.receiverName + "."),
                      onError: failed,
                    })}
                    className="h-9 min-w-0 rounded-lg border border-gray-200 bg-gray-50 px-2 text-sm text-[#111] outline-none focus:border-[#87102C]/40 disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.04] dark:text-white">
                    {people.filter((m) => m.id !== p.giverId).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </>
              ) : (
                <span className="truncate text-gray-700 dark:text-white/80">{p.receiverName}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
