import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LeaderPledge } from "@/lib/api/leader-pledges";

const state = vi.hoisted(() => ({
  me: undefined as { role: string | null; effectiveRoles?: string[] } | undefined,
  mine: null as LeaderPledge | null,
  save: null as unknown as ReturnType<typeof vi.fn>,
}));
vi.mock("@/lib/api", () => ({ useMe: () => ({ data: state.me }) }));
vi.mock("@/lib/api/leader-pledges", () => ({
  useMyBuildingPledge: () => ({ data: state.mine, isLoading: false, isError: false }),
  useSaveBuildingPledge: () => ({ mutateAsync: state.save, isPending: false }),
}));

import { BuildingPledgeCard } from "./BuildingPledgeCard";
import { parseNaira } from "./BuildingPledgeForm";
import { buildingPledgesCsv } from "./BuildingPledgesList";

afterEach(cleanup);

const pledge: LeaderPledge = {
  id: "f1", profileId: "p1", name: "Ada Obi", email: "ada@example.com", role: "HOD", amount: 500_000,
  note: "In two parts", completeBy: "2027-06-30", createdAt: "2026-12-13T10:00:00.000Z", updatedAt: "2026-12-13T10:00:00.000Z",
};
const asLeader = () => { state.me = { role: "HOD", effectiveRoles: ["MEMBER", "HOD"] }; };

describe("the building pledge card", () => {
  it.each([[["MEMBER"]], [["VISITOR"]]])("is hidden from %j", (roles) => {
    state.me = { role: roles[0], effectiveRoles: roles };
    const { container } = render(<BuildingPledgeCard />);
    expect(container).toBeEmptyDOMElement();
  });

  it("lets a leader commit an amount, with commas, a note and a date", async () => {
    asLeader();
    state.mine = null;
    state.save = vi.fn().mockResolvedValue(pledge);
    render(<BuildingPledgeCard />);
    fireEvent.change(screen.getByLabelText(/Amount you commit/), { target: { value: "500,000" } });
    fireEvent.change(screen.getByLabelText(/Until when/), { target: { value: "2027-06-30" } });
    fireEvent.change(screen.getByLabelText(/Note/), { target: { value: " In two parts " } });
    fireEvent.click(screen.getByRole("button", { name: "Make my pledge" }));
    await waitFor(() => expect(state.save).toHaveBeenCalledWith({ amount: 500_000, note: "In two parts", completeBy: "2027-06-30" }));
  });

  it("asks for an amount before saving", () => {
    asLeader();
    state.mine = null;
    state.save = vi.fn();
    render(<BuildingPledgeCard />);
    fireEvent.click(screen.getByRole("button", { name: "Make my pledge" }));
    expect(state.save).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the amount");
  });

  it("shows the pledge, and lets them change it", () => {
    asLeader();
    state.mine = pledge;
    render(<BuildingPledgeCard />);
    expect(screen.getByText("₦500,000")).toBeInTheDocument();
    expect(screen.getByText("/ month")).toBeInTheDocument();
    expect(screen.getByText("Until 30 June 2027")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Change my pledge/ }));
    expect(screen.getByLabelText(/Amount you commit/)).toHaveValue("500,000");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  });
});

describe("helpers", () => {
  it("reads naira typed with commas, spaces or the sign", () => {
    expect(parseNaira("₦ 1,250,000")).toBe(1_250_000);
    expect(parseNaira("0")).toBeNull();
    expect(parseNaira("12.5")).toBeNull();
    expect(parseNaira("")).toBeNull();
  });

  it("exports every pledge as CSV, defusing formulas", () => {
    const csv = buildingPledgesCsv([pledge, { ...pledge, id: "f2", name: "=HYPERLINK()", role: "SUPER_ADMIN", note: null, completeBy: null }]).split("\n");
    expect(csv[0]).toBe("Name,Email,Role,Monthly pledge (NGN),Until,Note,Pledged on,Last updated");
    expect(csv[1]).toBe("Ada Obi,ada@example.com,Leader,500000,2027-06-30,In two parts,2026-12-13,2026-12-13");
    expect(csv[2].startsWith("'=HYPERLINK()")).toBe(true);
    expect(csv[2].split(",")[2]).toBe("Leader"); // a Super Admin pledges as a leader too
  });
});
