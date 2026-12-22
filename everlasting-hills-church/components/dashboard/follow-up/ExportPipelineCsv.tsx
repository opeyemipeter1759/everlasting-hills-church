"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { downloadCsv } from "@/lib/export-csv";
import { api } from "@/lib/api/request";
import { pipelineParams, type PipelinePage, type PipelineQuery, type PipelineRow } from "@/lib/api/pipeline";
import { showToast } from "@/components/ui/toast/toast";
import { userMessageForError } from "@/lib/api/user-message";
import { STATUS_META, shortDate, stageLabel } from "./v2/status";
import { heardText } from "./v2/PersonCells";

/** The API's largest page. */
const PAGE = 200;

/** Every row under these filters, a page at a time. */
export async function fetchAllPipeline(query: PipelineQuery): Promise<PipelineRow[]> {
  const rows: PipelineRow[] = [];
  for (let skip = 0; ; skip += PAGE) {
    const page = await api.get<PipelinePage>("/follow-up/pipeline", pipelineParams({ ...query, take: PAGE, skip }));
    rows.push(...page.rows);
    if (page.rows.length < PAGE || rows.length >= page.total) return rows;
  }
}

/** One spreadsheet row per person, in words, not codes. */
export function pipelineCsvRows(rows: PipelineRow[]) {
  return rows.map((r) => ({
    name: `${r.firstName} ${r.lastName}`.trim(),
    phone: r.phone ?? "",
    email: r.email ?? "",
    status: STATUS_META[r.status]?.label ?? r.status,
    followUp: stageLabel(r.stage),
    assignedTo: r.assigneeName ?? "Nobody",
    unit: r.unitName ?? "",
    firstVisit: shortDate(r.firstVisitDate),
    visits: r.visits,
    visitDates: r.visitDates.map(shortDate).join("; "),
    heardFrom: heardText(r),
  }));
}

const COLUMNS: { key: keyof ReturnType<typeof pipelineCsvRows>[number]; header: string }[] = [
  { key: "name", header: "Name" },
  { key: "phone", header: "Phone" },
  { key: "email", header: "Email" },
  { key: "status", header: "Status" },
  { key: "followUp", header: "Follow-up stage" },
  { key: "assignedTo", header: "Assigned to" },
  { key: "unit", header: "Unit" },
  { key: "firstVisit", header: "First visit" },
  { key: "visits", header: "Visits" },
  { key: "visitDates", header: "Visit dates" },
  { key: "heardFrom", header: "Heard from" },
];

/** Downloads everyone the list matches under its filters: every page, not just the one on screen. */
export function ExportPipelineCsv({ query, title, disabled }: { query: PipelineQuery; title: string; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const rows = await fetchAllPipeline(query);
      if (!rows.length) showToast.error("Nobody matches these filters, so there is nothing to export.");
      else downloadCsv(title, pipelineCsvRows(rows), COLUMNS);
    } catch (err) {
      showToast.error(userMessageForError(err, "The export failed. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={run}
      disabled={busy || disabled}
      className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 text-sm font-semibold text-[#87102C] hover:bg-[#87102C]/[0.04] disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-[#FFB3C1] sm:w-auto"
    >
      {busy ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Download size={15} aria-hidden="true" />}
      {busy ? "Exporting…" : "Export CSV"}
    </button>
  );
}
