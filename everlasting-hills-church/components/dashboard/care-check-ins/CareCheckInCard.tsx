"use client";

import { useState } from "react";
import { HeartHandshake, Inbox, Plus } from "lucide-react";
import { useMyCheckIns, useMyCheckInSummary, type CheckIn } from "@/lib/api/care-check-ins";
import { CheckInDialog } from "./CheckInDialog";
import { CheckInDrawer } from "./CheckInDrawer";
import { CheckInRow } from "./CheckInRow";
import { useIsLeader } from "./useIsLeader";
import { btnPrimary, eyebrow, figure, hairline, iconTile, meta, skeleton, surface, titleSm } from "./ui";

/**
 * The leader's check-in desk on the dashboard home: their own figures, the
 * check-ins they logged recently, and the button to log another. Hidden from
 * members and visitors (the API refuses them too).
 */
export function CareCheckInCard() {
  const leader = useIsLeader();
  if (!leader) return null;
  return <Desk />;
}

function Desk() {
  const [logging, setLogging] = useState(false);
  const [viewing, setViewing] = useState<CheckIn | null>(null);
  const summary = useMyCheckInSummary();
  const q = useMyCheckIns(4);
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  const s = summary.data;

  return (
    <section className={`${surface} overflow-hidden`} aria-label="Care check-ins">
      <header className="flex items-start gap-3 p-5 pb-4">
        <span className={iconTile}>
          <HeartHandshake size={18} strokeWidth={2} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className={eyebrow}>Pastoral care</p>
          <h3 className={`${titleSm} mt-0.5`}>Member check-ins</h3>
        </div>
        <button type="button" onClick={() => setLogging(true)} className={`${btnPrimary} h-9 px-3 text-[13px]`}>
          <Plus size={14} strokeWidth={2.5} aria-hidden="true" /> Log
        </button>
      </header>

      <dl className={`grid grid-cols-3 border-y ${hairline}`}>
        <Figure label="This week" value={s?.week} loading={summary.isLoading} />
        <Figure label="30 days" value={s?.month} loading={summary.isLoading} />
        <Figure label="Flagged" value={s?.flagged} loading={summary.isLoading} accent={!!s?.flagged} />
      </dl>

      <div className="px-2.5 py-3">
        <p className={`${eyebrow} px-2.5 pb-1.5`}>Recent</p>
        {q.isLoading ? (
          <div className="space-y-2 px-2.5 py-1">
            {[0, 1, 2].map((i) => <div key={i} className={`${skeleton} h-11`} />)}
          </div>
        ) : q.isError ? (
          <p className="mx-2.5 rounded-lg bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">Your check-ins could not be loaded.</p>
        ) : items.length === 0 ? (
          <Empty onLog={() => setLogging(true)} />
        ) : (
          <>
            {items.map((item) => <CheckInRow key={item.id} item={item} onOpen={setViewing} />)}
            {q.hasNextPage && (
              <button
                type="button"
                onClick={() => q.fetchNextPage()}
                disabled={q.isFetchingNextPage}
                className="mt-1 w-full rounded-lg py-2 text-xs font-medium text-gray-500 transition hover:bg-gray-50 hover:text-gray-800 disabled:opacity-60 dark:text-white/45 dark:hover:bg-white/[0.04] dark:hover:text-white"
              >
                {q.isFetchingNextPage ? "Loading…" : "Show older"}
              </button>
            )}
          </>
        )}
      </div>

      <CheckInDialog open={logging} onClose={() => setLogging(false)} />
      <CheckInDrawer item={viewing} onClose={() => setViewing(null)} />
    </section>
  );
}

function Figure({ label, value, loading, accent }: { label: string; value?: number; loading: boolean; accent?: boolean }) {
  return (
    <div className={`border-r px-4 py-3.5 last:border-r-0 ${hairline}`}>
      <dt className={meta}>{label}</dt>
      <dd className={`${figure} mt-1.5 !text-[22px] ${accent ? "!text-[#87102C] dark:!text-[#FFB3C1]" : ""}`}>
        {loading ? <span className={`${skeleton} inline-block h-5 w-8 align-middle`} /> : (value ?? 0)}
      </dd>
    </div>
  );
}

function Empty({ onLog }: { onLog: () => void }) {
  return (
    <div className="flex flex-col items-center px-6 py-6 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-400 dark:bg-white/[0.05] dark:text-white/35">
        <Inbox size={17} aria-hidden="true" />
      </span>
      <p className="mt-3 text-sm font-medium text-gray-900 dark:text-white">No check-ins yet</p>
      <p className={`${meta} mt-1 max-w-[230px]`}>Called, texted or visited someone? Log how they are. It goes on their Follow Up thread under your name.</p>
      <button type="button" onClick={onLog} className="mt-3 text-xs font-semibold text-[#87102C] hover:underline dark:text-[#FFB3C1]">
        Log your first check-in →
      </button>
    </div>
  );
}
