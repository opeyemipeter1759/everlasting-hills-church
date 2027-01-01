import { formatNaira, type Pledge } from "@/lib/api/pledges";
import { isMonthlyGiving, pledgeWhen } from "@/lib/pledge-terms";

/**
 * A pledge's figures. Monthly giving has no total: the monthly amount and its
 * day, and what has been given so far. Any other pledge: pledged, given and
 * balance, with a progress bar.
 */
export function PledgeFigures({ pledge }: { pledge: Pledge }) {
  const monthly = isMonthlyGiving(pledge);
  return (
    <>
      {monthly ? (
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <div className="rounded-xl bg-white/70 p-3 dark:bg-white/5">
            <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500 dark:text-white/50">
              Monthly pledge
            </p>
            <p className="mt-1 break-words text-sm font-black tabular-nums text-gray-900 dark:text-white sm:text-lg">
              {formatNaira(pledge.installmentAmount ?? 0)}
            </p>
            <p className="text-xs text-gray-500 dark:text-white/50">{pledgeWhen(pledge)}</p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-500/10">
            <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
              Given so far
            </p>
            <p className="mt-1 break-words text-sm font-black tabular-nums text-emerald-800 dark:text-emerald-200 sm:text-lg">
              {formatNaira(pledge.amountGiven ?? 0)}
            </p>
          </div>
        </div>
      ) : (
      <>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-xl bg-white/70 p-3 dark:bg-white/5">
          <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500 dark:text-white/50">
            Pledged
          </p>
          <p className="mt-1 break-words text-sm font-black tabular-nums text-gray-900 dark:text-white sm:text-lg">
            {formatNaira(pledge.amount ?? 0)}
          </p>
        </div>
        <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-500/10">
          <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
            Given
          </p>
          <p className="mt-1 break-words text-sm font-black tabular-nums text-emerald-800 dark:text-emerald-200 sm:text-lg">
            {formatNaira(pledge.amountGiven ?? 0)}
          </p>
        </div>
        <div className="rounded-xl bg-[#87102C]/5 p-3 dark:bg-rose-300/10">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#87102C] dark:text-rose-300">
            Balance
          </p>
          <p className="mt-1 break-words text-sm font-black tabular-nums text-[#87102C] dark:text-rose-200 sm:text-lg">
            {formatNaira(pledge.balance ?? pledge.amount ?? 0)}
          </p>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label="Pledge completion"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pledge.progressPercent ?? 0}
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/10"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#87102C] to-emerald-500 transition-[width] duration-500"
          style={{ width: `${pledge.progressPercent ?? 0}%` }}
        />
      </div>
      <p className="mt-1.5 text-right text-xs font-bold text-gray-500 dark:text-white/55">
        {pledge.progressPercent ?? 0}% complete
      </p>
      </>
      )}
    </>
  );
}
