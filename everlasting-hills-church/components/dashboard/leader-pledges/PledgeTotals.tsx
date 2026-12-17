import { naira, type Together } from "@/lib/api/leader-pledges";

/** What all leaders together have pledged and given. Totals only: no names. */
export function PledgeTotals({ together }: { together?: Together }) {
  if (!together) return null;
  return (
    <div>
      <h3 className="text-xs font-bold text-gray-700 dark:text-white/75">All leaders together</h3>
      <dl className="mt-2 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-gray-50 px-3 py-2.5 dark:bg-white/[0.04]">
          <dt className="text-xs text-gray-500 dark:text-white/55">Pledged</dt>
          <dd className="mt-0.5 text-base font-bold tabular-nums text-gray-900 dark:text-white">{naira(together.pledgedMonthlyKobo)}</dd>
          <dd className="text-xs text-gray-500 dark:text-white/55">every month</dd>
        </div>
        <div className="rounded-xl bg-emerald-50 px-3 py-2.5 dark:bg-emerald-500/10">
          <dt className="text-xs text-emerald-800 dark:text-emerald-300">Given</dt>
          <dd className="mt-0.5 text-base font-bold tabular-nums text-emerald-800 dark:text-emerald-300">{naira(together.givenKobo)}</dd>
          <dd className="text-xs text-emerald-800/80 dark:text-emerald-300/80">so far</dd>
        </div>
      </dl>
    </div>
  );
}
