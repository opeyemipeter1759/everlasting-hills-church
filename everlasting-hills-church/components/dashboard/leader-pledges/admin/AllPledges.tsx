import { monthLabel, naira } from "@/lib/api/leader-pledges";
import type { Summary } from "@/lib/api/pledge-admin";

const box = "rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.03]";
const lbl = "text-xs font-semibold text-gray-500 dark:text-white/50";
const val = "mt-1 text-xl font-bold tabular-nums text-[#111] dark:text-white";

/** The whole campaign at a glance, whatever month is picked below. */
export function AllPledges({ s, startMonth }: { s: Summary; startMonth: string }) {
  const cards: { label: string; value: string; note?: string; tone?: string }[] = [
    { label: "Leaders pledged", value: String(s.leadersPledged) },
    // Every leader's pledge added together, as they made it; nothing multiplied out over months.
    { label: "Total pledged", value: naira(s.monthlyKobo) },
    { label: "Due so far", value: naira(s.dueToDateKobo), note: s.dueToDateKobo === 0 ? `Pledges begin ${monthLabel(startMonth)}` : undefined },
    { label: "Received so far", value: naira(s.receivedKobo), tone: "text-emerald-700 dark:text-emerald-300" },
    { label: "Outstanding so far", value: naira(s.outstandingKobo), tone: "text-rose-700 dark:text-rose-300" },
  ];
  return (
    <section aria-labelledby="all-pledges-h" className="space-y-3">
      <h2 id="all-pledges-h" className="text-lg font-bold text-[#111] dark:text-white">All pledges</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className={box}>
            <p className={lbl}>{c.label}</p>
            <p className={`${val} ${c.tone ?? ""}`}>{c.value}</p>
            {c.note && <p className="mt-0.5 text-xs text-gray-500 dark:text-white/50">{c.note}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
