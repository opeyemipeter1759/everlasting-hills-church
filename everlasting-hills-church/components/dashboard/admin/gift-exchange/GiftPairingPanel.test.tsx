import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GiftPairingPanel from "./GiftPairingPanel";
import type { GiftDraw, GiftDrawResponse } from "@/lib/api/gift-exchange-draw";

let response: GiftDrawResponse;
const redo = vi.fn();
const setReceiver = vi.fn();
const approve = vi.fn();
const reopen = vi.fn();
const startCountdown = vi.fn();
const setTarget = vi.fn();
const shuffleNow = vi.fn();
const emailPartners = vi.fn();
let emailedAt: string | null = null;
vi.mock("@/lib/api/gift-exchange-draw", () => ({
  useGiftDraw: () => ({ data: response, isLoading: false, isError: false, refetch: vi.fn() }),
  useRedoGiftDraw: () => ({ mutate: redo, isPending: false }),
  useSetGiftReceiver: () => ({ mutate: setReceiver, isPending: false }),
  useApproveGiftDraw: () => ({ mutate: approve, isPending: false }),
  useReopenGiftDraw: () => ({ mutate: reopen, isPending: false }),
  useStartGiftCountdown: () => ({ mutate: startCountdown, isPending: false }),
  useSetGiftDrawTarget: () => ({ mutate: setTarget, isPending: false }),
  useShuffleGiftDrawNow: () => ({ mutate: shuffleNow, isPending: false }),
  useGiftEmailStatus: () => ({ data: { emailedAt }, isLoading: false, isError: false, refetch: vi.fn() }),
  useChangeGiftMember: () => ({ mutate: vi.fn(), isPending: false }),
  useGiftCandidates: () => ({ data: [], isLoading: false, isError: false }),
  useEmailGiftPartners: () => ({ mutate: emailPartners, isPending: false }),
}));
vi.mock("@/components/ui/toast/toast", () => ({ showToast: { success: vi.fn(), error: vi.fn() } }));

const OPENS = "2026-12-06T09:00:00.000+01:00";
const draw = (over: Partial<GiftDraw> = {}): GiftDraw => ({
  id: "d1", status: "DRAFT", targetDate: OPENS, createdAt: "2026-12-06T08:00:00Z", approvedAt: null,
  groups: [
    { group: "GIFT_ONLY", pairs: [
      { giverId: "a", giverName: "Ada", receiverId: "b", receiverName: "Bola" },
      { giverId: "b", giverName: "Bola", receiverId: "c", receiverName: "Chidi" },
      { giverId: "c", giverName: "Chidi", receiverId: "a", receiverName: "Ada" },
    ] },
    { group: "PICNIC", pairs: [
      { giverId: "x", giverName: "Xena", receiverId: "y", receiverName: "Yemi" },
      { giverId: "y", giverName: "Yemi", receiverId: "x", receiverName: "Xena" },
    ] },
  ],
  notInDraw: [], noLongerIn: [], ...over,
});

afterEach(() => {
  cleanup();
  emailedAt = null;
  vi.clearAllMocks();
});

describe("gift partners (admin)", () => {
  it("lets the admin control the countdown and shuffle at any time", () => {
    response = { opensAt: OPENS, draw: null };
    render(<GiftPairingPanel />);
    expect(screen.getByText(/system shuffles the registered members/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Save deadline/ }));
    expect(setTarget).toHaveBeenCalledWith("2026-12-06T08:00:00.000Z", expect.any(Object));
    fireEvent.click(screen.getByRole("button", { name: /Start 3-hour countdown/ }));
    expect(startCountdown).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /Shuffle now/ }));
    expect(shuffleNow).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
  });

  it("shows both groups separately, waiting for approval", () => {
    response = { opensAt: OPENS, draw: draw() };
    render(<GiftPairingPanel />);
    expect(screen.getByText("Waiting for your approval")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Gift exchange only/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Gift exchange \+ picnic/ })).toBeInTheDocument();
    // A picnic member can only be given someone from the picnic group, and never themselves.
    const xena = screen.getByLabelText("Who Xena buys for");
    expect(Array.from(xena.querySelectorAll("option")).map((o) => o.textContent)).toEqual(["Yemi"]);
  });

  it("changes a partner, reshuffles a group, and approves after confirming", () => {
    response = { opensAt: OPENS, draw: draw() };
    render(<GiftPairingPanel />);
    fireEvent.change(screen.getByLabelText("Who Ada buys for"), { target: { value: "c" } });
    expect(setReceiver.mock.calls[0][0]).toEqual({ giverId: "a", receiverId: "c" });

    fireEvent.click(screen.getAllByRole("button", { name: "Reshuffle" })[1]);
    expect(redo.mock.calls[0][0]).toBe("PICNIC");

    fireEvent.click(screen.getByRole("button", { name: /Approve pairs/ }));
    expect(approve).not.toHaveBeenCalled();
    expect(screen.getByText(/Approve 5 pairs\?/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Yes, approve/ }));
    expect(approve).toHaveBeenCalledTimes(1);
  });

  it("warns about people who joined or left after the draw", () => {
    response = { opensAt: OPENS, draw: draw({ notInDraw: [{ memberId: "n", name: "Nneka", group: "GIFT_ONLY" }], noLongerIn: [{ memberId: "c", name: "Chidi" }] }) };
    render(<GiftPairingPanel />);
    expect(screen.getByText(/Nneka/)).toBeInTheDocument();
    expect(screen.getByText(/No longer taking part/)).toBeInTheDocument();
  });

  it("locks the pairs once approved, with a way to reopen", () => {
    response = { opensAt: OPENS, draw: draw({ status: "APPROVED", approvedAt: "2026-12-06T09:30:00Z" }) };
    render(<GiftPairingPanel />);
    expect(screen.getByText(/Approved: members can see their partner/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Who Ada buys for")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reshuffle" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Reopen/ }));
    expect(reopen).toHaveBeenCalledTimes(1);
  });

  it("emails partners only after approval, a date, and a look at the email", () => {
    response = { opensAt: OPENS, draw: draw() };
    const { unmount } = render(<GiftPairingPanel />);
    expect(screen.queryByRole("button", { name: /Preview and send/ })).not.toBeInTheDocument();
    unmount();

    response = { opensAt: OPENS, draw: draw({ status: "APPROVED", approvedAt: "2026-12-06T09:30:00Z" }) };
    render(<GiftPairingPanel />);
    const preview = screen.getByRole("button", { name: /Preview and send/ });
    expect(preview).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Gift exchange date"), { target: { value: "2026-12-26" } });
    fireEvent.click(preview);
    expect(screen.getByText("Saturday, 26 December 2026")).toBeInTheDocument();
    expect(screen.getByText(/Send this to 5 members\?/)).toBeInTheDocument();
    expect(emailPartners).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Yes, send emails/ }));
    expect(emailPartners).toHaveBeenCalledWith("2026-12-26", expect.any(Object));
  });

  it("shows when members were emailed instead of the button", () => {
    emailedAt = "2026-12-24T10:00:00Z";
    response = { opensAt: OPENS, draw: draw({ status: "APPROVED", approvedAt: "2026-12-24T08:47:00Z" }) };
    render(<GiftPairingPanel />);
    expect(screen.getByText(/Members were emailed their partner Thursday/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Preview and send/ })).not.toBeInTheDocument();
  });
});
