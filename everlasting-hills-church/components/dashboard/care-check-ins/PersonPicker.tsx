"use client";

import { useState } from "react";
import { ChevronRight, Search, UserRound } from "lucide-react";
import { MemberAvatar } from "@/components/ui/display/MemberAvatar";
import { useDebounced } from "@/components/dashboard/follow-up/MasterListToolbar";
import { useCheckInPeople, type CheckInPerson, type SubjectKind } from "@/lib/api/care-check-ins";
import { whenText } from "./labels";

const KINDS: { value: SubjectKind | ""; label: string }[] = [
  { value: "", label: "Everyone" },
  { value: "MEMBER", label: "Members" },
  { value: "VISITOR", label: "First-timers" },
];

/** Step one of a check-in: find the member or first-timer, by name, phone or email. */
export function PersonPicker({ onPick }: { onPick: (p: CheckInPerson) => void }) {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<SubjectKind | "">("");
  const settled = useDebounced(search).trim();
  const q = useCheckInPeople(settled, settled.length >= 2);
  const people = (q.data ?? []).filter((p) => !kind || p.kind === kind);

  return (
    <div className="space-y-3">
      <label className="relative block">
        <span className="sr-only">Search the church</span>
        <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
        <input
          autoFocus
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Name, phone number or email"
          className="h-11 w-full rounded-xl border border-gray-200 bg-white pl-10 pr-3 text-sm outline-none transition focus:border-[#87102C] focus:ring-2 focus:ring-[#87102C]/15 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
        />
      </label>
      <div className="flex gap-1.5" role="radiogroup" aria-label="Who to show">
        {KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            role="radio"
            aria-checked={kind === k.value}
            onClick={() => setKind(k.value)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              kind === k.value ? "bg-[#87102C] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/[0.06] dark:text-white/65"
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>

      <div className="max-h-[50vh] min-h-[180px] overflow-y-auto rounded-xl border border-gray-100 dark:border-white/[0.07]">
        {settled.length < 2 ? (
          <Hint icon text="Start typing to find anyone in the church: members and first-timers." />
        ) : q.isLoading ? (
          <div className="space-y-2 p-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-gray-100 dark:bg-white/[0.05]" />)}
          </div>
        ) : q.isError ? (
          <Hint text="The search failed. Check your connection and try again." />
        ) : people.length === 0 ? (
          <Hint text={`No one matches “${settled}”.`} />
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-white/[0.06]">
            {people.map((p) => (
              <li key={`${p.kind}:${p.id}`}>
                <button
                  type="button"
                  onClick={() => onPick(p)}
                  className="group flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-[#87102C]/[0.04] dark:hover:bg-white/[0.04]"
                >
                  <MemberAvatar name={p.name} photoUrl={p.photoUrl} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">{p.name}</span>
                      <KindBadge kind={p.kind} label={p.label} />
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-gray-500 dark:text-white/45">
                      {[p.groups.join(", ") || null, p.lastCheckInAt ? `Last check-in ${whenText(p.lastCheckInAt)}` : "No check-ins yet"]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <ChevronRight size={16} className="text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-[#87102C]" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function KindBadge({ kind, label }: { kind: SubjectKind; label: string }) {
  const tone =
    kind === "VISITOR"
      ? "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300"
      : "bg-[#87102C]/[0.07] text-[#87102C] dark:bg-[#87102C]/25 dark:text-[#FFB3C1]";
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${tone}`}>{label}</span>;
}

function Hint({ text, icon }: { text: string; icon?: boolean }) {
  return (
    <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 px-6 text-center text-sm text-gray-500 dark:text-white/45">
      {icon && <UserRound size={22} className="text-gray-300 dark:text-white/25" aria-hidden="true" />}
      {text}
    </div>
  );
}
