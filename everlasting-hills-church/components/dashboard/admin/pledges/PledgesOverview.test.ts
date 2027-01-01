import { describe, expect, it } from "vitest";
import type { Pledge } from "@/lib/api/pledges";
import { pledgesCsv } from "./PledgesOverview";

describe("pledge admin export", () => {
  it("includes installment progress and history", () => {
    const pledge: Pledge = {
      id: "pledge-1",
      memberId: null,
      fullName: "Ada Visitor",
      phone: "08012345678",
      email: "ada@example.com",
      amount: 200_000,
      method: "MONTHLY",
      methodOther: null,
      installmentAmount: 50_000,
      completeBy: "2026-12-31",
      contactMe: true,
      installments: [
        {
          id: "installment-1",
          amount: 50_000,
          givenOn: "2026-09-15",
          note: "Bank transfer",
          createdAt: "2026-09-15T10:00:00.000Z",
        },
      ],
      amountGiven: 50_000,
      balance: 150_000,
      progressPercent: 25,
      createdAt: "2026-09-01T10:00:00.000Z",
      updatedAt: "2026-09-15T10:00:00.000Z",
    };

    const csv = pledgesCsv([pledge]);

    expect(csv).toContain("Given (NGN),Balance (NGN),Progress");
    expect(csv).toContain("50000,150000,25%");
    expect(csv).toContain("2026-09-15: 50000 (Bank transfer)");
  });

  it("writes monthly giving with its monthly amount and day, and no total or balance", () => {
    const monthly = {
      id: "m", memberId: null, fullName: "Bola", phone: "0810", email: "b@b.co", amount: null, method: "MONTHLY", methodOther: null,
      installmentAmount: 20_000, payDay: 28, completeBy: null, contactMe: false, installments: [], amountGiven: 0, balance: null,
      progressPercent: null, createdAt: "2027-01-01T10:00:00.000Z", updatedAt: "2027-01-01T10:00:00.000Z",
    } as Pledge;
    const [header, row] = pledgesCsv([monthly]).split("\n");
    expect(header).toContain("Type,Pledge (NGN)");
    expect(header).toContain("Day of month");
    expect(row).toBe("Bola,0810,b@b.co,Monthly giving,,0,,,Monthly giving,20000,28,,,No,2027-01-01,2027-01-01");
  });
});
