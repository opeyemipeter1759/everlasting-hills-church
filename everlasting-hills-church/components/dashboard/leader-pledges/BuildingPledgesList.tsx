"use client";

import { useMemo, useState } from "react";
import { Building2, CalendarDays, Download, RefreshCw, Search, TrendingUp, Users } from "lucide-react";
import { Select } from "@/components/ui/select/Select";
import { PILL } from "@/components/dashboard/follow-up/filter-bits";
import { monthLabel, ordinalDay, useBuildingPledges } from "@/lib/api/leader-pledges";
import { formatNaira } from "@/lib/api/pledges";
import { datedFilename } from "@/lib/export-date";
import { buildingPledgesCsv, monthOptions, rowFor } from "./pledge-month-view";

const th = "px-4 py-3";
const td = "px-4 py-3";

/**
 * Every leader's building project pledge, for the Super Admin, one month at a
 * time: what each leader committed for the month (their regular amount, or
 * more if they were blessed to give more that month), the day they pay, and
 * all they have committed so far.
 */
export default function BuildingPledgesList() {
  const { data, isLoading, isError, isFetching, refetch } = useBuildingPledges();
  const [picked, setPicked] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const current = data?.month ?? "";
  const month = picked ?? current;
  const months = useMemo(() => (data ? monthOptions(data.pledges, data.month) : []), [data]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.pledges ?? [])
      .filter((p) => !term || p.name.toLowerCase().includes(term) || p.email.toLowerCase().includes(term))
      .map((p) => rowFor(p, month, current))
      .filter((r) => r.forMonth > 0)
      .sort((a, b) => b.forMonth - a.forMonth);
  }, [data, month, current, search]);
  const total = rows.reduce((sum, r) => sum + r.forMonth, 0);

  function download() {
    const url = URL.createObjectURL(new Blob([buildingPledgesCsv(rows.map((r) => r.pledge), month, current)], { type: "text/csv;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: datedFilename(`building-pledges-${month}`, "csv") }).click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  const tiles = [
    { label: month ? `Committed for ${monthLabel(month)}` : "Committed", value: formatNaira(total), icon: Building2 },
    { label: "Leaders", value: rows.length.toLocaleString("en-NG"), icon: Users },
    { label: "Giving more this month", value: rows.filter((r) => r.forMonth > r.regular).length.toLocaleString("en-NG"), icon: TrendingUp },
  ];

  return (
    <div className="space-y-6 px-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-black tracking-tight text-[#111] dark:text-white">Building pledges</h1>
          <p className="mt-1 max-w-xl text-sm text-gray-500 dark:text-white/55">
            What each leader commits to the building project every month, the day they pay, and any month they are blessed to give more.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={download} disabled={!rows.length} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#87102C] px-3.5 text-sm font-semibold text-white hover:bg-[#6f0d24] disabled:opacity-50">
            <Download size={15} aria-hidden="true" /> Download CSV
          </button>
          <button type="button" onClick={() => refetch()} aria-label="Refresh" className="inline-flex min-h-11 items-center rounded-xl border border-gray-200 px-3 text-gray-600 hover:bg-gray-50 dark:border-white/10 dark:text-white/70 dark:hover:bg-white/5">
            <RefreshCw size={15} className={isFetching ? "animate-spin" : ""} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <Select aria-label="Month" value={month} onChange={setPicked} options={months.map((m) => ({ value: m, label: monthLabel(m) }))}
          className={`${PILL} w-full sm:w-[15rem]`} icon={<CalendarDays size={15} aria-hidden="true" />} prefixLabel="Month:" />
        <label className="relative block min-w-[220px] flex-1 sm:max-w-sm">
          <span className="sr-only">Search pledges</span>
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email" className="min-h-11 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#87102C] dark:border-white/10 dark:bg-white/5 dark:text-white" />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {tiles.map(({ label, value, icon: Icon }) => (
          <div key={label} className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.03]">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFE8ED] text-[#87102C] dark:bg-[#87102C]/25 dark:text-[#FFB3C1]"><Icon size={18} aria-hidden="true" /></span>
            <div>
              <p className="text-xs font-semibold text-gray-500 dark:text-white/50">{label}</p>
              <p className="text-xl font-bold tabular-nums text-[#111] dark:text-white">{data ? value : "…"}</p>
            </div>
          </div>
        ))}
      </div>

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/[0.05]" />
      ) : isError ? (
        <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">The pledges could not be loaded.</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-white/10 dark:text-white/50">
          {search ? "No pledge matches that search." : `No leader has a pledge for ${monthLabel(month)} yet.`}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-white/10">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:bg-white/[0.04] dark:text-white/50">
              <tr><th className={th}>Leader</th><th className={`${th} text-right`}>{monthLabel(month)}</th><th className={`${th} text-right`}>Regular</th><th className={th}>Pays on</th><th className={`${th} text-right`}>Committed so far</th><th className={th}>Note</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/[0.06]">
              {rows.map((r) => (
                <tr key={r.pledge.id} className="align-top text-gray-800 dark:text-white/85">
                  <td className={td}><p className="font-semibold text-[#111] dark:text-white">{r.pledge.name}</p><p className="text-xs text-gray-500 dark:text-white/50">{r.pledge.email}</p></td>
                  <td className={`${td} whitespace-nowrap text-right font-bold tabular-nums`}>
                    {formatNaira(r.forMonth)}
                    {r.forMonth > r.regular && <span className="ml-1.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">more</span>}
                  </td>
                  <td className={`${td} text-right tabular-nums text-gray-600 dark:text-white/65`}>{formatNaira(r.regular)}</td>
                  <td className={`${td} whitespace-nowrap`}>{r.pledge.dayOfMonth ? `the ${ordinalDay(r.pledge.dayOfMonth)}` : "—"}</td>
                  <td className={`${td} text-right tabular-nums`}>{formatNaira(r.soFar)}</td>
                  <td className={`${td} max-w-xs text-gray-600 [overflow-wrap:anywhere] dark:text-white/65`}>{[r.monthNote, r.pledge.note].filter(Boolean).join(" / ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
