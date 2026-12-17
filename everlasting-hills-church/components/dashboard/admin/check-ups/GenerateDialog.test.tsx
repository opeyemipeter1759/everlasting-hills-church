import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CheckUpLeader } from "@/lib/api/check-ups";

const generate = vi.fn();
const addLeader = vi.fn();
const removeLeader = vi.fn();
vi.mock("@/lib/api/check-ups", () => ({
  useGenerateCheckUps: () => ({ mutate: generate, isPending: false, reset: vi.fn() }),
  useAddCheckUpLeader: () => ({ mutate: addLeader, isPending: false }),
  useRemoveCheckUpLeader: () => ({ mutate: removeLeader, isPending: false }),
}));
vi.mock("@/lib/api/people", () => ({
  usePeople: () => ({
    data: { data: [{ id: "m1", name: "Ada Obi", firstName: "Ada", lastName: "Obi", gender: "Female", phone: null }, { id: "bro", name: "Bro Tunde", firstName: "Bro", lastName: "Tunde", gender: "Male", phone: null }] },
    isLoading: false,
    isError: false,
  }),
}));
vi.mock("@/components/dashboard/follow-up/MasterListToolbar", () => ({ useDebounced: (v: string) => v }));
vi.mock("@/components/ui/toast/toast", () => ({ showToast: { success: vi.fn(), error: vi.fn() } }));

import { GenerateDialog } from "./GenerateDialog";

const LEADERS: CheckUpLeader[] = [
  { id: "bro", name: "Bro Tunde", photoUrl: null, gender: "MALE" },
  { id: "sis", name: "Sis Bola", photoUrl: null, gender: "FEMALE", added: true },
];
const open = () => render(<GenerateDialog open onClose={vi.fn()} leaders={LEADERS} replacesDraft={false} />);

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("Shuffle leaders dialog", () => {
  it("shuffles for the month picked", () => {
    open();
    fireEvent.change(screen.getByLabelText("Month"), { target: { value: "2027-02" } });
    fireEvent.click(screen.getByRole("button", { name: /^Shuffle$/ }));
    expect(generate.mock.calls[0][0]).toMatchObject({ month: "2027-02", groups: ["MEMBER", "WORKER", "VISITOR"] });
  });

  it("adds a member as a leader, and does not offer someone already listed", () => {
    open();
    fireEvent.change(screen.getByLabelText("Add a leader"), { target: { value: "ad" } });
    expect(screen.getByRole("button", { name: "Add Bro Tunde" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Add Ada Obi" }));
    expect(addLeader.mock.calls[0][0]).toBe("m1");
  });

  it("only lets a leader added by name be removed", () => {
    open();
    expect(screen.queryByRole("button", { name: "Remove Bro Tunde as a check-up leader" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remove Sis Bola as a check-up leader" }));
    expect(removeLeader.mock.calls[0][0]).toBe("sis");
  });
});
