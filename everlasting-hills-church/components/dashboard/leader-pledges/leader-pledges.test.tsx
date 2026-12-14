import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LeaderPledge, MyPledge } from "@/lib/api/leader-pledges";

const state = vi.hoisted(() => ({
  me: undefined as { role: string | null; effectiveRoles?: string[] } | undefined,
  mine: { month: "2027-01", pledge: null } as MyPledge,
  save: vi.fn(),
  setMonth: vi.fn(),
  clear: vi.fn(),
}));
vi.mock("@/lib/api", () => ({ useMe: () => ({ data: state.me }) }));
vi.mock("@/lib/api/leader-pledges", async (actual) => ({
  ...(await actual<typeof import("@/lib/api/leader-pledges")>()),
  useMyBuildingPledge: () => ({ data: state.mine, isLoading: false, isError: false }),
  useSaveBuildingPledge: () => ({ mutateAsync: state.save, isPending: false }),
  useSetPledgeMonth: () => ({ mutateAsync: state.setMonth, isPending: false }),
  useClearPledgeMonth: () => ({ mutate: state.clear, isPending: false }),
}));

import { amountFor, committedThrough, ordinalDay } from "@/lib/api/leader-pledges";
import { BuildingPledgeCard } from "./BuildingPledgeCard";
import { buildingPledgesCsv, monthOptions } from "./pledge-month-view";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const pledge = (o: Partial<LeaderPledge> = {}): LeaderPledge => ({
  id: "f1", profileId: "p1", name: "Ada Obi", email: "ada@example.com", role: "HOD", amount: 50_000, dayOfMonth: 5,
  note: null, startMonth: "2027-01", months: [], createdAt: "2027-01-03T10:00:00.000Z", updatedAt: "2027-01-03T10:00:00.000Z", ...o,
});
const feb = { month: "2027-02", amount: 100_000, note: "God has blessed me", updatedAt: "2027-01-10T10:00:00.000Z" };
const asLeader = () => { state.me = { role: "HOD", effectiveRoles: ["MEMBER", "HOD"] }; };

describe("the building pledge card", () => {
  it.each([[["MEMBER"]], [["VISITOR"]]])("is hidden from %j", (roles) => {
    state.me = { role: roles[0], effectiveRoles: roles };
    expect(render(<BuildingPledgeCard />).container).toBeEmptyDOMElement();
  });

  it("asks for the amount every month and the day they pay", async () => {
    asLeader();
    state.mine = { month: "2027-01", pledge: null };
    state.save.mockResolvedValue(pledge());
    render(<BuildingPledgeCard />);
    fireEvent.click(screen.getByRole("button", { name: "Make my pledge" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the amount you will give every month");
    fireEvent.change(screen.getByLabelText("Amount I will give every month"), { target: { value: "50,000" } });
    fireEvent.click(screen.getByRole("button", { name: "Make my pledge" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose the day of the month you will pay");
    expect(state.save).not.toHaveBeenCalled();
  });

  it("shows the regular pledge and the months they give more", () => {
    asLeader();
    state.mine = { month: "2027-02", pledge: pledge({ months: [feb] }) };
    render(<BuildingPledgeCard />);
    expect(screen.getByText("₦50,000")).toBeInTheDocument();
    expect(screen.getByText("Paid on the 5th of each month")).toBeInTheDocument();
    expect(screen.getByText("February 2027: ₦100,000")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Go back to your regular amount for February 2027" }));
    expect(state.clear).toHaveBeenCalledWith("2027-02");
  });

  it("lets them give more in a particular month", async () => {
    asLeader();
    state.mine = { month: "2027-01", pledge: pledge() };
    state.setMonth.mockResolvedValue(pledge({ months: [feb] }));
    render(<BuildingPledgeCard />);
    fireEvent.click(screen.getByRole("button", { name: /Give more in a month/ }));
    expect(screen.getByText(/Your regular ₦50,000 stays the same/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("What I will give in January 2027"), { target: { value: "100,000" } });
    fireEvent.click(screen.getByRole("button", { name: "Save for January 2027" }));
    await waitFor(() => expect(state.setMonth).toHaveBeenCalledWith({ month: "2027-01", amount: 100_000, note: undefined }));
  });
});

describe("the monthly sums", () => {
  it("uses the month's own amount, else the regular one from the start month", () => {
    const p = pledge({ months: [feb] });
    expect(amountFor(p, "2026-12")).toBe(0);
    expect(amountFor(p, "2027-01")).toBe(50_000);
    expect(amountFor(p, "2027-02")).toBe(100_000);
    expect(amountFor(p, "2027-03")).toBe(50_000);
    expect(committedThrough(p, "2027-03")).toBe(200_000);
  });

  it("names days, and offers months from the first pledge to a year ahead", () => {
    expect([1, 2, 3, 11, 22, 31].map(ordinalDay)).toEqual(["1st", "2nd", "3rd", "11th", "22nd", "31st"]);
    const months = monthOptions([pledge({ startMonth: "2026-12" })], "2027-01");
    expect(months[0]).toBe("2028-01");
    expect(months[months.length - 1]).toBe("2026-12");
  });

  it("exports the month as CSV, every role as Leader, defusing formulas", () => {
    const csv = buildingPledgesCsv([pledge({ months: [feb] }), pledge({ id: "x", name: "=HYPERLINK()", role: "SUPER_ADMIN" })], "2027-02", "2027-02").split("\n");
    expect(csv[0]).toBe("Name,Email,Role,Month,Pledge for the month (NGN),Regular monthly pledge (NGN),Pays on,Committed so far (NGN),Note,Pledged on");
    expect(csv[1]).toBe("Ada Obi,ada@example.com,Leader,February 2027,100000,50000,the 5th,150000,God has blessed me,2027-01-03");
    expect(csv[2].startsWith("'=HYPERLINK(),ada@example.com,Leader,February 2027,50000,")).toBe(true);
  });
});
