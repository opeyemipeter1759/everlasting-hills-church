import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AwardSlide } from "./AwardSlide";
import { faithful } from "../wrapped-fixtures";

afterEach(cleanup);

describe("AwardSlide", () => {
  it("names winners with photos, initials without, and the others count", () => {
    render(<AwardSlide award={{ ...faithful, winners: [{ name: "Ada Obi", photoUrl: "https://x/a.jpg", value: 25 }, { name: "Tunde Bello", photoUrl: null, value: 25 }], othersCount: 4 }} />);
    expect(screen.getByRole("img", { name: "Ada Obi" })).toBeInTheDocument();
    expect(screen.getByText("TB")).toBeInTheDocument();
    expect(screen.getByText(/and 4 others/)).toBeInTheDocument();
  });

  it("shows the member placing, or just the zero", () => {
    const { rerender } = render(<AwardSlide award={{ ...faithful, mine: { value: 18, topPercent: 15 } }} />);
    expect(screen.getByText("You: 18 services · Top 15%")).toBeInTheDocument();
    rerender(<AwardSlide award={{ ...faithful, mine: { value: 0, topPercent: null } }} />);
    expect(screen.getByText("You: 0 services")).toBeInTheDocument();
  });

  it("uses the singular for one", () => {
    render(<AwardSlide award={{ ...faithful, mine: { value: 1, topPercent: 100 } }} />);
    expect(screen.getByText("You: 1 service · Top 100%")).toBeInTheDocument();
  });

  it("says no winner yet when nobody has any", () => {
    render(<AwardSlide award={{ ...faithful, winners: [], othersCount: 0 }} />);
    expect(screen.getByText("No winner yet")).toBeInTheDocument();
  });
});
