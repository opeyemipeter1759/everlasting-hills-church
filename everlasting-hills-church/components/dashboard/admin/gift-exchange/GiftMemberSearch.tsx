"use client";

import { Search, X } from "lucide-react";

export interface GiftPerson { id: string; name: string; note?: string }

/** Search for a person and pick them; once picked, shows who with a way to change it. */
export default function GiftMemberSearch({ label, query, onQuery, results, status, picked, onPick, disabled }: {
  label: string;
  query: string;
  onQuery: (q: string) => void;
  results: GiftPerson[];
  /** Shown instead of results: a hint, loading, an error, or no match. */
  status: string | null;
  picked: GiftPerson | null;
  onPick: (p: GiftPerson | null) => void;
  disabled?: boolean;
}) {
  if (picked) {
    return (
      <div className="max-w-sm">
        <p className="text-xs font-semibold text-gray-600 dark:text-white/65">{label}</p>
        <p className="mt-1 flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-[#111] dark:border-white/10 dark:bg-[#181316] dark:text-white">
          <span className="min-w-0 flex-1 truncate">{picked.name}</span>
          <button type="button" disabled={disabled} onClick={() => onPick(null)} aria-label={`Clear ${picked.name}`}
            className="rounded p-1 text-gray-500 hover:text-[#87102C] disabled:opacity-50 dark:text-white/60">
            <X size={14} aria-hidden="true" />
          </button>
        </p>
      </div>
    );
  }
  return (
    <div className="max-w-sm">
      <label className="block text-xs font-semibold text-gray-600 dark:text-white/65">
        {label}
        <span className="relative mt-1 block">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Type a name" autoComplete="off"
            className="h-10 w-full rounded-lg border border-gray-200 bg-white pl-9 pr-2 text-sm text-gray-900 outline-none focus:border-[#87102C]/40 dark:border-white/10 dark:bg-[#181316] dark:text-white" />
        </span>
      </label>
      {status ? (
        <p role="status" className="mt-1 text-xs text-gray-500 dark:text-white/50">{status}</p>
      ) : results.length > 0 && (
        <ul className="mt-1 max-h-56 divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200 bg-white dark:divide-white/[0.06] dark:border-white/10 dark:bg-[#181316]">
          {results.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onPick(p)}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[#111] hover:bg-gray-50 dark:text-white dark:hover:bg-white/[0.04]">
                <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                {p.note && <span className="shrink-0 text-xs text-gray-500 dark:text-white/50">{p.note}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
