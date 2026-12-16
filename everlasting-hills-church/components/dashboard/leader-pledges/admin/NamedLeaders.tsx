"use client";

import { useState } from "react";
import { Search, UserPlus, X } from "lucide-react";
import { useDebounced } from "@/components/dashboard/follow-up/MasterListToolbar";
import { showToast } from "@/components/ui/toast/toast";
import { usePeople } from "@/lib/api/people";
import { useAddLeader, useNamedLeaders, useRemoveLeader } from "@/lib/api/pledge-admin";
import { userMessageForError } from "@/lib/api/user-message";

/**
 * People counted as leaders for pledging by name, for those who lead no unit
 * and hold no role. It gives them My Pledge and nothing else.
 */
export function NamedLeaders() {
  const [search, setSearch] = useState("");
  const term = useDebounced(search).trim();
  const searching = term.length >= 2;
  const named = useNamedLeaders();
  const people = usePeople({ search: term, limit: 8, sortBy: "name", sortOrder: "asc" }, { enabled: searching });
  const add = useAddLeader();
  const remove = useRemoveLeader();
  const leaders = named.data ?? [];
  const found = (people.data?.data ?? []).filter((p) => p.profileId);

  async function run(action: Promise<unknown>, done: string) {
    try {
      await action;
      showToast.success(done);
      setSearch("");
    } catch (err) {
      showToast.error(userMessageForError(err, "Could not save."));
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-bold text-gray-900 dark:text-white">Add a leader by name</h3>
        <p className="mt-0.5 text-sm text-gray-600 dark:text-white/60">For a leader who heads no unit and holds no role. They can pledge, and get no other access.</p>
      </div>
      {named.isError && <p className="text-sm text-red-600 dark:text-red-300">The list of added leaders could not be loaded. Please refresh the page.</p>}
      {leaders.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Leaders added by name">
          {leaders.map((l) => (
            <li key={l.profileId} className="flex items-center gap-1 rounded-xl border border-gray-200 py-1 pl-3 pr-1 text-sm dark:border-white/10">
              {l.name}
              <button type="button" aria-label={`Remove ${l.name}`} disabled={remove.isPending} onClick={() => run(remove.mutateAsync(l.profileId), `${l.name} is no longer on this list. Any pledge they made is kept.`)} className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-40 dark:hover:bg-white/10">
                <X size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="relative block max-w-md">
        <span className="sr-only">Search members</span>
        <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search a member by name" className="h-11 w-full rounded-xl border border-gray-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-[#87102C] focus:ring-2 focus:ring-[#87102C]/15 dark:border-white/10 dark:bg-white/[0.04] dark:text-white" />
      </label>
      {searching && (
        <ul className="max-w-md divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-white/[0.06] dark:border-white/10" aria-label="Members found">
          {found.map((p) => {
            const name = `${p.firstName} ${p.lastName ?? ""}`.trim();
            const added = leaders.some((l) => l.profileId === p.profileId);
            return (
              <li key={p.profileId} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-gray-900 dark:text-white">{name}</span>
                  {p.email && <span className="block truncate text-xs text-gray-500 dark:text-white/50">{p.email}</span>}
                </span>
                <button type="button" aria-label={`Add ${name}`} disabled={added || add.isPending} onClick={() => run(add.mutateAsync(p.profileId!), `${name} can now pledge as a leader.`)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#87102C] px-3 text-xs font-bold text-white hover:bg-[#6f0d24] disabled:opacity-40">
                  <UserPlus size={13} aria-hidden="true" /> {added ? "Added" : "Add"}
                </button>
              </li>
            );
          })}
          {!found.length && <li className="px-3 py-3 text-sm text-gray-500 dark:text-white/50">{people.isLoading ? "Searching…" : people.isError ? "The search failed. Try again." : `No one matches “${term}”.`}</li>}
        </ul>
      )}
    </div>
  );
}
