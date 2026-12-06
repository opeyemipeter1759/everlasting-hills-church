import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AwardSlide } from "./AwardSlide";
import { faithful } from "../wrapped-fixtures";

afterEach(cleanup);

describe("AwardSlide", () => {
  it("names winners with photos, initials without, and the others count", () => {
    render(<AwardSlide award={{ ...faithful, winners: [{ name: "Ada Obi", photoUrl: "https://x/a.jpg", value: 25, detail: null }, { name: "Tunde Bello", photoUrl: null, value: 25, detail: null }], othersCount: 4 }} />);
    expect(screen.getByRole("img", { name: "Ada Obi" })).toBeInTheDocument();
    expect(screen.getByText("TB")).toBeInTheDocument();
    expect(screen.getByText(/and 4 others/)).toBeInTheDocument();
  });

  it("names the winning article", () => {
    render(<AwardSlide award={{ ...faithful, key: "BEST_ARTICLE", title: "Most Loved Article", unit: "likes",
      winners: [{ name: "Ada Obi", photoUrl: null, value: 13, detail: "Grace upon grace" }] }} />);
    expect(screen.getByText("“Grace upon grace”")).toBeInTheDocument();
  });

  it("shows the member placing, and nothing about them at zero", () => {
    const { rerender } = render(<AwardSlide award={{ ...faithful, mine: { value: 18, topPercent: 15 } }} />);
    expect(screen.getByText("You: 18 services · Top 15%")).toBeInTheDocument();
    rerender(<AwardSlide award={{ ...faithful, mine: { value: 0, topPercent: null } }} />);
    expect(screen.queryByText(/^You:/)).not.toBeInTheDocument();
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
