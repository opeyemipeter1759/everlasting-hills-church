"use client";

import { useState } from "react";
import { Search, UserPlus } from "lucide-react";
import { useDebounced } from "@/components/dashboard/follow-up/MasterListToolbar";
import { showToast } from "@/components/ui/toast/toast";
import { usePeople } from "@/lib/api/people";
import { useAddCheckUpLeader, type CheckUpLeader } from "@/lib/api/check-ups";
import { failed, field } from "@/components/dashboard/check-ups/labels";

/**
 * Add a leader who is missing from the list (they lead no unit and hold no
 * role). They can then be shuffled onto people, and see My Check-ups.
 */
export function AddLeader({ leaders }: { leaders: CheckUpLeader[] }) {
  const [search, setSearch] = useState("");
  const term = useDebounced(search).trim();
  const searching = term.length >= 2;
  const people = usePeople({ search: term, limit: 6, status: "ACTIVE", sortBy: "name", sortOrder: "asc" }, { enabled: searching });
  const add = useAddCheckUpLeader();
  const listed = new Set(leaders.map((l) => l.id));
  const found = people.data?.data ?? [];

  const addOne = (id: string, name: string, gender: string | null) =>
    add.mutate(id, {
      onSuccess: () => {
        setSearch("");
        showToast.success(gender ? `${name} added as a check-up leader.` : `${name} added. Add their gender on their profile so they can be matched.`);
      },
      onError: failed,
    });

  return (
    <div className="mt-3">
      <label className="relative block">
        <span className="sr-only">Add a leader</span>
        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Someone missing? Search a member to add as a leader" className={`${field} w-full pl-9`} />
      </label>
      {searching && (
        <ul className="mt-1 divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-white/[0.06] dark:border-white/10" aria-label="Members found">
          {found.map((p) => {
            const name = p.name || `${p.firstName} ${p.lastName ?? ""}`.trim();
            const already = listed.has(p.id);
            return (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-gray-900 dark:text-white">{name}</span>
                  <span className="block truncate text-xs text-gray-500 dark:text-white/50">{[p.gender ?? "Gender not on record", p.phone].filter(Boolean).join(" · ")}</span>
                </span>
                <button type="button" aria-label={`Add ${name}`} disabled={already || add.isPending} onClick={() => addOne(p.id, name, p.gender)} className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-[#87102C] px-2.5 text-xs font-bold text-white hover:bg-[#6f0d24] disabled:opacity-40">
                  <UserPlus size={12} aria-hidden="true" /> {already ? "Listed" : "Add"}
                </button>
              </li>
            );
          })}
          {!found.length && (
            <li className="px-3 py-3 text-sm text-gray-500 dark:text-white/50">
              {people.isLoading ? "Searching…" : people.isError ? "The search failed. Try again." : `No one matches “${term}”.`}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
