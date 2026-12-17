import { readFileSync } from "fs";
import { join } from "path";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Me, MyPledge } from "@/lib/api/leader-pledges";

const state = vi.hoisted(() => ({ me: undefined as unknown, create: vi.fn(), update: vi.fn(), action: vi.fn(), pay: vi.fn(), record: vi.fn() }));
vi.mock("@/lib/api/leader-pledges", async (actual) => ({
  ...(await actual<typeof import("@/lib/api/leader-pledges")>()),
  useMyPledge: () => ({ data: state.me }),
  useCreatePledge: () => ({ mutateAsync: state.create, isPending: false }),
  useUpdatePledge: () => ({ mutateAsync: state.update, isPending: false }),
  usePledgeAction: () => ({ mutate: state.action, mutateAsync: state.action, isPending: false }),
  usePayPledge: () => ({ mutateAsync: state.pay, isPending: false }),
  useRecordOwnPayment: () => ({ mutateAsync: state.record, isPending: false }),
}));

import { commitmentLine, defaultStartMonth, PLEDGE_RULES, pledgeErrors } from "@/lib/api/leader-pledges";
import { LeaderPledgeHome } from "./LeaderPledgeHome";
import { RecordPaymentSection } from "./RecordPaymentSection";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const campaign = { id: "c1", title: "Building Project", description: "Our new auditorium", minPledgeKobo: 1_000_000, startMonth: "2026-01", endMonth: null };
const leader = (o: Partial<Extract<Me, { eligible: true }>> = {}): Me => ({ eligible: true, campaign, pledge: null, prompt: false, providers: [], ...o });
const pledge: MyPledge = {
  id: "p1", monthlyAmountKobo: 5_000_000, dueDay: 5, startMonth: "2027-01", status: "ACTIVE", note: null, nextDueDate: "2027-02-05",
  thisMonth: { month: "2027-01", expectedKobo: 5_000_000, receivedKobo: 1_000_000, dueDate: "2027-01-05", status: "PARTIAL" },
  upcomingChange: null, payments: [],
};

describe("the pledge rules", () => {
  it("match the server's schema", () => {
    const server = readFileSync(join(process.cwd(), "../ehc-backend/src/leader-pledges/leader-pledges.schema.ts"), "utf8");
    expect(server).toContain(".max(31, 'Choose a day from 1 to 31')");
    expect(server).toContain(".min(1, 'Choose a day from 1 to 31')");
    expect(server).toContain(`.max(${PLEDGE_RULES.maxAmount.toLocaleString("en-US").replace(/,/g, "_")}, 'That amount is too large')`);
    expect(server).toContain(`.max(${PLEDGE_RULES.noteMax}, 'Keep the note under 500 characters')`);
  });

  it("check amount, day and the smallest pledge", () => {
    expect(pledgeErrors({ monthlyAmount: 50_000, dueDay: 5, minPledgeKobo: 1_000_000 })).toEqual({});
    expect(pledgeErrors({ monthlyAmount: 5_000, dueDay: 5, minPledgeKobo: 1_000_000 }).monthlyAmount).toMatch(/smallest monthly pledge is ₦10,000/);
    expect(pledgeErrors({ monthlyAmount: null, dueDay: 32 })).toEqual({ monthlyAmount: expect.any(String), dueDay: "Choose a day from 1 to 31" });
  });

  it("spell out the commitment, with no em dash", () => {
    const line = commitmentLine(50_000, 5, "2027-01");
    expect(line).toBe("I commit to give ₦50,000 on the 5th of every month, starting January 2027.");
    expect(line).not.toMatch(new RegExp(String.fromCharCode(0x2014)));
  });

  it("start next month once this month's day has passed, using a short month's last day", () => {
    expect(defaultStartMonth(5, new Date("2027-01-10T09:00:00Z"))).toBe("2027-02");
    expect(defaultStartMonth(31, new Date("2027-02-28T09:00:00Z"))).toBe("2027-02");
  });
});

describe("on the dashboard home", () => {
  it("shows a member nothing", () => {
    state.me = { eligible: false };
    expect(render(<LeaderPledgeHome />).container).toBeEmptyDOMElement();
  });

  it("asks a leader who has not pledged, opening the form by itself", async () => {
    state.me = leader({ prompt: true });
    render(<LeaderPledgeHome />);
    expect(screen.getByRole("heading", { name: "Make your monthly commitment" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Remind me later" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remind me later" }));
    expect(state.action).toHaveBeenCalledWith("snooze");
    // The card at the top stays: it cannot be dismissed until they pledge.
    expect(screen.getByRole("heading", { name: "Make your monthly commitment" })).toBeInTheDocument();
  });

  it("does not open the form while snoozed, but keeps the card", () => {
    state.me = leader({ prompt: false });
    render(<LeaderPledgeHome />);
    expect(screen.getByRole("heading", { name: "Make your monthly commitment" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remind me later" })).toBeNull();
  });

  it("shows a pledge's commitment, this month's standing and paying with each gateway", async () => {
    state.me = leader({ pledge, providers: [{ id: "paystack", label: "Paystack" }, { id: "opay", label: "OPay" }] });
    state.pay.mockResolvedValue({ authorizationUrl: "https://pay.test" });
    render(<LeaderPledgeHome />);
    expect(screen.getByText(/on the 5th of every month/)).toBeInTheDocument();
    expect(screen.getByText("Partial")).toBeInTheDocument();
    expect(screen.getByText("₦10,000 of ₦50,000")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Give (₦40,000 left this month)" }));
    expect(screen.getByRole("button", { name: "Give ₦40,000 with Paystack" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Amount to give (₦)"), { target: { value: "60,000" } });
    fireEvent.click(screen.getByRole("button", { name: "Give ₦60,000 with OPay" }));
    await waitFor(() => expect(state.pay).toHaveBeenCalledWith({ provider: "opay", amount: 60_000 }));
  });

  it("shows what all leaders together pledged and gave, whether or not this leader has pledged", () => {
    const paid = { id: "x1", periodMonth: "2027-01", amountKobo: 1_000_000, method: "TRANSFER", paidAt: "2027-01-04T09:00:00Z", note: null, reference: null, recordedByYou: true, hasStatement: false };
    const together = { pledgedMonthlyKobo: 119_000_000, givenKobo: 23_000_000 };
    state.me = leader({ pledge: { ...pledge, payments: [paid, { ...paid, id: "x2", amountKobo: 1_500_000 }] }, together });
    const { unmount } = render(<LeaderPledgeHome />);
    expect(screen.getByRole("heading", { name: "My pledge so far" })).toBeInTheDocument();
    for (const amount of ["₦25,000", "₦1,190,000", "₦230,000"]) expect(screen.getByText(amount)).toBeInTheDocument();
    unmount();
    state.me = leader({ together });
    render(<LeaderPledgeHome />);
    expect(screen.getByText("₦1,190,000")).toBeInTheDocument();
  });

  it("leaves out the month's standing while nothing is due", () => {
    state.me = leader({ pledge: { ...pledge, thisMonth: { month: "2026-12", expectedKobo: 0, receivedKobo: 0, dueDate: "2026-12-05", status: "NONE" } } });
    render(<LeaderPledgeHome />);
    expect(screen.queryByText("December 2026")).toBeNull();
    expect(screen.queryByText("₦0 of ₦0")).toBeNull();
    expect(screen.getByText("Given so far")).toBeInTheDocument();
  });

  it("shows only the account under By transfer or cash, and points to Record a payment", () => {
    state.me = leader({ pledge });
    render(<LeaderPledgeHome />);
    expect(screen.queryByRole("button", { name: /Cancel pledge/ })).toBeNull();
    expect(screen.queryByRole("link", { name: "Record a payment" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Give (₦40,000 left this month)" }));
    fireEvent.click(screen.getByRole("tab", { name: "Give online" }));
    expect(screen.getByText(/Online giving is not switched on yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "By transfer or cash" }));
    expect(screen.getByText("2007060223")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Record my payment" })).toBeNull();
  });

  it("records a transfer on My Pledge, with no month or bank reference to fill in", async () => {
    state.record.mockResolvedValue({ id: "pay1", periodMonth: "2027-01" });
    render(<RecordPaymentSection pledge={pledge} />);
    expect(screen.queryByLabelText("Towards")).toBeNull();
    expect(screen.queryByLabelText(/Bank reference/)).toBeNull();
    expect(screen.getByLabelText(/Bank statement or receipt/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Record my payment" }));
    await waitFor(() => expect(state.record).toHaveBeenCalledWith(expect.objectContaining({ amount: 40_000, method: "TRANSFER" })));
  });
});
