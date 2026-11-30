"use client";

import { Search, X } from "lucide-react";
import type { CheckInFilters as Filters } from "@/lib/api/care-check-ins";
import { CHANNELS, MOODS } from "../labels";

export const NO_FILTERS: Filters = { search: "", author: "", mood: "", channel: "", kind: "", needsFollowUp: "", from: "", to: "" };

const INPUT =
  "h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-[#87102C] dark:border-white/10 dark:bg-[#161618] dark:text-white dark:[color-scheme:dark]";

interface Props {
  value: Filters;
  onChange: (f: Filters) => void;
  authors: { profileId: string; name: string; count: number }[];
}

/** Search and narrow the check-ins: by person, leader, mood, channel, flag and dates. */
export function CheckInFilters({ value, onChange, authors }: Props) {
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => onChange({ ...value, [k]: v });
  const active = Object.entries(value).some(([, v]) => !!v);

  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#161618]">
      <label className="relative block">
        <span className="sr-only">Search check-ins</span>
        <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
        <input
          value={value.search ?? ""}
          onChange={(e) => set("search", e.target.value)}
          placeholder="Search the feedback, the person or the leader"
          className={`${INPUT} w-full pl-10`}
        />
      </label>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">
        <select aria-label="Logged by" value={value.author} onChange={(e) => set("author", e.target.value)} className={INPUT}>
          <option value="">Every leader</option>
          {authors.map((a) => (
            <option key={a.profileId} value={a.profileId}>{`${a.name} (${a.count})`}</option>
          ))}
        </select>
        <select aria-label="Mood" value={value.mood} onChange={(e) => set("mood", e.target.value as Filters["mood"])} className={INPUT}>
          <option value="">Any mood</option>
          {MOODS.map((m) => <option key={m.value} value={m.value}>{`${m.emoji} ${m.label}`}</option>)}
        </select>
        <select aria-label="Channel" value={value.channel} onChange={(e) => set("channel", e.target.value as Filters["channel"])} className={INPUT}>
          <option value="">Any channel</option>
          {CHANNELS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <select aria-label="Who" value={value.kind} onChange={(e) => set("kind", e.target.value as Filters["kind"])} className={INPUT}>
          <option value="">Members & first-timers</option>
          <option value="MEMBER">Members</option>
          <option value="VISITOR">First-timers</option>
        </select>
        <select aria-label="Follow-up flag" value={value.needsFollowUp} onChange={(e) => set("needsFollowUp", e.target.value as Filters["needsFollowUp"])} className={INPUT}>
          <option value="">Flagged or not</option>
          <option value="true">Needs a follow-up</option>
          <option value="false">No follow-up needed</option>
        </select>
        <input type="date" aria-label="From" value={value.from} max={value.to || undefined} onChange={(e) => set("from", e.target.value)} className={INPUT} />
        <input type="date" aria-label="To" value={value.to} min={value.from || undefined} onChange={(e) => set("to", e.target.value)} className={INPUT} />
      </div>
      {active && (
        <button type="button" onClick={() => onChange(NO_FILTERS)} className="inline-flex items-center gap-1 text-xs font-semibold text-[#87102C] hover:underline dark:text-[#e8768a]">
          <X size={12} aria-hidden="true" /> Clear filters
        </button>
      )}
    </div>
  );
}
