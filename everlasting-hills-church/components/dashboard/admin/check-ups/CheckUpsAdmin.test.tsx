import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CheckUpsAdmin from "./CheckUpsAdmin";
import MyCheckUps from "@/components/dashboard/check-ups/MyCheckUps";
import type { CheckUpAssignment, CheckUpsAdminView, MyCheckUps as Mine } from "@/lib/api/check-ups";

let view: CheckUpsAdminView;
let mine: Mine;
const setLeader = vi.fn();
const approve = vi.fn();
vi.mock("@/lib/api/check-ups", () => ({
  useCheckUpsAdmin: () => ({ data: view, isLoading: false, isError: false, refetch: vi.fn() }),
  useMyCheckUps: () => ({ data: mine, isLoading: false, isError: false, refetch: vi.fn() }),
  useGenerateCheckUps: () => ({ mutate: vi.fn(), isPending: false, reset: vi.fn() }),
  useSetCheckUpLeader: () => ({ mutate: setLeader, isPending: false }),
  useRemoveCheckUp: () => ({ mutate: vi.fn(), isPending: false }),
  useApproveCheckUps: () => ({ mutate: approve, isPending: false }),
  useDiscardCheckUps: () => ({ mutate: vi.fn(), isPending: false }),
  downloadCheckUpsXlsx: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/components/dashboard/care-check-ins/CheckInDialog", () => ({
  CheckInDialog: ({ open, person, endpoint }: { open: boolean; person: { name: string } | null; endpoint?: string }) => (open ? <div role="dialog">Feedback on {person?.name} to {endpoint}</div> : null),
}));
vi.mock("@/components/ui/toast/toast", () => ({ showToast: { success: vi.fn(), error: vi.fn() } }));

const LEADERS = [
  { id: "bro", name: "Bro Tunde", photoUrl: null, gender: "MALE" as const, count: 1 },
  { id: "sis", name: "Sis Bola", photoUrl: null, gender: "FEMALE" as const, count: 1 },
  { id: "sis2", name: "Sis Kemi", photoUrl: null, gender: "FEMALE" as const, count: 0 },
];
const person = (name: string) => ({
  kind: "MEMBER" as const, id: name, name, photoUrl: null, phone: "08012345678", email: null, groups: [], label: "Member", lastCheckInAt: null, checkInCount: 0,
});
const item = (id: string, name: string, gender: "MALE" | "FEMALE" | null, leader: (typeof LEADERS)[number] | null, count = 0): CheckUpAssignment => ({
  id, category: "WORKER", gender, notifiedAt: null, subject: { kind: "MEMBER", id }, person: person(name), leader,
  feedback: { count, lastAt: count ? "2026-12-15T10:00:00Z" : null, lastMood: count ? "GOOD" : null, lastNote: count ? "Doing well, prayed together" : null, needsFollowUp: false },
});
const round = (status: "DRAFT" | "APPROVED") => ({
  id: "r1", status, month: "2026-12", groups: ["MEMBER", "WORKER"] as ("MEMBER" | "WORKER")[], visitorDays: 90, createdAt: "2026-12-14T09:00:00Z",
  approvedAt: status === "APPROVED" ? "2026-12-14T10:00:00Z" : null,
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Check-ups (admin)", () => {
  it("offers only leaders of the person's own gender", () => {
    view = { round: round("DRAFT"), inForce: null, leaders: LEADERS, items: [item("a", "Ada", "FEMALE", LEADERS[1])] };
    render(<CheckUpsAdmin />);
    const select = screen.getByLabelText("Leader for Ada");
    const options = within(select).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Not assigned", "Sis Bola", "Sis Kemi"]);
    fireEvent.change(select, { target: { value: "sis2" } });
    expect(setLeader).toHaveBeenCalledWith({ id: "a", leaderId: "sis2" }, expect.anything());
  });

  it("flags people without a leader and asks before approving", () => {
    view = { round: round("DRAFT"), inForce: null, leaders: LEADERS, items: [item("a", "Ada", "FEMALE", LEADERS[1]), item("b", "Tobi", null, null)] };
    render(<CheckUpsAdmin />);
    expect(screen.getByText(/1 person has no leader/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Approve & email leaders/ }));
    expect(screen.getByText(/Email 1 leader their lists\? 1 without a leader will be left out/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Yes, approve/ }));
    expect(approve).toHaveBeenCalled();
  });

  it("shows feedback once approved and can filter to who is still waiting", () => {
    view = {
      round: round("APPROVED"), inForce: null, leaders: LEADERS,
      items: [item("a", "Ada", "FEMALE", LEADERS[1], 2), item("c", "Chidi", "MALE", LEADERS[0])],
    };
    render(<CheckUpsAdmin />);
    expect(screen.getByText("1 / 2")).toBeTruthy();
    expect(screen.getByText("Doing well, prayed together")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Feedback"), { target: { value: "WAITING" } });
    expect(screen.queryByText("Ada")).toBeNull();
    expect(screen.getByText("Chidi")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Export to Excel/ })).toBeTruthy();
  });
});

describe("My check-ups (leader)", () => {
  it("lists my people, waiting first, and opens the feedback form for one", () => {
    mine = { round: round("APPROVED"), items: [item("a", "Ada", "FEMALE", null, 1), item("b", "Bisi", "FEMALE", null)] };
    render(<MyCheckUps />);
    const cards = screen.getAllByRole("listitem");
    expect(cards[0].textContent).toContain("Bisi");
    expect(screen.getByText(/of 2/)).toBeTruthy();
    expect(within(cards[0]).getByRole("link", { name: /WhatsApp/ }).getAttribute("href")).toBe("https://wa.me/2348012345678");
    fireEvent.click(within(cards[0]).getByRole("button", { name: "Send feedback" }));
    expect(screen.getByRole("dialog").textContent).toBe("Feedback on Bisi to /check-ups/mine/feedback");
  });
});
