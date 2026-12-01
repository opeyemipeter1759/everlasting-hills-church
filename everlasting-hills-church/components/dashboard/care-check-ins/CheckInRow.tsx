"use client";

import { ChevronRight } from "lucide-react";
import type { CheckIn } from "@/lib/api/care-check-ins";
import { agoText, FollowUpFlag, MoodAvatar } from "./bits";
import { channelOf, moodOf } from "./labels";

/**
 * A check-in as one line: face (with a mood dot), name, the start of what was
 * said, and when. Opens the full check-in.
 */
export function CheckInRow({ item, onOpen, showAuthor = false }: { item: CheckIn; onOpen: (c: CheckIn) => void; showAuthor?: boolean }) {
  const name = item.person?.name ?? "Someone no longer on record";
  const Icon = channelOf(item.channel).icon;
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:outline-none dark:hover:bg-white/[0.04] dark:focus-visible:bg-white/[0.04]"
    >
      <MoodAvatar name={name} photoUrl={item.person?.photoUrl} mood={item.mood} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-gray-900 dark:text-white">{name}</span>
          {item.needsFollowUp && <FollowUpFlag compact />}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500 dark:text-white/45">
          <Icon size={11} className="shrink-0" aria-hidden="true" />
          <span className="truncate">
            {showAuthor ? `${item.author.name} · ` : `${moodOf(item.mood).label} · `}
            {item.note}
          </span>
        </span>
      </span>
      <span className="shrink-0 text-[11px] tabular-nums text-gray-400 dark:text-white/35">{agoText(item.contactedAt)}</span>
      <ChevronRight size={14} className="shrink-0 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-gray-500 dark:text-white/20" aria-hidden="true" />
    </button>
  );
}
