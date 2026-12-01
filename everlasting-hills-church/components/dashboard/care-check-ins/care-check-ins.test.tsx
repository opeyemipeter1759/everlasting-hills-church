import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CheckIn, CheckInPerson } from "@/lib/api/care-check-ins";

const me = vi.hoisted(() => ({ data: undefined as { role: string | null; effectiveRoles?: string[] } | undefined }));
vi.mock("@/lib/api", () => ({ useMe: () => ({ data: me.data }) }));
vi.mock("@/lib/api/care-check-ins", () => ({
  useMyCheckIns: () => ({ data: { pages: [{ items: [] }] }, isLoading: false, isError: false }),
  useMyCheckInSummary: () => ({ data: { week: 2, month: 9, flagged: 1, people: 7 }, isLoading: false }),
  useLogCheckIn: () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false }),
  useCheckInPeople: () => ({ data: [] }),
}));

import { CareCheckInCard } from "./CareCheckInCard";
import { CheckInForm } from "./CheckInForm";
import { isLeaderRoles } from "./useIsLeader";
import { checkInsCsv } from "./audit/export-csv";

afterEach(cleanup);

describe("who sees the check-in desk", () => {
  it.each([["UNIT_LEAD"], ["HOD"], ["ADMIN_HEAD"], ["ADMIN"], ["PASTOR"], ["HEAD_USHER"], ["SUPER_ADMIN"]])("%s does", (role) => {
    me.data = { role, effectiveRoles: ["MEMBER", role] };
    render(<CareCheckInCard />);
    const card = screen.getByRole("region", { name: "Care check-ins" });
    expect(card).toHaveTextContent("This week2");
    expect(card).toHaveTextContent("Flagged1");
  });

  it.each([[["MEMBER"]], [["VISITOR"]], [[]]])("%j does not", (roles) => {
    me.data = { role: roles[0] ?? null, effectiveRoles: roles };
    const { container } = render(<CareCheckInCard />);
    expect(container).toBeEmptyDOMElement();
  });

  it("falls back to the single role when the full set is missing", () => {
    expect(isLeaderRoles(["pastor"])).toBe(true);
    expect(isLeaderRoles(["member", null])).toBe(false);
  });
});

const person: CheckInPerson = {
  kind: "VISITOR", id: "v1", name: "Ada Obi", photoUrl: null, phone: null, email: null, groups: [], label: "First-timer", lastCheckInAt: null, checkInCount: 0,
};

describe("the check-in form", () => {
  it("asks for a mood and some feedback before saving", () => {
    const onSubmit = vi.fn();
    render(<CheckInForm person={person} saving={false} onSubmit={onSubmit} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Save check-in" }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Choose how they seemed")).toBeInTheDocument();
    expect(screen.getByText("Write a few words about the conversation")).toBeInTheDocument();
  });

  it("flags an urgent check-in for follow-up on its own", () => {
    const onSubmit = vi.fn();
    render(<CheckInForm person={person} saving={false} onSubmit={onSubmit} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Needs urgent care/ }));
    fireEvent.click(screen.getByRole("button", { name: "Prayer" }));
    fireEvent.change(screen.getByPlaceholderText(/What did Ada share/), { target: { value: "Hospitalised, needs prayer" } });
    fireEvent.click(screen.getByRole("button", { name: "Save check-in" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ subjectKind: "VISITOR", subjectId: "v1", channel: "CALL", mood: "URGENT", topics: ["PRAYER"], needsFollowUp: true }),
    );
  });
});

describe("the CSV export", () => {
  it("names the logger and keeps formulas out of spreadsheets", () => {
    const item: CheckIn = {
      id: "c1", channel: "VISIT", mood: "GOOD", topics: ["FAMILY"], note: '=HYPERLINK("x")', needsFollowUp: false,
      contactedAt: "2026-11-30T10:00:00.000Z", createdAt: "2026-11-30T10:00:00.000Z",
      person: { ...person, groups: ["Choir"] }, subject: { kind: "VISITOR", id: "v1" },
      author: { profileId: "p1", name: "Tolu Ade", photoUrl: null },
    };
    const [, row] = checkInsCsv([item]).split("\r\n");
    expect(row).toContain("Ada Obi,First-timer,Choir,Doing well,Home visit,Family,No");
    expect(row).toContain(`"'=HYPERLINK(""x"")"`);
    expect(row.endsWith("Tolu Ade")).toBe(true);
  });
});
