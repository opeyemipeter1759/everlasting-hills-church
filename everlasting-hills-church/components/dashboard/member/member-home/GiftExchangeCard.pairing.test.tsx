import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GiftExchangeCard } from "./GiftExchangeCard";
import type { GiftExchangeState } from "@/lib/api/gift-exchange";

let state: GiftExchangeState | undefined;
const register = vi.fn();
const withdraw = vi.fn();
vi.mock("@/lib/api/gift-exchange", () => ({
  useGiftExchange: () => ({ data: state, refetch: vi.fn() }),
  useRegisterGiftExchange: () => ({ mutate: register, isPending: false }),
  useWithdrawGiftExchange: () => ({ mutate: withdraw, isPending: false }),
}));
vi.mock("@/lib/api/picnic", () => ({
  usePicnicDayLabel: () => "Picnic: date to be announced",
  usePicnicContent: () => ({ data: null }),
  usePicnicPhoto: () => ({ src: "https://images.unsplash.com/photo-1?w=800", alt: "", caption: null, credit: null }),
}));
vi.mock("@/components/ui/toast/toast", () => ({ showToast: { success: vi.fn(), error: vi.fn() } }));

const TARGET = "2026-12-06T00:00:00.000+01:00";
const base: GiftExchangeState = { registered: false, status: null, giftExchange: false, picnic: false, rejectionReason: null,
  totalInterested: 12, targetDate: TARGET, serverTime: "2026-12-05T22:00:00.000Z", clockOffsetMs: 0, pairing: null, buyingFor: null, registrationOpen: true };
const signedUp = (over: Partial<GiftExchangeState> = {}): GiftExchangeState =>
  ({ ...base, registered: true, status: "INTERESTED", giftExchange: true, picnic: true, ...over });

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-05T22:00:00.000Z") }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("the gift exchange card around pairing", () => {
  it("still lets a member sign up after the countdown, until the pairs are approved", () => {
    state = { ...base, pairing: "PENDING" };
    render(<GiftExchangeCard />);
    expect(screen.getByRole("button", { name: "Register" })).toBeInTheDocument();
  });

  it("closes sign-ups and changes once the pairs are approved", () => {
    state = { ...base, registrationOpen: false };
    const { unmount } = render(<GiftExchangeCard />);
    expect(screen.queryByRole("button", { name: "Register" })).not.toBeInTheDocument();
    expect(screen.getByText(/sign-ups are closed/)).toBeInTheDocument();
    unmount();
    state = signedUp({ pairing: "APPROVED", buyingFor: { name: "Ada Obi", photoUrl: null }, registrationOpen: false });
    render(<GiftExchangeCard />);
    expect(screen.queryByRole("button", { name: "Change" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Withdraw" })).not.toBeInTheDocument();
  });

  it("says partners are being matched while the admin reviews the pairs, with no countdown", () => {
    state = signedUp({ pairing: "PENDING" });
    render(<GiftExchangeCard />);
    expect(screen.getByText("Gift partners are being matched")).toBeInTheDocument();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });

  it("shows who the member is buying for once the pairs are approved", () => {
    state = signedUp({ pairing: "APPROVED", buyingFor: { name: "Ada Obi", photoUrl: null } });
    render(<GiftExchangeCard />);
    expect(screen.getByText(/buying a gift for/)).toBeInTheDocument();
    expect(screen.getByText("Ada Obi")).toBeInTheDocument();
  });
});
