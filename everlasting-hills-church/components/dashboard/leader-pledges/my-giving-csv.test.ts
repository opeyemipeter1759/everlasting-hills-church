import { describe, expect, it } from "vitest";
import type { MyPledge } from "@/lib/api/leader-pledges";
import { myGivingCsv } from "./my-giving-csv";

const pledge = (payments: MyPledge["payments"]): MyPledge => ({
  id: "p1", monthlyAmountKobo: 15_000_000, dueDay: 5, startMonth: "2027-01", status: "ACTIVE", note: null, nextDueDate: "2027-01-05",
  thisMonth: { month: "2027-01", expectedKobo: 15_000_000, receivedKobo: 0, dueDate: "2027-01-05", status: "DUE" },
  upcomingChange: null, payments, createdAt: "2026-12-14T10:00:00Z",
} as MyPledge);

describe("a leader's giving as CSV", () => {
  it("lists every payment oldest first with the total and the pledge", () => {
    const csv = myGivingCsv(pledge([
      { id: "b", periodMonth: "2027-02", amountKobo: 15_000_000, method: "TRANSFER", paidAt: "2027-02-04T11:00:00Z", note: null, reference: null, recordedByYou: true, hasStatement: true },
      { id: "a", periodMonth: "2027-01", amountKobo: 15_000_000, method: "PAYSTACK", paidAt: "2027-01-05T11:00:00Z", note: "Thank God", reference: null, recordedByYou: false, hasStatement: false },
    ]), "Building Project").split("\n");
    expect(csv[0]).toBe("Building Project: my giving");
    expect(csv[2]).toBe("2027-01-05,January 2027,150000,Online (Paystack),No,Thank God");
    expect(csv[3]).toBe("2027-02-04,February 2027,150000,Bank transfer,Yes,");
    expect(csv).toContain("Total given,,300000");
  });

  it("still downloads before anything is given", () => {
    const csv = myGivingCsv(pledge([]), "Building Project").split("\n");
    expect(csv).toContain("Total given,,0");
    expect(csv).toContain("Pledge started,January 2027");
  });
});
