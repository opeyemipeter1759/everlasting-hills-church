"use client";

import { useState } from "react";
import { HeartHandshake, Plus } from "lucide-react";
import { useMyCheckIns } from "@/lib/api/care-check-ins";
import { card } from "@/components/dashboard/member/member-home/tokens";
import { CheckInDialog } from "./CheckInDialog";
import { CheckInItem } from "./CheckInItem";
import { useIsLeader } from "./useIsLeader";

/**
 * The leader's check-in desk on the dashboard home: log a conversation with
 * any member or first-timer, and see the ones you logged. Hidden from members
 * and visitors (the API refuses them too).
 */
export function CareCheckInCard() {
  const leader = useIsLeader();
  if (!leader) return null;
  return <Desk />;
}

function Desk() {
  const [open, setOpen] = useState(false);
  const q = useMyCheckIns(3);
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section className={`${card} overflow-hidden`} aria-label="Care check-ins">
      <div className="relative overflow-hidden bg-gradient-to-br from-[#87102C] via-[#9e1a3a] to-[#5c0a1e] px-5 pb-5 pt-5 text-white">
        <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-16 left-10 h-32 w-32 rounded-full bg-[#FFB3C1]/20 blur-2xl" aria-hidden="true" />
        <div className="relative flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
            <HeartHandshake size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70">Pastoral care</p>
            <h3 className="text-base font-bold leading-snug">Check in on the church</h3>
            <p className="mt-1 text-xs leading-relaxed text-white/75">
              Called, texted or visited someone? Log how they are. It goes on their Follow Up thread under your name.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="relative mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-white text-sm font-bold text-[#87102C] shadow-lg shadow-black/10 transition hover:bg-[#FFE8ED]"
        >
          <Plus size={15} aria-hidden="true" /> Log a check-in
        </button>
      </div>

      <div className="space-y-2.5 p-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8a7e80] dark:text-white/45">Your recent check-ins</p>
        {q.isLoading ? (
          [0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/[0.05]" />)
        ) : q.isError ? (
          <p className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">Your check-ins could not be loaded.</p>
        ) : items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#E7CDD3] p-4 text-center text-xs text-[#8a7e80] dark:border-white/10 dark:text-white/45">
            Nothing logged yet. Your first check-in will show here.
          </p>
        ) : (
          <>
            {items.map((item) => <CheckInItem key={item.id} item={item} />)}
            {q.hasNextPage && (
              <button
                type="button"
                onClick={() => q.fetchNextPage()}
                disabled={q.isFetchingNextPage}
                className="w-full rounded-xl py-2 text-xs font-semibold text-[#87102C] hover:bg-[#87102C]/[0.05] disabled:opacity-60 dark:text-[#FFB3C1]"
              >
                {q.isFetchingNextPage ? "Loading…" : "Show older"}
              </button>
            )}
          </>
        )}
      </div>

      <CheckInDialog open={open} onClose={() => setOpen(false)} />
    </section>
  );
}
