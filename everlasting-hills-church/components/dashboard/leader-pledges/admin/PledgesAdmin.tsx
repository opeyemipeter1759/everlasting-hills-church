"use client";

import { useState } from "react";
import { CalendarDays, Download, Pencil, Plus } from "lucide-react";
import { Select } from "@/components/ui/select/Select";
import { PILL } from "@/components/dashboard/follow-up/filter-bits";
import { addMonths, lagosToday, monthLabel, naira } from "@/lib/api/leader-pledges";
import { useCampaigns, usePledgeHistory, usePledgeOverview, type Campaign } from "@/lib/api/pledge-admin";
import { AllPledges } from "./AllPledges";
import { CampaignActions } from "./CampaignActions";
import { CampaignForm } from "./CampaignForm";
import { EligibleRoles } from "./EligibleRoles";
import { Headline } from "./Headline";
import { HistoryTable } from "./HistoryTable";
import { MonthTable } from "./MonthTable";
import { NamedLeaders } from "./NamedLeaders";
import { downloadPledgesCsv } from "./pledges-csv";

const section = "space-y-3";
const h2 = "text-lg font-bold text-[#111] dark:text-white";

/**
 * Leaders' pledges for the Pastor and Admin: the campaign (with an optional target),
 * how much pledges cover, the month's money in and each leader's standing,
 * who has not pledged, and every month so far.
 */
export default function PledgesAdmin() {
  const today = lagosToday().slice(0, 7);
  const [campaignId, setCampaignId] = useState<string | undefined>();
  const [picked, setMonth] = useState<string | undefined>();
  const [editing, setEditing] = useState<Campaign | "new" | null>(null);
  const campaigns = useCampaigns();
  const overview = usePledgeOverview(picked, campaignId);
  const history = usePledgeHistory(campaignId);
  const data = overview.data;
  const campaign = data?.campaign ?? null;
  // The server opens on this month, or the campaign's first month when it has not begun.
  const month = picked ?? data?.month ?? today;
  const first = campaign?.startMonth ?? today;
  const last = campaign?.endMonth ?? addMonths(today > first ? today : first, 12);
  const months: string[] = [];
  for (let m = first; m <= last && months.length < 120; m = addMonths(m, 1)) months.push(m);

  return (
    <div className="space-y-8 px-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-black tracking-tight text-[#111] dark:text-white">Leaders&apos; pledges</h1>
          <p className="mt-1 max-w-2xl text-sm text-gray-500 dark:text-white/55">
            {campaign ? `${campaign.title}: what leaders have committed each month, what has come in, and who is behind.` : "Create a campaign, then activate it so leaders can pledge."}
          </p>
        </div>
        <button type="button" onClick={() => setEditing("new")} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 px-3.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:text-white/80 dark:hover:bg-white/5">
          <Plus size={15} aria-hidden="true" /> New campaign
        </button>
      </header>

      {campaign && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.03]">
          {(campaigns.data?.length ?? 0) > 1 && (
            <Select aria-label="Campaign" value={campaign.id} onChange={setCampaignId} options={(campaigns.data ?? []).map((c) => ({ value: c.id, label: `${c.title} (${c.status.toLowerCase()})` }))} className={`${PILL} w-full sm:w-[18rem]`} />
          )}
          <p className="text-sm text-gray-700 dark:text-white/80">
            <span className="font-bold">{campaign.title}</span> · {campaign.status.toLowerCase()} · from {monthLabel(campaign.startMonth)}{campaign.endMonth ? ` to ${monthLabel(campaign.endMonth)}` : ""} · smallest pledge {naira(campaign.minPledgeKobo)}
          </p>
          <div className="ml-auto flex flex-wrap gap-2">
            {campaign.status !== "CLOSED" && (
              <button type="button" onClick={() => setEditing(campaign)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-[#87102C] hover:bg-[#87102C]/[0.06] dark:text-[#FFB3C1]"><Pencil size={14} aria-hidden="true" /> Edit</button>
            )}
            <CampaignActions campaign={campaign} />
          </div>
        </div>
      )}

      {overview.isLoading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/[0.05]" />
      ) : overview.isError ? (
        <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">The pledges could not be loaded.</p>
      ) : campaign && data?.headline ? (
        <>
          {data.summary && <AllPledges s={data.summary} startMonth={campaign.startMonth} />}
          <div className="flex flex-wrap items-center gap-3">
            <Select aria-label="Month" value={month} onChange={setMonth} options={months.map((m) => ({ value: m, label: monthLabel(m) }))} className={`${PILL} w-full sm:w-[15rem]`} icon={<CalendarDays size={15} aria-hidden="true" />} prefixLabel="Month:" />
            <button type="button" onClick={() => downloadPledgesCsv(data.pledges ?? [], month, data.notPledged ?? [])} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#87102C] px-3.5 text-sm font-semibold text-white hover:bg-[#6f0d24]">
              <Download size={15} aria-hidden="true" /> Download CSV
            </button>
          </div>
          <Headline data={data} />
          <section className={section} aria-labelledby="month-h"><h2 id="month-h" className={h2}>{monthLabel(month)}: each leader</h2><MonthTable rows={data.pledges ?? []} /></section>
          <section className={section} aria-labelledby="missing-h">
            <h2 id="missing-h" className={h2}>Leaders who have not pledged ({data.notPledged?.length ?? 0})</h2>
            {data.notPledged?.length ? (
              <ul className="flex flex-wrap gap-2">{data.notPledged.map((l) => <li key={l.profileId} className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-800 dark:bg-white/10 dark:text-white/80">{l.name}</li>)}</ul>
            ) : <p className="text-sm text-gray-500 dark:text-white/50">Every leader has pledged.</p>}
          </section>
          <section className={section} aria-labelledby="history-h"><h2 id="history-h" className={h2}>Month by month</h2>{history.data && <HistoryTable data={history.data} />}</section>
          <section className={section} aria-labelledby="roles-h"><h2 id="roles-h" className={h2}>Who counts as a leader</h2><EligibleRoles /><NamedLeaders /></section>
        </>
      ) : (
        <p className="rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-white/10 dark:text-white/50">No campaign yet. Create one to begin.</p>
      )}

      {editing && <CampaignForm open campaign={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
