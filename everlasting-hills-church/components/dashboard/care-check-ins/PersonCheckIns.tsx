"use client";

import { useState } from "react";
import { HeartHandshake, Plus } from "lucide-react";
import { usePersonCheckIns, type SubjectKind } from "@/lib/api/care-check-ins";
import { CheckInDialog } from "./CheckInDialog";
import { CheckInItem } from "./CheckInItem";
import { useIsLeader } from "./useIsLeader";
import { moodOf, whenText } from "./labels";
import { btnPrimary, hairline, iconTile, meta, skeleton, surface, titleSm } from "./ui";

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
  const latest = items[0];

  return (
    <section className={`${surface} overflow-hidden`} aria-label="Check-ins">
      <header className={`flex flex-wrap items-center gap-3 border-b px-5 py-4 ${hairline}`}>
        <span className={`${iconTile} h-9 w-9`}>
          <HeartHandshake size={16} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={titleSm}>Check-ins</h2>
          <p className={meta}>
            {latest
              ? `${items.length} logged · last ${whenText(latest.contactedAt)} · ${moodOf(latest.mood).label.toLowerCase()}`
              : "Conversations leaders have had with them"}
          </p>
        </div>
        {q.data?.person && (
          <button type="button" onClick={() => setOpen(true)} className={`${btnPrimary} h-9 px-3 text-[13px]`}>
            <Plus size={14} strokeWidth={2.5} aria-hidden="true" /> Log check-in
          </button>
        )}
      </header>

      <div className="p-5">
        {q.isLoading ? (
          <div className="space-y-3">{[0, 1].map((i) => <div key={i} className={`${skeleton} h-28`} />)}</div>
        ) : q.isError ? (
          <p className="text-sm text-rose-600 dark:text-rose-400">Check-ins could not be loaded.</p>
        ) : items.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm font-medium text-gray-900 dark:text-white">No check-ins yet</p>
            <p className={`${meta} mt-1`}>When a leader speaks with them, the conversation will be recorded here.</p>
          </div>
        ) : (
          <ol className="space-y-3">
            {items.map((item) => (
              <li key={item.id}>
                <CheckInItem item={item} hidePerson />
              </li>
            ))}
          </ol>
        )}
      </div>

      <CheckInDialog open={open} onClose={() => setOpen(false)} person={q.data?.person ?? null} />
    </section>
  );
}
