"use client";

import { useState } from "react";
import { HeartHandshake, Plus } from "lucide-react";
import { usePersonCheckIns, type SubjectKind } from "@/lib/api/care-check-ins";
import { CheckInDialog } from "./CheckInDialog";
import { CheckInItem } from "./CheckInItem";
import { useIsLeader } from "./useIsLeader";
import { whenText } from "./labels";

/**
 * Every check-in leaders logged about one person, on their profile. Leaders
 * only: a member opening someone's record never sees what was said.
 */
export function PersonCheckIns({ kind, id }: { kind: SubjectKind; id: string }) {
  const leader = useIsLeader();
  if (!leader) return null;
  return <History kind={kind} id={id} />;
}

function History({ kind, id }: { kind: SubjectKind; id: string }) {
  const [open, setOpen] = useState(false);
  const q = usePersonCheckIns(kind, id);
  const items = q.data?.items ?? [];

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.04]" aria-label="Check-ins">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFE8ED] text-[#87102C] dark:bg-[#87102C]/25 dark:text-[#FFB3C1]">
            <HeartHandshake size={16} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-gray-900 dark:text-white">Check-ins</h2>
            <p className="text-xs text-gray-500 dark:text-white/45">
              {items.length
                ? `${items.length} logged · last ${whenText(items[0].contactedAt)}`
                : "Conversations leaders have had with them"}
            </p>
          </div>
        </div>
        {q.data?.person && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#87102C] px-3.5 text-xs font-semibold text-white hover:bg-[#6E0C24]"
          >
            <Plus size={14} aria-hidden="true" /> Log a check-in
          </button>
        )}
      </header>

      {q.isLoading ? (
        <div className="h-24 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/[0.05]" />
      ) : q.isError ? (
        <p className="text-sm text-rose-600 dark:text-rose-400">Check-ins could not be loaded.</p>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-200 p-5 text-center text-sm text-gray-500 dark:border-white/10 dark:text-white/45">
          No one has logged a check-in with them yet.
        </p>
      ) : (
        <ol className="relative space-y-3 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-gray-200 dark:before:bg-white/10">
          {items.map((item) => (
            <li key={item.id} className="relative pl-6">
              <span className="absolute left-0 top-5 h-[15px] w-[15px] rounded-full border-[3px] border-white bg-[#87102C] dark:border-[#1c1c1e]" aria-hidden="true" />
              <CheckInItem item={item} hidePerson />
            </li>
          ))}
        </ol>
      )}

      <CheckInDialog open={open} onClose={() => setOpen(false)} person={q.data?.person ?? null} />
    </section>
  );
}
