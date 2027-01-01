import { describe, expect, it } from "vitest";
import { normalizePledge, normalizePledgeList, type Pledge, type PledgeList } from "./pledges";

const legacyPledge = {
  id: "pledge-1",
  memberId: "member-1",
  fullName: "Test Member",
  phone: "08012345678",
  email: "member@example.com",
  amount: 120000,
  method: "MONTHLY",
  methodOther: null,
  installmentAmount: 20000,
  completeBy: "2027-01-31",
  contactMe: true,
  createdAt: "2026-09-01T12:00:00.000Z",
  updatedAt: "2026-09-01T12:00:00.000Z",
} as Pledge;

describe("pledge response normalization", () => {
  it("adds safe progress values to a legacy pledge response", () => {
    expect(normalizePledge(legacyPledge)).toMatchObject({
      installments: [],
      amountGiven: 0,
      balance: 120000,
      progressPercent: 0,
    });
  });

  it("rebuilds administration totals from normalized pledges", () => {
    const response = {
      campaign: { key: "sound-media", title: "Sound & Media Project" },
      pledges: [legacyPledge],
    } as PledgeList;

    expect(normalizePledgeList(response).totals).toEqual({
      pledges: 1,
      amount: 120000,
      monthlyPledges: 0,
      monthlyAmount: 0,
      amountGiven: 0,
      balance: 120000,
      wantContact: 1,
    });
  });

  it("keeps monthly giving with no total: no balance and no progress, and totals it a month at a time", () => {
    const monthly = { ...legacyPledge, id: "m", amount: null, installmentAmount: 50000, payDay: 5, completeBy: null, installments: [{ id: "i", amount: 50000, givenOn: "2027-01-05", note: null, createdAt: "" }] } as unknown as Pledge;
    expect(normalizePledge(monthly)).toMatchObject({ amount: null, balance: null, progressPercent: null, amountGiven: 50000, payDay: 5 });
    expect(normalizePledgeList({ campaign: { key: "k", title: "t" }, pledges: [legacyPledge, monthly] } as PledgeList).totals).toEqual({
      pledges: 2, amount: 120000, monthlyPledges: 1, monthlyAmount: 50000, amountGiven: 50000, balance: 120000, wantContact: 2,
    });
  });
});
