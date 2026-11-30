"use client";

import { useEffect, useState } from "react";
import { CornerDownLeft, Search, UserRound } from "lucide-react";
import { useDebounced } from "@/components/dashboard/follow-up/MasterListToolbar";
import { useCheckInPeople, type CheckInPerson, type SubjectKind } from "@/lib/api/care-check-ins";
import { KindLabel, MoodAvatar } from "./bits";
import { whenText } from "./labels";
import { field, hairline, meta, skeleton } from "./ui";

const KINDS: { value: SubjectKind | ""; label: string }[] = [
  { value: "", label: "Everyone" },
  { value: "MEMBER", label: "Members" },
  { value: "VISITOR", label: "First-timers" },
];

/** Step one: find the member or first-timer by name, phone or email. Arrow keys and Enter work. */
export function PersonPicker({ onPick }: { onPick: (p: CheckInPerson) => void }) {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<SubjectKind | "">("");
  const [active, setActive] = useState(0);
  const settled = useDebounced(search).trim();
  const q = useCheckInPeople(settled, settled.length >= 2);
  const people = (q.data ?? []).filter((p) => !kind || p.kind === kind);

  useEffect(() => setActive(0), [settled, kind]);

  const onKey = (e: React.KeyboardEvent) => {
    if (!people.length) return;
    if (e.key === "ArrowDown") setActive((i) => Math.min(i + 1, people.length - 1));
    else if (e.key === "ArrowUp") setActive((i) => Math.max(i - 1, 0));
    else if (e.key === "Enter") onPick(people[active]);
    else return;
    e.preventDefault();
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
        <input
          autoFocus
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={onKey}
          aria-label="Search the church"
          placeholder="Search by name, phone or email"
          className={`${field} h-11 pl-10`}
        />
      </div>
      <div className={`inline-flex rounded-lg border bg-gray-50 p-0.5 dark:bg-white/[0.03] ${hairline}`} role="radiogroup" aria-label="Who to show">
        {KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            role="radio"
            aria-checked={kind === k.value}
            onClick={() => setKind(k.value)}
            className={`rounded-md px-3 py-1 text-xs font-medium transition ${
              kind === k.value ? "bg-white text-gray-900 shadow-sm dark:bg-white/10 dark:text-white" : "text-gray-500 hover:text-gray-800 dark:text-white/50"
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>

      <div className={`max-h-[46vh] min-h-[220px] overflow-y-auto rounded-xl border ${hairline}`}>
        {settled.length < 2 ? (
          <Hint icon title="Find someone" text="Type at least two letters. Members and first-timers both appear." />
        ) : q.isLoading ? (
          <div className="space-y-1.5 p-2">{[0, 1, 2, 3].map((i) => <div key={i} className={`${skeleton} h-14`} />)}</div>
        ) : q.isError ? (
          <Hint title="Search failed" text="Check your connection and try again." />
        ) : people.length === 0 ? (
          <Hint title="No matches" text={`No one matches “${settled}”. Try a phone number or a different spelling.`} />
        ) : (
          <ul role="listbox" aria-label="People" className="p-1.5">
            {people.map((p, i) => (
              <li key={`${p.kind}:${p.id}`} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onClick={() => onPick(p)}
                  onMouseEnter={() => setActive(i)}
                  className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition ${i === active ? "bg-[#87102C]/[0.06] dark:bg-white/[0.06]" : ""}`}
                >
                  <MoodAvatar name={p.name} photoUrl={p.photoUrl} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-gray-950 dark:text-white">{p.name}</span>
                      <KindLabel person={p} />
                    </span>
                    <span className={`${meta} mt-0.5 block truncate`}>
                      {[p.groups.join(", ") || null, p.checkInCount ? `${p.checkInCount} check-in${p.checkInCount === 1 ? "" : "s"} · last ${whenText(p.lastCheckInAt)}` : "No check-ins yet"]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  {i === active && <CornerDownLeft size={13} className="shrink-0 text-gray-400" aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Hint({ title, text, icon }: { title: string; text: string; icon?: boolean }) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center px-8 text-center">
      {icon && (
        <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-400 dark:bg-white/[0.05] dark:text-white/35">
          <UserRound size={17} aria-hidden="true" />
        </span>
      )}
      <p className="text-sm font-medium text-gray-900 dark:text-white">{title}</p>
      <p className={`${meta} mt-1 max-w-xs`}>{text}</p>
    </div>
  );
}
