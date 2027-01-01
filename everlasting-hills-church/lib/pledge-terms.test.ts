import { describe, expect, it } from "vitest";
import type { Pledge } from "@/lib/api/pledges";
import { ordinalDay, pledgeHeadline, pledgeWhen } from "./pledge-terms";

const base = { methodOther: null, installmentAmount: null, payDay: null, completeBy: null } as const;

describe("a pledge in words", () => {
  it("reads monthly giving as an amount a month on a day", () => {
    const p = { ...base, amount: null, method: "MONTHLY", installmentAmount: 50_000, payDay: 5 } as Pledge;
    expect(pledgeHeadline(p)).toBe("₦50,000 a month");
    expect(pledgeWhen(p)).toBe("on the 5th of every month");
  });

  it("reads a one-off gift as an amount on a date, and an older pledge as it did", () => {
    expect(pledgeWhen({ ...base, amount: 500_000, method: "ONE_TIME", completeBy: "2027-03-01" } as Pledge)).toBe("given once, on 1 March 2027");
    const older = { ...base, amount: 250_000, method: "MONTHLY", installmentAmount: 25_000, completeBy: "2026-12-31" } as Pledge;
    expect(pledgeHeadline(older)).toBe("₦250,000");
    expect(pledgeWhen(older)).toBe("Monthly installments of ₦25,000 · to complete by 31 December 2026");
  });

  it("says day numbers the way people do", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinalDay)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "31st"]);
  });
});
