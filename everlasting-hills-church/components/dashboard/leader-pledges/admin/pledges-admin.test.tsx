import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Overview, PledgeRow } from "@/lib/api/pledge-admin";

vi.mock("@/lib/api/pledge-admin", async (actual) => ({
  ...(await actual<typeof import("@/lib/api/pledge-admin")>()),
  useRecordPayment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  usePledgePayments: () => ({ data: [], isLoading: false, isError: false }),
}));

import { AllPledges } from "./AllPledges";
import { Headline } from "./Headline";
import { MonthTable } from "./MonthTable";
import { pledgesCsv } from "./pledges-csv";

afterEach(cleanup);

const row = (o: Partial<PledgeRow>): PledgeRow => ({
  id: "p1", profileId: "u1", name: "Ada Obi", email: "ada@example.com", phone: "0810", pledgeStatus: "ACTIVE", startMonth: "2027-01",
  monthlyAmountKobo: 5_000_000, dueDay: 5, dueDate: "2027-01-05", expectedKobo: 5_000_000, receivedKobo: 0, totalGivenKobo: 0, status: "OVERDUE", ...o,
});
const overview = (gap: number, pct: number): Overview => ({
  campaign: null,
  headline: { targetMonthlyKobo: 100_000_000, pledgedMonthlyKobo: 100_000_000 - gap, gapKobo: gap, percentCovered: pct, leadersPledged: 12, leadersPaying: 12, leadersEligible: 20 },
  thisMonth: { expectedKobo: 80_000_000, receivedKobo: 50_000_000, outstandingKobo: 30_000_000 },
});

describe("the headline", () => {
  it("shows the target, the gap, the percent covered and leaders pledged of eligible", () => {
    render(<Headline data={overview(20_000_000, 80)} />);
    expect(screen.getByText("Gap")).toBeInTheDocument();
    expect(screen.getByText("₦200,000")).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "80");
    expect(screen.getByText("of 20")).toBeInTheDocument();
    expect(screen.getByText("₦300,000")).toBeInTheDocument();
  });

  it("calls a pledge total over the target a surplus, and caps the bar", () => {
    render(<Headline data={overview(-10_000_000, 110)} />);
    expect(screen.getByText("Surplus")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  });
});

describe("a campaign without a target", () => {
  it("shows pledged, received and leaders, with no gap or percent covered", () => {
    const data: Overview = {
      campaign: null,
      headline: { targetMonthlyKobo: null, pledgedMonthlyKobo: 80_000_000, gapKobo: null, percentCovered: null, leadersPledged: 12, leadersPaying: 12, leadersEligible: 20 },
      thisMonth: { expectedKobo: 80_000_000, receivedKobo: 20_000_000, outstandingKobo: 60_000_000 },
    };
    render(<Headline data={data} />);
    expect(screen.queryByText("Target per month")).toBeNull();
    expect(screen.queryByText("Gap")).toBeNull();
    expect(screen.getByText("Received this month")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Received of what was pledged this month" })).toHaveAttribute("aria-valuenow", "25");
  });
});

describe("the month's table", () => {
  it("filters by standing", () => {
    render(<MonthTable month="2027-01" rows={[row({}), row({ id: "p2", name: "Ben", status: "PAID", receivedKobo: 5_000_000 })]} />);
    expect(screen.getByRole("button", { name: "All (2)" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Paid (1)" }));
    expect(screen.getByText("Ben")).toBeInTheDocument();
    expect(screen.queryByText("Ada Obi")).toBeNull();
  });
});

describe("all pledges", () => {
  it("shows the total pledged, not the monthly figure, over a year when the campaign has no end", () => {
    render(<AllPledges startMonth="2027-01" s={{ leadersPledged: 8, monthlyKobo: 119_000_000, yearlyKobo: 1_428_000_000, campaignTotalKobo: null, dueToDateKobo: 0, receivedKobo: 0, outstandingKobo: 0 }} />);
    expect(screen.queryByText("₦1,190,000")).toBeNull();
    expect(screen.getByText("Total pledged")).toBeInTheDocument();
    expect(screen.getByText("January 2027 to December 2027")).toBeInTheDocument();
    expect(screen.getByText("₦14,280,000")).toBeInTheDocument();
    expect(screen.getByText("Pledges begin January 2027")).toBeInTheDocument();
  });
});

describe("the CSV", () => {
  it("lists each leader's month, then those who have not pledged, defusing formulas", () => {
    const csv = pledgesCsv([row({}), row({ id: "x", name: "=CMD()" })], "2027-01", [{ name: "Chidi" }]).split("\n");
    expect(csv[0]).toBe("Leader,Email,Phone,Month,Monthly pledge (NGN),Due day,Expected (NGN),Received (NGN),Total given (NGN),Status,Pledge status");
    expect(csv[1]).toBe("Ada Obi,ada@example.com,0810,January 2027,50000,5th,50000,0,0,Overdue,active");
    expect(csv[2].startsWith("'=CMD()")).toBe(true);
    expect(csv[3]).toBe("Chidi,,,January 2027,,,,,,Not pledged,");
  });
});
