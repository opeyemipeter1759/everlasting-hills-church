"use client";

import { AlertTriangle, Flag, HeartHandshake, UserCheck, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useCheckInSummary } from "@/lib/api/care-check-ins";

const TILE = "rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#161618]";

/** The last 30 days at a glance: how much care happened and who needs more. */
export function CheckInStats() {
  const q = useCheckInSummary();
  if (q.isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => <div key={i} className={`${TILE} h-[92px] animate-pulse`} />)}
      </div>
    );
  }
  if (!q.data) return null;
  const s = q.data;
  const tiles: { label: string; value: number; icon: LucideIcon; tone: string }[] = [
    { label: "Check-ins", value: s.total, icon: HeartHandshake, tone: "text-[#87102C] bg-[#87102C]/10 dark:text-[#FFB3C1]" },
    { label: "People reached", value: s.people, icon: Users, tone: "text-sky-600 bg-sky-500/10 dark:text-sky-300" },
    { label: "Leaders logging", value: s.leaders, icon: UserCheck, tone: "text-emerald-600 bg-emerald-500/10 dark:text-emerald-300" },
    { label: "Struggling or urgent", value: s.struggling, icon: AlertTriangle, tone: "text-amber-600 bg-amber-500/10 dark:text-amber-300" },
    { label: "Need a follow-up", value: s.needsFollowUp, icon: Flag, tone: "text-rose-600 bg-rose-500/10 dark:text-rose-300" },
  ];

  return (
    <div>
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-400 dark:text-white/40">Last {s.days} days</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {tiles.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className={TILE}>
            <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${tone}`}>
              <Icon size={15} aria-hidden="true" />
            </span>
            <p className="mt-3 text-2xl font-black tabular-nums leading-none text-gray-900 dark:text-white">{value.toLocaleString()}</p>
            <p className="mt-1 text-xs text-gray-500 dark:text-white/50">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
