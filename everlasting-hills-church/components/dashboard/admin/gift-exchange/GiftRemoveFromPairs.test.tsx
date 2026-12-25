import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GiftRemoveFromPairs from "./GiftRemoveFromPairs";
import type { GiftDraw } from "@/lib/api/gift-exchange-draw";

const removeMember = vi.fn();
vi.mock("@/lib/api/gift-exchange-draw", () => ({
  useRemoveFromGiftPairs: () => ({ mutate: removeMember, isPending: false }),
  useGiftEmailStatus: () => ({ data: { emailedAt: "2026-12-24T10:00:00Z" } }),
}));
vi.mock("@/components/ui/toast/toast", () => ({ showToast: { success: vi.fn(), error: vi.fn() } }));

const groups: GiftDraw["groups"] = [
  { group: "GIFT_ONLY", pairs: [
    { giverId: "a", giverName: "Ada", receiverId: "b", receiverName: "Bola" },
    { giverId: "b", giverName: "Bola", receiverId: "c", receiverName: "Chidi" },
    { giverId: "c", giverName: "Chidi", receiverId: "a", receiverName: "Ada" },
  ] },
  { group: "PICNIC", pairs: [
    { giverId: "x", giverName: "Xena", receiverId: "y", receiverName: "Yemi" },
    { giverId: "y", giverName: "Yemi", receiverId: "x", receiverName: "Xena" },
  ] },
];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("removing a member from approved pairs", () => {
  it("shows who changes, then removes after confirming", () => {
    render(<GiftRemoveFromPairs groups={groups} />);
    const select = screen.getByLabelText("Member to remove");
    // Xena and Yemi are a circle of two, so neither can leave on their own.
    expect(Array.from(select.querySelectorAll("option")).map((o) => o.textContent)).toEqual(["Choose a member", "Ada", "Bola", "Chidi"]);
    fireEvent.change(select, { target: { value: "b" } });
    expect(screen.getByText(/Ada will be emailed the change/)).toHaveTextContent("Ada will buy for Chidi instead of Bola");
    expect(removeMember).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Yes, remove Bola/ }));
    expect(removeMember).toHaveBeenCalledWith("b", expect.any(Object));
  });
});
