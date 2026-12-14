"use client";

import { useEffect, useState } from "react";
import { showToast } from "@/components/ui/toast/toast";
import { userMessageForError } from "@/lib/api/user-message";
import { useEligibleRoles, useSaveEligibleRoles } from "@/lib/api/pledge-admin";

const ROLES: [string, string][] = [
  ["PASTOR", "Pastor"], ["ADMIN_HEAD", "Admin Head"], ["ADMIN", "Admin (legacy)"], ["SUPER_ADMIN", "Super Admin"], ["HOD", "Head of Department"],
  ["UNIT_LEAD", "Unit Lead"], ["HEAD_USHER", "Head Usher"], ["FINANCE_HEAD", "Finance Head"], ["FIRST_TIMER_CONTACT", "First-Timer Contact"], ["MARRIAGE_MINISTRY", "Marriage Ministry"],
];

/** Which roles count as leaders: they see the pledge prompt, and are counted in "leaders pledged of eligible". */
export function EligibleRoles() {
  const { data } = useEligibleRoles();
  const save = useSaveEligibleRoles();
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => setPicked(data?.eligibleRoles ?? []), [data]);
  const changed = JSON.stringify([...picked].sort()) !== JSON.stringify([...(data?.eligibleRoles ?? [])].sort());

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {ROLES.map(([role, name]) => (
          <label key={role} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm ${picked.includes(role) ? "border-[#87102C] bg-[#FFF4F6] dark:border-rose-300/50 dark:bg-[#87102C]/20" : "border-gray-200 dark:border-white/10"}`}>
            <input type="checkbox" className="accent-[#87102C]" checked={picked.includes(role)} onChange={(e) => setPicked((cur) => (e.target.checked ? [...cur, role] : cur.filter((r) => r !== role)))} />
            {name}
          </label>
        ))}
      </div>
      <button
        type="button"
        disabled={!changed || !picked.length || save.isPending}
        onClick={async () => {
          try {
            await save.mutateAsync(picked);
            showToast.success("Saved. These roles now count as leaders for pledging.");
          } catch (err) {
            showToast.error(userMessageForError(err, "Could not save."));
          }
        }}
        className="min-h-10 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24] disabled:opacity-40"
      >
        Save roles
      </button>
    </div>
  );
}
