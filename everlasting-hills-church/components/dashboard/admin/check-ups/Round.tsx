"use client";

import { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { CheckUpGroup, CheckUpsAdminView } from "@/lib/api/check-ups";
import { GROUP_PLURAL, field } from "@/components/dashboard/check-ups/labels";
import { RoundStatus } from "./RoundStatus";
import { CheckUpRow } from "./CheckUpRow";

type FeedbackFilter = "" | "SENT" | "WAITING";
const UNASSIGNED = "__none__";

/** The round under review or in force: where it stands, filters and the table of people. */
export function Round({ data }: { data: CheckUpsAdminView }) {
  const round = data.round!;
  const items = useMemo(() => data.items ?? [], [data.items]);
  const approved = round.status === "APPROVED";

  const [search, setSearch] = useState("");
  const [group, setGroup] = useState<CheckUpGroup | "">("");
  const [leader, setLeader] = useState("");
  const [feedback, setFeedback] = useState<FeedbackFilter>("");

  const unassigned = items.filter((i) => !i.leader).length;
  const sent = items.filter((i) => i.leader && i.feedback.count > 0).length;
  const leadersUsed = new Set(items.map((i) => i.leader?.id).filter(Boolean)).size;

  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items
      .filter((i) => !group || i.category === group)
      .filter((i) => !leader || (leader === UNASSIGNED ? !i.leader : i.leader?.id === leader))
      .filter((i) => !feedback || (feedback === "SENT" ? i.feedback.count > 0 : i.feedback.count === 0))
      .filter((i) => !term || [i.person?.name, i.person?.phone, i.leader?.name].some((v) => v?.toLowerCase().includes(term)))
      .sort((a, b) => Number(!!a.leader) - Number(!!b.leader) || (a.leader?.name ?? "").localeCompare(b.leader?.name ?? "") || (a.person?.name ?? "").localeCompare(b.person?.name ?? ""));
  }, [items, search, group, leader, feedback]);

  return (
    <div className="space-y-5">
      <RoundStatus data={data} unassigned={unassigned} leadersUsed={leadersUsed} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="People" value={items.length} />
        <Stat label="Leaders" value={leadersUsed} />
        <Stat label={approved ? "Feedback sent" : "Feedback"} value={approved ? `${sent} / ${items.length - unassigned}` : "—"} />
        <Stat label="Without a leader" value={unassigned} warn={unassigned > 0} onClick={unassigned ? () => setLeader(UNASSIGNED) : undefined} />
      </div>

      {unassigned > 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          {unassigned} {unassigned === 1 ? "person has" : "people have"} no leader: their gender isn&apos;t on record, or there is no leader of their
          gender. Pick a leader for each below, or add their gender to their profile and shuffle again.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search a name or phone" className={`${field} min-w-[200px] flex-1`} aria-label="Search" />
        <select value={group} onChange={(e) => setGroup(e.target.value as CheckUpGroup | "")} className={field} aria-label="Group">
          <option value="">Every group</option>
          {(["MEMBER", "WORKER", "VISITOR"] as const).map((g) => <option key={g} value={g}>{GROUP_PLURAL[g]}</option>)}
        </select>
        <select value={leader} onChange={(e) => setLeader(e.target.value)} className={field} aria-label="Leader">
          <option value="">Every leader</option>
          <option value={UNASSIGNED}>Without a leader</option>
          {data.leaders.filter((l) => l.count).map((l) => <option key={l.id} value={l.id}>{l.name} ({l.count})</option>)}
        </select>
        {approved && (
          <select value={feedback} onChange={(e) => setFeedback(e.target.value as FeedbackFilter)} className={field} aria-label="Feedback">
            <option value="">Any feedback</option>
            <option value="SENT">Feedback sent</option>
            <option value="WAITING">Waiting for feedback</option>
          </select>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-white/10 dark:bg-white/[0.02]">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-gray-100 text-[11px] uppercase tracking-wider text-gray-400 dark:border-white/[0.06] dark:text-white/40">
            <tr>
              <th className="px-4 py-3 font-semibold">Person</th>
              <th className="px-3 py-3 font-semibold">Group</th>
              <th className="px-3 py-3 font-semibold">Leader</th>
              <th className="px-3 py-3 font-semibold">Feedback</th>
              <th className="px-3 py-3"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
            {shown.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-gray-500 dark:text-white/45">Nobody matches these filters.</td></tr>
            ) : (
              shown.map((i) => <CheckUpRow key={i.id} item={i} leaders={data.leaders} approved={approved} />)
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500 dark:text-white/40">Showing {shown.length} of {items.length}.</p>
    </div>
  );
}

function Stat({ label, value, warn = false, onClick }: { label: string; value: number | string; warn?: boolean; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`rounded-2xl border p-4 text-left ${warn ? "border-amber-200 bg-amber-50/50 dark:border-amber-500/20 dark:bg-amber-500/[0.06]" : "border-gray-200 bg-white dark:border-white/10 dark:bg-white/[0.02]"}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-white/40">{label}</p>
      <p className="mt-1 text-2xl font-black text-gray-900 dark:text-white">{value}</p>
    </Tag>
  );
}
