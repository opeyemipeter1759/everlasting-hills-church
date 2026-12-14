import { monthLabel, naira } from "@/lib/api/leader-pledges";
import type { History } from "@/lib/api/pledge-admin";

/** Every month of the campaign so far: what was pledged and what came in, and the target when the campaign has one. */
export function HistoryTable({ data }: { data: History }) {
  if (!data.months.length) return <p className="text-sm text-gray-500 dark:text-white/50">The campaign has not started yet.</p>;
  const t = data.toDate!;
  const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "n/a");
  const target = t.targetKobo !== null;
  return (
    <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-white/10">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:bg-white/[0.04] dark:text-white/50">
          <tr><th className="px-4 py-3">Month</th>{target && <th className="px-4 py-3 text-right">Target</th>}<th className="px-4 py-3 text-right">Pledged</th><th className="px-4 py-3 text-right">Received</th><th className="px-4 py-3 text-right">Received of pledged</th></tr>
        </thead>
        <tbody className="divide-y divide-gray-100 tabular-nums dark:divide-white/[0.06]">
          {[...data.months].reverse().map((m) => (
            <tr key={m.month} className="text-gray-800 dark:text-white/85">
              <td className="px-4 py-2.5 font-semibold">{monthLabel(m.month)}</td>
              {target && <td className="px-4 py-2.5 text-right">{naira(m.targetKobo ?? 0)}</td>}
              <td className="px-4 py-2.5 text-right">{naira(m.expectedKobo)}</td>
              <td className="px-4 py-2.5 text-right font-bold">{naira(m.receivedKobo)}</td>
              <td className="px-4 py-2.5 text-right">{pct(m.receivedKobo, m.expectedKobo)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-gray-50 font-bold tabular-nums dark:bg-white/[0.04]">
          <tr className="text-[#111] dark:text-white">
            <td className="px-4 py-3">So far</td>
            {target && <td className="px-4 py-3 text-right">{naira(t.targetKobo ?? 0)}</td>}
            <td className="px-4 py-3 text-right">{naira(t.expectedKobo)}</td>
            <td className="px-4 py-3 text-right">{naira(t.receivedKobo)}</td>
            <td className="px-4 py-3 text-right">{pct(t.receivedKobo, t.expectedKobo)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
