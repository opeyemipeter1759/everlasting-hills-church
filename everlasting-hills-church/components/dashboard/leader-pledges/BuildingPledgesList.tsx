"use client";

import { useMemo, useState } from "react";
import { Building2, Download, RefreshCw, Search, Users } from "lucide-react";
import { useBuildingPledges, type LeaderPledge } from "@/lib/api/leader-pledges";
import { formatNaira } from "@/lib/api/pledges";
import { csvCell } from "./csv";
import { datedFilename } from "@/lib/export-date";

const shortDate = (date: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(date.length === 10 ? `${date}T12:00:00Z` : date),
  );

export function buildingPledgesCsv(pledges: LeaderPledge[]) {
  // Everyone here pledged as a leader, so the role column says so rather than their admin rank.
  const header = ["Name", "Email", "Role", "Monthly pledge (NGN)", "Until", "Note", "Pledged on", "Last updated"];
  const rows = pledges.map((p) => [p.name, p.email, "Leader", p.amount, p.completeBy, p.note, p.createdAt.slice(0, 10), p.updatedAt.slice(0, 10)]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

function download(pledges: LeaderPledge[]) {
  const url = URL.createObjectURL(new Blob([buildingPledgesCsv(pledges)], { type: "text/csv;charset=utf-8" }));
  Object.assign(document.createElement("a"), { href: url, download: datedFilename("building-pledges", "csv") }).click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Every leader's building project pledge, for the Super Admin: who committed what, and by when. */
export default function BuildingPledgesList() {
  const { data, isLoading, isError, isFetching, refetch } = useBuildingPledges();
  const [search, setSearch] = useState("");
  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.pledges ?? []).filter((p) => !term || p.name.toLowerCase().includes(term) || p.email.toLowerCase().includes(term));
  }, [data, search]);

  return (
    <div className="space-y-6 px-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-black tracking-tight text-[#111] dark:text-white">Building pledges</h1>
          <p className="mt-1 max-w-xl text-sm text-gray-500 dark:text-white/55">
            What each leader has committed to give every month towards the building project. Leaders make and change their pledge from their dashboard home.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => download(rows)} disabled={!rows.length} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#87102C] px-3.5 text-sm font-semibold text-white hover:bg-[#6f0d24] disabled:opacity-50">
            <Download size={15} aria-hidden="true" /> Download CSV
          </button>
          <button type="button" onClick={() => refetch()} aria-label="Refresh" className="inline-flex min-h-11 items-center rounded-xl border border-gray-200 px-3 text-gray-600 hover:bg-gray-50 dark:border-white/10 dark:text-white/70 dark:hover:bg-white/5">
            <RefreshCw size={15} className={isFetching ? "animate-spin" : ""} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { label: "Total each month", value: data ? formatNaira(data.totals.amount) : "…", icon: Building2 },
          { label: "Leaders who pledged", value: data ? data.totals.pledges.toLocaleString("en-NG") : "…", icon: Users },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.03]">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFE8ED] text-[#87102C] dark:bg-[#87102C]/25 dark:text-[#FFB3C1]"><Icon size={18} aria-hidden="true" /></span>
            <div>
              <p className="text-xs font-semibold text-gray-500 dark:text-white/50">{label}</p>
              <p className="text-xl font-bold tabular-nums text-[#111] dark:text-white">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <label className="relative block max-w-sm">
        <span className="sr-only">Search pledges</span>
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email" className="min-h-11 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#87102C] dark:border-white/10 dark:bg-white/5 dark:text-white" />
      </label>

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/[0.05]" />
      ) : isError ? (
        <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">The pledges could not be loaded.</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-white/10 dark:text-white/50">
          {search ? "No pledge matches that search." : "No leader has pledged yet."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-white/10">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:bg-white/[0.04] dark:text-white/50">
              <tr><th className="px-4 py-3">Leader</th><th className="px-4 py-3 text-right">Monthly pledge</th><th className="px-4 py-3">Until</th><th className="px-4 py-3">Note</th><th className="px-4 py-3">Pledged</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/[0.06]">
              {rows.map((p) => (
                <tr key={p.id} className="align-top text-gray-800 dark:text-white/85">
                  <td className="px-4 py-3"><p className="font-semibold text-[#111] dark:text-white">{p.name}</p><p className="text-xs text-gray-500 dark:text-white/50">{p.email}</p></td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums">{formatNaira(p.amount)}<span className="font-medium text-gray-500 dark:text-white/50"> / month</span></td>
                  <td className="whitespace-nowrap px-4 py-3">{p.completeBy ? shortDate(p.completeBy) : "—"}</td>
                  <td className="max-w-xs px-4 py-3 text-gray-600 [overflow-wrap:anywhere] dark:text-white/65">{p.note || "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-500 dark:text-white/50">{shortDate(p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
