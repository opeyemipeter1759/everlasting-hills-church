"use client";

import { useState } from "react";
import { Download, HeartHandshake, RefreshCw, SearchX } from "lucide-react";
import { useDebounced } from "@/components/dashboard/follow-up/MasterListToolbar";
import { useAllCheckIns, useCheckInAuthors, type CheckIn, type CheckInFilters as Filters } from "@/lib/api/care-check-ins";
import { CheckInDrawer } from "../CheckInDrawer";
import { btnTool, hairline, iconTile, meta, skeleton, surface, titleLg } from "../ui";
import { CheckInFilters, NO_FILTERS } from "./CheckInFilters";
import { CheckInStats } from "./CheckInStats";
import { CheckInTable } from "./CheckInTable";
import { downloadCheckInsCsv } from "./export-csv";

/** Audit Log → Check-in feedback: every conversation leaders logged with members and first-timers, and who logged it. */
export function CheckInAudit() {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [viewing, setViewing] = useState<CheckIn | null>(null);
  const search = useDebounced(filters.search ?? "").trim();
  const q = useAllCheckIns({ ...filters, search });
  const authors = useCheckInAuthors();
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className={iconTile}>
            <HeartHandshake size={18} aria-hidden="true" />
          </span>
          <div>
            <h1 className={titleLg}>Check-in feedback</h1>
            <p className={`${meta} mt-1 max-w-xl text-[13px]`}>
              Conversations leaders logged with members and first-timers: how each person was, what was said, and who logged it.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => downloadCheckInsCsv(items)} disabled={!items.length} className={btnTool}>
            <Download size={13} aria-hidden="true" /> Export CSV
          </button>
          <button type="button" onClick={() => q.refetch()} className={btnTool}>
            <RefreshCw size={13} className={q.isFetching ? "animate-spin" : ""} aria-hidden="true" /> Refresh
          </button>
        </div>
      </header>

      <CheckInStats />

      <section className={`${surface} overflow-hidden`} aria-label="Check-ins">
        <div className={`border-b p-4 ${hairline}`}>
          <CheckInFilters value={filters} onChange={setFilters} authors={authors.data ?? []} />
        </div>

        {q.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 6 }).map((_, i) => <div key={i} className={`${skeleton} h-14`} />)}</div>
        ) : q.isError ? (
          <p className="m-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            The check-ins could not be loaded. Check your connection and press Refresh.
          </p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gray-100 text-gray-400 dark:bg-white/[0.05] dark:text-white/35">
              <SearchX size={18} aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-medium text-gray-900 dark:text-white">No check-ins found</p>
            <p className={`${meta} mt-1`}>Try clearing the filters. Leaders log check-ins from their dashboard home.</p>
          </div>
        ) : (
          <CheckInTable items={items} onOpen={setViewing} />
        )}

        {items.length > 0 && (
          <footer className={`flex items-center justify-between gap-3 border-t px-4 py-3 ${hairline}`}>
            <p className={meta}>
              Showing <span className="font-medium tabular-nums text-gray-800 dark:text-white/80">{items.length}</span>
              {q.hasNextPage ? " so far" : items.length === 1 ? " check-in" : " check-ins"}
            </p>
            {q.hasNextPage && (
              <button type="button" onClick={() => q.fetchNextPage()} disabled={q.isFetchingNextPage} className={btnTool}>
                {q.isFetchingNextPage ? "Loading…" : "Load more"}
              </button>
            )}
          </footer>
        )}
      </section>

      <CheckInDrawer item={viewing} onClose={() => setViewing(null)} linkPerson />
    </div>
  );
}
