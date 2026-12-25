import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GiftChangeMember from "./GiftChangeMember";
import { changeSummary } from "./gift-pairing-ui";
import type { GiftDraw } from "@/lib/api/gift-exchange-draw";

const change = vi.fn();
vi.mock("@/lib/api/gift-exchange-draw", () => ({
  useChangeGiftMember: () => ({ mutate: change, isPending: false }),
  useGiftEmailStatus: () => ({ data: { emailedAt: "2026-12-24T10:00:00Z" } }),
  useGiftCandidates: (q: string) => ({ data: q ? [{ id: "n", name: "Nneka Obi" }] : undefined, isLoading: false, isError: false }),
}));
vi.mock("@/components/dashboard/follow-up/MasterListToolbar", () => ({ useDebounced: (v: string) => v }));
vi.mock("@/components/ui/toast/toast", () => ({ showToast: { success: vi.fn(), error: vi.fn() } }));

const p = (giverId: string, giverName: string, receiverId: string, receiverName: string) => ({ giverId, giverName, receiverId, receiverName });
const groups: GiftDraw["groups"] = [
  { group: "GIFT_ONLY", pairs: [p("a", "Ada Eze", "b", "Bola Ojo"), p("b", "Bola Ojo", "c", "Chidi Uba"), p("c", "Chidi Uba", "a", "Ada Eze")] },
  { group: "PICNIC", pairs: [p("x", "Xena", "y", "Yemi"), p("y", "Yemi", "x", "Xena")] },
];
const choose = (query: string, name: RegExp) => {
  render(<GiftChangeMember groups={groups} />);
  fireEvent.change(screen.getByLabelText("Member"), { target: { value: query } });
  fireEvent.click(screen.getByRole("button", { name }));
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("changing one member in the approved pairs", () => {
  it("finds a member by full name in any order and removes them", () => {
    choose("ojo bola", /Bola Ojo/);
    expect(screen.getByText(/Ada Eze will be emailed their new partner/)).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yes, remove Bola Ojo" }));
    expect(change).toHaveBeenCalledWith({ action: "remove", memberId: "b" }, expect.any(Object));
  });

  it("replaces them with someone searched for", () => {
    choose("bola", /Bola Ojo/);
    fireEvent.click(screen.getByLabelText("Replace"));
    const confirm = screen.getByRole("button", { name: "Yes, replace Bola Ojo" });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Replace with"), { target: { value: "nneka" } });
    fireEvent.click(screen.getByRole("button", { name: "Nneka Obi" }));
    expect(screen.getByText(/Ada Eze and Nneka Obi will both be emailed/)).toBeInTheDocument();
    fireEvent.click(confirm);
    expect(change).toHaveBeenCalledWith({ action: "replace", memberId: "b", replacementId: "n" }, expect.any(Object));
  });

  it("moves them to gift exchange + picnic", () => {
    choose("bola", /Bola Ojo/);
    fireEvent.click(screen.getByLabelText("Move to gift exchange + picnic"));
    expect(screen.getByText(/They will be signed up for the picnic/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Yes, move Bola Ojo" }));
    expect(change).toHaveBeenCalledWith({ action: "move", memberId: "b", group: "PICNIC" }, expect.any(Object));
  });

  it("only allows replacing someone in a group of two", () => {
    choose("xena", /Xena/);
    expect(screen.getByLabelText("Remove")).toBeDisabled();
    expect(screen.getByLabelText("Replace")).toBeEnabled();
    expect(screen.getByRole("button", { name: "Yes, remove Xena" })).toBeDisabled();
  });

  it("says who could not be emailed", () => {
    const changes = [{ giverName: "Ada", receiverName: "Chidi", emailed: false }];
    expect(changeSummary({ changes, partnersEmailed: true })).toBe("Ada now buys for Chidi. Could not email Ada, so please tell them.");
    expect(changeSummary({ changes, partnersEmailed: false })).toBe("Ada now buys for Chidi.");
  });
});
