import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WritingSlide } from "./WritingSlide";
import { sampleYear, zeroYear } from "../wrapped-fixtures";

afterEach(cleanup);

describe("WritingSlide", () => {
  it("shows the member's articles, likes, comments and top article", () => {
    render(<WritingSlide data={sampleYear} />);
    expect(screen.getByText("2", { selector: ".sr-only" })).toBeInTheDocument();
    expect(screen.getByText("articles published")).toBeInTheDocument();
    expect(screen.getByText(/9 likes/)).toBeInTheDocument();
    expect(screen.getByText(/3 comments/)).toBeInTheDocument();
    expect(screen.getByText("My journey of the gospel")).toBeInTheDocument();
  });

  it("shows only the comments for a member who commented but did not write", () => {
    render(<WritingSlide data={{ ...zeroYear, writing: { ...zeroYear.writing!, commentsMade: 4 } }} />);
    expect(screen.getByText(/You left 4 comments/)).toBeInTheDocument();
    expect(screen.queryByText("articles published")).not.toBeInTheDocument();
  });
});
