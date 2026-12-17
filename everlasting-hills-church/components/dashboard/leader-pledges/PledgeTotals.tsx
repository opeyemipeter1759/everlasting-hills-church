import { naira, type MyPledge, type Together } from "@/lib/api/leader-pledges";

function Pair({ title, pledged, given }: { title: string; pledged: string; given: string }) {
  return (
    <div>
      <h3 className="text-xs font-bold text-gray-700 dark:text-white/75">{title}</h3>
      <dl className="mt-2 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-gray-50 px-3 py-2.5 dark:bg-white/[0.04]">
          <dt className="text-xs text-gray-500 dark:text-white/55">Pledged</dt>
          <dd className="mt-0.5 text-base font-bold tabular-nums text-gray-900 dark:text-white">{pledged}</dd>
          <dd className="text-xs text-gray-500 dark:text-white/55">every month</dd>
        </div>
        <div className="rounded-xl bg-emerald-50 px-3 py-2.5 dark:bg-emerald-500/10">
          <dt className="text-xs text-emerald-800 dark:text-emerald-300">Given</dt>
          <dd className="mt-0.5 text-base font-bold tabular-nums text-emerald-800 dark:text-emerald-300">{given}</dd>
          <dd className="text-xs text-emerald-800/80 dark:text-emerald-300/80">so far</dd>
        </div>
      </dl>
    </div>
  );
}

/** What this leader pledged and has given, beside the same for all leaders together. Totals only: no names. */
export function PledgeTotals({ pledge, together }: { pledge?: MyPledge | null; together?: Together }) {
  if (!pledge && !together) return null;
  const given = pledge?.payments.reduce((sum, p) => sum + p.amountKobo, 0) ?? 0;
  return (
    <div className={`grid gap-4 ${pledge && together ? "md:grid-cols-2" : ""}`}>
      {pledge && <Pair title="Your pledge" pledged={naira(pledge.monthlyAmountKobo)} given={naira(given)} />}
      {together && <Pair title="All leaders together" pledged={naira(together.pledgedMonthlyKobo)} given={naira(together.givenKobo)} />}
    </div>
  );
}
