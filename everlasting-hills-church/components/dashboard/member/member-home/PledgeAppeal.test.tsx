import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizePledge, type Pledge } from "@/lib/api/pledges";
import { PledgeAppeal } from "./PledgeAppeal";

let pledge: Pledge | null = null;
vi.mock("@/lib/api/pledges", async (actual) => ({
  ...(await actual<typeof import("@/lib/api/pledges")>()),
  useMyPledge: () => ({ data: pledge, isLoading: false }),
}));
vi.mock("./PledgeForm", () => ({ default: () => null, PLEDGE_INTRO: "" }));
vi.mock("@/components/pledge/PledgeProgress", () => ({ default: () => <p>Progress</p> }));

const given = (amountGiven: number) =>
  normalizePledge({
    id: "p1", memberId: "m1", fullName: "Ada Obi", phone: "", email: "ada@mail.test", amount: 50000, method: "ONE_TIME",
    methodOther: null, installmentAmount: null, completeBy: "2027-01-31", contactMe: false, installments: [],
    amountGiven, balance: Math.max(50000 - amountGiven, 0), progressPercent: 0, createdAt: "", updatedAt: "",
  });

afterEach(cleanup);

describe("PledgeAppeal", () => {
  it.each([50000, 60000])("is gone once the pledge is fully paid (%s given)", (amount) => {
    pledge = given(amount);
    const { container } = render(<PledgeAppeal member={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("stays while part of the pledge is still to be paid", () => {
    pledge = given(49999);
    render(<PledgeAppeal member={null} />);
    expect(screen.getByText(/Thank you, Ada\. You pledged/)).toBeInTheDocument();
  });

  it("still invites a member who has not pledged", () => {
    pledge = null;
    render(<PledgeAppeal member={null} />);
    expect(screen.getByRole("button", { name: /Make my pledge/ })).toBeInTheDocument();
  });
});
