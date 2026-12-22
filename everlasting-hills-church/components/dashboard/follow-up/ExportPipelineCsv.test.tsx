import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PipelineRow } from "@/lib/api/pipeline";

const get = vi.fn();
const download = vi.fn();
vi.mock("@/lib/api/request", () => ({ api: { get: (...a: unknown[]) => get(...a) } }));
vi.mock("@/lib/export-csv", () => ({ downloadCsv: (...a: unknown[]) => download(...a) }));
vi.mock("@/components/ui/toast/toast", () => ({ showToast: { error: vi.fn(), success: vi.fn() } }));

import { ExportPipelineCsv, fetchAllPipeline, pipelineCsvRows } from "./ExportPipelineCsv";

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const person = (i: number): PipelineRow => ({
  visitorId: `v${i}`, memberId: null, firstName: "Ada", lastName: `Obi ${i}`, phone: "0810", email: null, photoKey: null,
  firstVisitDate: "2026-03-01", submittedAt: "2026-03-01T09:00:00Z", visits: 2, visitDates: ["2026-03-01", "2026-03-08"],
  status: "INTEGRATED", entryId: null, stage: null, assigneeId: null, assigneeName: null, unitId: null, unitName: null,
  assignedAt: null, firstContactedAt: null, heardFrom: null, invitedBy: null, heardFromOther: null, isStudent: null, possibleReturn: false,
});
const page = (from: number, count: number, total: number) => ({ rows: Array.from({ length: count }, (_, i) => person(from + i)), total, counts: {} });

describe("exporting the Integration list", () => {
  it("fetches every page under the same filters, not just the one on screen", async () => {
    get.mockResolvedValueOnce(page(0, 200, 250)).mockResolvedValueOnce(page(200, 50, 250));
    const rows = await fetchAllPipeline({ integrated: true, absentFrom: "s1", take: 25, skip: 50 });
    expect(rows).toHaveLength(250);
    expect(get).toHaveBeenNthCalledWith(1, "/follow-up/pipeline", { integrated: "true", absentFrom: "s1", take: "200", skip: "0" });
    expect(get).toHaveBeenNthCalledWith(2, "/follow-up/pipeline", expect.objectContaining({ skip: "200" }));
  });

  it("writes statuses and dates in words", () => {
    expect(pipelineCsvRows([person(1)])[0]).toMatchObject({ name: "Ada Obi 1", status: "Integrated", assignedTo: "Nobody", visits: 2, visitDates: "1 Mar 2026; 8 Mar 2026", firstVisit: "1 Mar 2026" });
  });

  it("downloads from the button", async () => {
    get.mockResolvedValueOnce(page(0, 3, 3));
    render(<ExportPipelineCsv query={{ integrated: true }} title="Integration Team" />);
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    await waitFor(() => expect(download).toHaveBeenCalledWith("Integration Team", expect.any(Array), expect.any(Array)));
    expect(download.mock.calls[0][1]).toHaveLength(3);
  });
});
