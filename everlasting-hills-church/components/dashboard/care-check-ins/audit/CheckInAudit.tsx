"use client";

import { useState } from "react";
import { Download, HeartHandshake, RefreshCw } from "lucide-react";
import { useDebounced } from "@/components/dashboard/follow-up/MasterListToolbar";
import { useAllCheckIns, useCheckInAuthors, type CheckInFilters as Filters } from "@/lib/api/care-check-ins";
import { CheckInItem } from "../CheckInItem";
import { CheckInFilters, NO_FILTERS } from "./CheckInFilters";
import { CheckInStats } from "./CheckInStats";
import { downloadCheckInsCsv } from "./export-csv";

const BTN =
  "inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/5";

/** First Timers → Leader feedback: every conversation leaders logged with members and first-timers, and who logged it. */
export function CheckInAudit() {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const search = useDebounced(filters.search ?? "").trim();
  const q = useAllCheckIns({ ...filters, search });
  const authors = useCheckInAuthors();
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-4 xs:p-6 dark:border-white/10 dark:bg-[#161618]">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#87102C] via-[#c23a5b] to-[#87102C]/30" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-[#87102C]/10 dark:bg-[#87102C]/15">
              <HeartHandshake size={19} className="text-[#87102C] dark:text-[#e8768a]" />
            </span>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white">Leader feedback</h1>
              <p className="mt-1 max-w-xl text-sm text-gray-500 dark:text-white/50">
                Every conversation leaders logged with members and first-timers: how the person was, what was said, and who logged it.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => downloadCheckInsCsv(items)} disabled={!items.length} className={BTN}>
              <Download size={12} /> Export
            </button>
            <button type="button" onClick={() => q.refetch()} className={BTN}>
              <RefreshCw size={12} className={q.isFetching ? "animate-spin" : ""} /> Refresh
            </button>
          </div>
        </div>
      </div>

      <CheckInStats />
      <CheckInFilters value={filters} onChange={setFilters} authors={authors.data ?? []} />

      {q.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/[0.05]" />)}
        </div>
      ) : q.isError ? (
        <p className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
          The check-ins could not be loaded. Check your connection and press Refresh.
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-white/15 dark:text-white/50">
          No check-ins match. Leaders log them from their dashboard home.
        </p>
      ) : (
        <>
          <ul className="grid gap-3 lg:grid-cols-2">
            {items.map((item) => (
              <li key={item.id}>
                <CheckInItem item={item} linkPerson />
              </li>
            ))}
          </ul>
          {q.hasNextPage && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => q.fetchNextPage()}
                disabled={q.isFetchingNextPage}
                className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60 dark:border-white/15 dark:text-white/80 dark:hover:bg-white/5"
              >
                {q.isFetchingNextPage ? "Loading…" : "Show older"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
