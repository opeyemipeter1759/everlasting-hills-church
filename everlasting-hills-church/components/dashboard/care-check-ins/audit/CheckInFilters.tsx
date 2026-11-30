"use client";

import { Search, X } from "lucide-react";
import type { CheckInFilters as Filters } from "@/lib/api/care-check-ins";
import { CHANNELS, MOODS } from "../labels";
import { field } from "../ui";

export const NO_FILTERS: Filters = { search: "", author: "", mood: "", channel: "", kind: "", needsFollowUp: "", from: "", to: "" };

const SELECT = `${field} h-9 cursor-pointer pr-8 text-[13px]`;

interface Props {
  value: Filters;
  onChange: (f: Filters) => void;
  authors: { profileId: string; name: string; count: number }[];
}

/** The toolbar above the feed: search, then narrow by leader, wellbeing, channel, who, flag and dates. */
export function CheckInFilters({ value, onChange, authors }: Props) {
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => onChange({ ...value, [k]: v });
  const count = Object.entries(value).filter(([k, v]) => k !== "search" && !!v).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input
            value={value.search ?? ""}
            onChange={(e) => set("search", e.target.value)}
            aria-label="Search check-ins"
            placeholder="Search feedback, people or leaders"
            className={`${field} h-9 pl-9 text-[13px]`}
          />
        </div>
        {(count > 0 || value.search) && (
          <button
            type="button"
            onClick={() => onChange(NO_FILTERS)}
            className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-white/50 dark:hover:bg-white/[0.06] dark:hover:text-white"
          >
            <X size={13} aria-hidden="true" /> Clear{count ? ` (${count})` : ""}
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-7">
        <select aria-label="Logged by" value={value.author} onChange={(e) => set("author", e.target.value)} className={SELECT}>
          <option value="">All leaders</option>
          {authors.map((a) => (
            <option key={a.profileId} value={a.profileId}>{`${a.name} · ${a.count}`}</option>
          ))}
        </select>
        <select aria-label="Wellbeing" value={value.mood} onChange={(e) => set("mood", e.target.value as Filters["mood"])} className={SELECT}>
          <option value="">Any wellbeing</option>
          {MOODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
        <select aria-label="Channel" value={value.channel} onChange={(e) => set("channel", e.target.value as Filters["channel"])} className={SELECT}>
          <option value="">Any channel</option>
          {CHANNELS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <select aria-label="Who" value={value.kind} onChange={(e) => set("kind", e.target.value as Filters["kind"])} className={SELECT}>
          <option value="">Everyone</option>
          <option value="MEMBER">Members</option>
          <option value="VISITOR">First-timers</option>
        </select>
        <select aria-label="Follow-up" value={value.needsFollowUp} onChange={(e) => set("needsFollowUp", e.target.value as Filters["needsFollowUp"])} className={SELECT}>
          <option value="">Any status</option>
          <option value="true">Needs follow-up</option>
          <option value="false">No follow-up</option>
        </select>
        <input type="date" aria-label="From" value={value.from} max={value.to || undefined} onChange={(e) => set("from", e.target.value)} className={`${field} h-9 text-[13px]`} />
        <input type="date" aria-label="To" value={value.to} min={value.from || undefined} onChange={(e) => set("to", e.target.value)} className={`${field} h-9 text-[13px]`} />
      </div>
    </div>
  );
}
