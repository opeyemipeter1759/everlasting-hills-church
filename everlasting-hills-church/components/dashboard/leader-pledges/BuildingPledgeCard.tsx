"use client";

import { useState } from "react";
import { Building2, Pencil } from "lucide-react";
import { useIsLeader } from "@/components/dashboard/care-check-ins/useIsLeader";
import { card, cardTitle, kicker, muted, statText } from "@/components/dashboard/member/member-home/tokens";
import { useMyBuildingPledge } from "@/lib/api/leader-pledges";
import { formatNaira } from "@/lib/api/pledges";
import { BuildingPledgeForm } from "./BuildingPledgeForm";

const longDate = (day: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));

/**
 * The building project pledge on a leader's dashboard home: commit an amount a month,
 * see it, change it. Hidden from members and visitors (the API refuses them too).
 */
export function BuildingPledgeCard() {
  const leader = useIsLeader();
  if (!leader) return null;
  return <Pledge />;
}

function Pledge() {
  const { data: pledge, isLoading, isError } = useMyBuildingPledge();
  const [editing, setEditing] = useState(false);

  return (
    <section className={`${card} gap-4 p-5`} aria-label="Building project pledge">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFE8ED] text-[#87102C] dark:bg-[#87102C]/25 dark:text-[#FFB3C1]">
          <Building2 size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className={kicker}>Leaders · Building project</p>
          <h3 className={cardTitle}>{pledge ? "Your pledge" : "Make a commitment"}</h3>
          {!pledge && !isLoading && (
            <p className={`mt-1 text-xs leading-relaxed ${muted}`}>
              As a leader, commit the amount you will give every month towards the church building project. You can change it later.
            </p>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="h-20 animate-pulse rounded-xl bg-gray-100 dark:bg-white/[0.05]" />
      ) : isError ? (
        <p className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">Your pledge could not be loaded.</p>
      ) : pledge && !editing ? (
        <div className="space-y-2">
          <p className={statText}>{formatNaira(pledge.amount)}<span className={`ml-1 text-sm font-semibold ${muted}`}>/ month</span></p>
          {pledge.completeBy && <p className="text-sm text-gray-700 dark:text-white/80">Until {longDate(pledge.completeBy)}</p>}
          {pledge.note && <p className={`text-sm italic ${muted}`}>“{pledge.note}”</p>}
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-[#87102C] hover:bg-[#87102C]/[0.06] dark:text-[#FFB3C1]"
          >
            <Pencil size={14} aria-hidden="true" /> Change my pledge
          </button>
        </div>
      ) : (
        <BuildingPledgeForm pledge={pledge ?? null} onDone={() => setEditing(false)} />
      )}
    </section>
  );
}
