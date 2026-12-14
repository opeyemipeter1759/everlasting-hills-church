"use client";

import { useState } from "react";
import { Building2, Pencil, Plus, X } from "lucide-react";
import { useIsLeader } from "@/components/dashboard/care-check-ins/useIsLeader";
import { card, cardTitle, kicker, muted, statText } from "@/components/dashboard/member/member-home/tokens";
import { amountFor, monthLabel, ordinalDay, useClearPledgeMonth, useMyBuildingPledge } from "@/lib/api/leader-pledges";
import { formatNaira } from "@/lib/api/pledges";
import { BuildingPledgeForm } from "./BuildingPledgeForm";
import { MonthAmountForm } from "./MonthAmountForm";

const link = "inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-[#87102C] hover:bg-[#87102C]/[0.06] dark:text-[#FFB3C1]";

/**
 * The building project pledge on a leader's dashboard home: a regular amount
 * every month and the day they pay, and any month they are blessed to give
 * more. Hidden from members and visitors (the API refuses them too).
 */
export function BuildingPledgeCard() {
  const leader = useIsLeader();
  if (!leader) return null;
  return <Pledge />;
}

function Pledge() {
  const { data, isLoading, isError } = useMyBuildingPledge();
  const clear = useClearPledgeMonth();
  const [mode, setMode] = useState<"view" | "edit" | "month">("view");
  const pledge = data?.pledge ?? null;
  const current = data?.month ?? "";
  const thisMonth = pledge ? amountFor(pledge, current) : 0;
  const special = pledge?.months.filter((m) => m.month >= current) ?? [];

  return (
    <section className={`${card} gap-4 p-5`} aria-label="Building project pledge">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFE8ED] text-[#87102C] dark:bg-[#87102C]/25 dark:text-[#FFB3C1]">
          <Building2 size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className={kicker}>Leaders · Building project</p>
          <h3 className={cardTitle}>{pledge ? "Your monthly pledge" : "Make a commitment"}</h3>
          {!pledge && !isLoading && !isError && (
            <p className={`mt-1 text-xs leading-relaxed ${muted}`}>
              As a leader, commit what you will give every month towards the church building, and the day you will pay. If you are blessed to give more in a particular month, you can say so later.
            </p>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="h-20 animate-pulse rounded-xl bg-gray-100 dark:bg-white/[0.05]" />
      ) : isError || !data ? (
        <p className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">Your pledge could not be loaded.</p>
      ) : !pledge || mode === "edit" ? (
        <BuildingPledgeForm pledge={pledge} onDone={() => setMode("view")} />
      ) : (
        <div className="space-y-3">
          <div>
            <p className={statText}>{formatNaira(pledge.amount)}<span className={`ml-1 text-sm font-semibold ${muted}`}>every month</span></p>
            <p className="mt-1 text-sm text-gray-700 dark:text-white/80">
              {pledge.dayOfMonth ? `Paid on the ${ordinalDay(pledge.dayOfMonth)} of each month` : "Choose the day you will pay: tap Change"}
            </p>
            {pledge.note && <p className={`mt-1 text-sm italic ${muted}`}>“{pledge.note}”</p>}
          </div>
          {thisMonth !== pledge.amount && (
            <p className="rounded-xl bg-[#fff8e8] px-3 py-2 text-sm font-semibold text-[#8a5a00] dark:bg-[#f2b84b]/10 dark:text-[#f2c86b]">
              {monthLabel(current)}: {formatNaira(thisMonth)}
            </p>
          )}
          {special.length > 0 && (
            <ul className="space-y-1.5" aria-label="Months with a different amount">
              {special.map((m) => (
                <li key={m.month} className="flex items-center justify-between gap-2 rounded-xl border border-[#E7CDD3]/60 px-3 py-2 text-sm dark:border-white/10">
                  <span className="text-gray-700 dark:text-white/80">{monthLabel(m.month)}</span>
                  <span className="flex items-center gap-1">
                    <span className="font-bold tabular-nums text-[#111] dark:text-white">{formatNaira(m.amount)}</span>
                    <button type="button" onClick={() => clear.mutate(m.month)} disabled={clear.isPending} aria-label={`Go back to your regular amount for ${monthLabel(m.month)}`}
                      className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/10">
                      <X size={14} aria-hidden="true" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {mode === "month" ? (
            <MonthAmountForm pledge={pledge} current={current} onDone={() => setMode("view")} />
          ) : (
            <div className="flex flex-wrap gap-1">
              <button type="button" onClick={() => setMode("month")} className={link}><Plus size={14} aria-hidden="true" /> Give more in a month</button>
              <button type="button" onClick={() => setMode("edit")} className={link}><Pencil size={14} aria-hidden="true" /> Change</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
