"use client";

import { useState } from "react";
import { Loader2, UserMinus } from "lucide-react";
import { showToast } from "@/components/ui/toast/toast";
import { useGiftEmailStatus, useRemoveFromGiftPairs, type GiftDraw } from "@/lib/api/gift-exchange-draw";
import { btnOutline, btnSolid, failed } from "./gift-pairing-ui";

/** Takes one member out of the approved pairs: the person buying for them gets their partner instead, and is emailed. */
export default function GiftRemoveFromPairs({ groups }: { groups: GiftDraw["groups"] }) {
  const remove = useRemoveFromGiftPairs();
  const { data: emails } = useGiftEmailStatus();
  const [memberId, setMemberId] = useState("");

  // Someone in a circle of two can't leave without stranding the other.
  const pairs = groups.filter((g) => g.pairs.length > 2).flatMap((g) => g.pairs);
  if (pairs.length === 0) return null;
  const people = [...pairs].sort((a, b) => a.giverName.localeCompare(b.giverName));
  const leaving = pairs.find((p) => p.giverId === memberId);
  const before = pairs.find((p) => p.receiverId === memberId);

  const submit = () =>
    remove.mutate(memberId, {
      onSuccess: ({ changed }) => {
        setMemberId("");
        const now = `${changed.giverName} now buys for ${changed.receiverName}`;
        if (changed.emailed) showToast.success(`${now} and has been emailed.`);
        else if (changed.partnersEmailed) showToast.success(`${now}. They could not be emailed, so please tell them.`);
        else showToast.success(`${now}.`);
      },
      onError: failed,
    });

  return (
    <div className="space-y-3 rounded-xl bg-gray-50 p-4 dark:bg-white/[0.04]">
      <h3 className="text-sm font-bold text-[#111] dark:text-white">Remove someone from the pairs</h3>
      <label className="block max-w-sm text-xs font-semibold text-gray-600 dark:text-white/65">
        Member to remove
        <select value={memberId} disabled={remove.isPending} onChange={(e) => setMemberId(e.target.value)}
          className="mt-1 h-10 w-full rounded-lg border border-gray-200 bg-white px-2 text-sm text-gray-900 dark:border-white/10 dark:bg-[#181316] dark:text-white">
          <option value="">Choose a member</option>
          {people.map((p) => <option key={p.giverId} value={p.giverId}>{p.giverName}</option>)}
        </select>
      </label>
      {leaving && before && (
        <>
          <p className="text-sm text-gray-700 dark:text-white/75">
            <strong>{before.giverName}</strong> will buy for <strong>{leaving.receiverName}</strong> instead of {leaving.giverName}.
            {emails?.emailedAt ? ` ${before.giverName} will be emailed the change.` : ""} No other pair changes. {leaving.giverName} is not
            emailed, so please tell them yourself.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={remove.isPending} className={btnSolid} onClick={submit}>
              {remove.isPending ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <UserMinus size={13} aria-hidden="true" />} Yes, remove {leaving.giverName}
            </button>
            <button type="button" disabled={remove.isPending} className={btnOutline} onClick={() => setMemberId("")}>Cancel</button>
          </div>
        </>
      )}
    </div>
  );
}
