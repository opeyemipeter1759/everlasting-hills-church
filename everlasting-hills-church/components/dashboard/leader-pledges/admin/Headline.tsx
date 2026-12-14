import { naira } from "@/lib/api/leader-pledges";
import type { Overview } from "@/lib/api/pledge-admin";

const box = "rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.03]";
const lbl = "text-xs font-semibold text-gray-500 dark:text-white/50";
const val = "mt-1 text-xl font-bold tabular-nums text-[#111] dark:text-white";

/** The target, what pledges cover, the gap, and how many leaders are in. */
export function Headline({ data }: { data: Overview }) {
  const h = data.headline!;
  const m = data.thisMonth!;
  const surplus = h.gapKobo < 0;
  const pct = Math.min(h.percentCovered, 100);
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className={box}><p className={lbl}>Target per month</p><p className={val}>{naira(h.targetMonthlyKobo)}</p></div>
        <div className={box}><p className={lbl}>Pledged per month</p><p className={val}>{naira(h.pledgedMonthlyKobo)}</p></div>
        <div className={box}>
          <p className={lbl}>{surplus ? "Surplus" : "Gap"}</p>
          <p className={`${val} ${surplus ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>{naira(Math.abs(h.gapKobo))}</p>
        </div>
        <div className={box}>
          <p className={lbl}>Leaders pledged</p>
          <p className={val}>{h.leadersPledged} <span className="text-sm font-semibold text-gray-500 dark:text-white/50">of {h.leadersEligible}</span></p>
        </div>
      </div>
      <div className={box}>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-semibold text-gray-800 dark:text-white/85">Target covered by pledges</p>
          <p className="text-lg font-bold tabular-nums text-[#87102C] dark:text-[#FFB3C1]">{h.percentCovered}%</p>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Target covered by pledges">
          <div className="h-full rounded-full bg-gradient-to-r from-[#87102C] to-[#f2b84b]" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
          <p><span className={lbl}>Expected this month</span><br /><span className="font-bold tabular-nums">{naira(m.expectedKobo)}</span></p>
          <p><span className={lbl}>Received</span><br /><span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{naira(m.receivedKobo)}</span></p>
          <p><span className={lbl}>Still outstanding</span><br /><span className="font-bold tabular-nums text-rose-700 dark:text-rose-300">{naira(m.outstandingKobo)}</span></p>
        </div>
      </div>
    </div>
  );
}
