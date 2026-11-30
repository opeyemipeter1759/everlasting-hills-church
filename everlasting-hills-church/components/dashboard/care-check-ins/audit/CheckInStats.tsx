"use client";

import { useCheckInSummary } from "@/lib/api/care-check-ins";
import { MOODS } from "../labels";
import { eyebrow, figure, hairline, meta, skeleton, surface } from "../ui";

const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

/** The last 30 days at a glance: how much care happened, and how people are doing. */
export function CheckInStats() {
  const q = useCheckInSummary();
  if (q.isLoading) return <div className={`${skeleton} h-[188px] rounded-2xl`} />;
  if (!q.data) return null;
  const s = q.data;
  const kpis = [
    { label: "Check-ins", value: s.total, sub: `last ${s.days} days` },
    { label: "People reached", value: s.people, sub: "members & first-timers" },
    { label: "Leaders logging", value: s.leaders, sub: "logged at least one" },
    { label: "Need a follow-up", value: s.needsFollowUp, sub: `${pct(s.needsFollowUp, s.total)}% of check-ins`, accent: s.needsFollowUp > 0 },
  ];

  return (
    <section className={`${surface} overflow-hidden`} aria-label="Last 30 days">
      <dl className={`grid grid-cols-2 lg:grid-cols-4`}>
        {kpis.map((k, i) => (
          <div
            key={k.label}
            className={`px-5 py-4 ${hairline} ${i % 2 === 0 ? "border-r" : ""} ${i < 2 ? "border-b lg:border-b-0" : ""} ${i === 1 ? "lg:border-r" : ""}`}
          >
            <dt className={meta}>{k.label}</dt>
            <dd className={`${figure} mt-2 ${k.accent ? "!text-[#87102C] dark:!text-[#FFB3C1]" : ""}`}>{k.value.toLocaleString()}</dd>
            <p className="mt-1 text-[11px] text-gray-400 dark:text-white/35">{k.sub}</p>
          </div>
        ))}
      </dl>

      <div className={`border-t px-5 py-4 ${hairline}`}>
        <div className="mb-2.5 flex items-baseline justify-between gap-3">
          <p className={eyebrow}>How people are doing</p>
          <p className="text-[11px] text-gray-400 dark:text-white/35">{s.struggling} struggling or urgent</p>
        </div>
        <div className="flex h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-white/[0.06]" role="img" aria-label="Wellbeing across check-ins">
          {MOODS.map((m) => {
            const n = s.byMood?.[m.value] ?? 0;
            return n ? <span key={m.value} className={`${m.bar} h-full first:rounded-l-full last:rounded-r-full`} style={{ width: `${pct(n, s.total)}%` }} title={`${m.label}: ${n}`} /> : null;
          })}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
          {MOODS.map((m) => {
            const n = s.byMood?.[m.value] ?? 0;
            return (
              <li key={m.value} className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-white/60">
                <span className={`h-2 w-2 rounded-full ${m.dot}`} aria-hidden="true" />
                {m.label}
                <span className="tabular-nums text-gray-400 dark:text-white/35">
                  {n} · {pct(n, s.total)}%
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
