import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PremaritalCard } from "./PremaritalCard";

const access = vi.hoisted(() => ({ couple: false }));
vi.mock("@/lib/api/premarital", () => ({ useMarriageAccess: () => ({ data: { couple: access.couple } }) }));

afterEach(cleanup);

describe("the pre-marital card on the member dashboard", () => {
  it("opens the member's own counselling when they have an application", () => {
    access.couple = true;
    render(<PremaritalCard />);
    expect(screen.getByRole("link", { name: /open pre-marital counselling/i }).getAttribute("href")).toBe("/dashboard/pre-marital");
  });

  it("shows nothing to a member without one", () => {
    access.couple = false;
    const { container } = render(<PremaritalCard />);
    expect(container.textContent).toBe("");
  });
});
