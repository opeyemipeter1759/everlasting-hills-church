"use client";

import { useMemo } from "react";
import { X } from "lucide-react";
import { MemberAvatar } from "@/components/ui/display/MemberAvatar";
import { showToast } from "@/components/ui/toast/toast";
import { useRemoveCheckUpLeader, type CheckUpLeader } from "@/lib/api/check-ups";
import { GENDER_LABEL, failed } from "@/components/dashboard/check-ups/labels";
import { AddLeader } from "./AddLeader";

interface Props {
  leaders: CheckUpLeader[];
  excluded: Set<string>;
  onToggle: (id: string) => void;
}

/** The leaders taking part this round, by gender, and adding someone who holds no role. */
export function LeaderPicker({ leaders, excluded, onToggle }: Props) {
  const remove = useRemoveCheckUpLeader();
  const byGender = useMemo(
    () => ({
      MALE: leaders.filter((l) => l.gender === "MALE"),
      FEMALE: leaders.filter((l) => l.gender === "FEMALE"),
      none: leaders.filter((l) => !l.gender),
    }),
    [leaders],
  );
  const taking = (list: CheckUpLeader[]) => list.filter((l) => !excluded.has(l.id)).length;
  const drop = (l: CheckUpLeader) =>
    remove.mutate(l.id, { onSuccess: () => showToast.success(`${l.name} is no longer a check-up leader.`), onError: failed });

  return (
    <fieldset>
      <legend className="text-sm font-bold text-gray-900 dark:text-white">Leaders taking part</legend>
      <p className="mt-0.5 text-xs text-gray-500 dark:text-white/50">
        {taking(byGender.MALE)} male and {taking(byGender.FEMALE)} female leaders. Untick anyone who should sit this round out.
      </p>
      <div className="mt-2 max-h-80 space-y-3 overflow-y-auto rounded-xl border border-gray-100 p-2 dark:border-white/[0.06]">
        {(["MALE", "FEMALE"] as const).map((g) => (
          <div key={g}>
            <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-white/40">{GENDER_LABEL[g]} leaders</p>
            {byGender[g].length === 0 ? (
              <p className="px-1 text-xs text-amber-700 dark:text-amber-300">None: {g === "MALE" ? "men" : "women"} will be left unassigned.</p>
            ) : (
              <div className="grid gap-1 sm:grid-cols-2 md:grid-cols-3">
                {byGender[g].map((l) => (
                  <div key={l.id} className="flex items-center gap-1 rounded-lg px-1.5 py-1 hover:bg-gray-50 dark:hover:bg-white/[0.04]">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm">
                      <input type="checkbox" className="accent-[#87102C]" checked={!excluded.has(l.id)} onChange={() => onToggle(l.id)} />
                      <MemberAvatar name={l.name} photoUrl={l.photoUrl} size="xs" />
                      <span className="truncate text-gray-800 dark:text-white/85">{l.name}</span>
                    </label>
                    {l.added && (
                      <button type="button" onClick={() => drop(l)} disabled={remove.isPending} aria-label={`Remove ${l.name} as a check-up leader`} title="Added by name: remove" className="rounded-md p-1 text-gray-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/10">
                        <X size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
        {byGender.none.length > 0 && (
          <div>
            <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-white/40">No gender on record</p>
            <p className="px-1 text-xs text-gray-500 dark:text-white/50">
              {byGender.none.map((l) => l.name).join(", ")}. They can&apos;t be matched until their gender is added on their profile.
            </p>
          </div>
        )}
      </div>
      <AddLeader leaders={leaders} />
    </fieldset>
  );
}
