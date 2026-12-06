import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GatheringSlide } from "./GatheringSlides";
import { WordSlide } from "./WordSlides";
import { IntroSlide } from "./IntroSlide";
import { sampleYear, zeroYear } from "../wrapped-fixtures";

afterEach(cleanup);
const exact = (t: string) => screen.getByText(t, { selector: ".sr-only" });

describe("Gathering and Word slides", () => {
  it("shows services attended, with no missed count", () => {
    render(<GatheringSlide kind="attended" data={sampleYear} />);
    expect(screen.getByText(/You came to 18 of 75 services/)).toBeInTheDocument();
    expect(screen.queryByText(/missed/i)).not.toBeInTheDocument();
  });

  it("shows the run", () => {
    render(<GatheringSlide kind="run" data={sampleYear} />);
    expect(screen.getByText(/services in a row/)).toBeInTheDocument();
    expect(exact("6")).toBeInTheDocument();
  });

  it("names the day it all started", () => {
    render(<GatheringSlide kind="first" data={sampleYear} />);
    expect(screen.getByText("Sunday, 11 January")).toBeInTheDocument();
  });

  it('says "about" for minutes', () => {
    render(<WordSlide kind="sermons" data={{ ...zeroYear, word: { ...zeroYear.word!, minutes: 116 } }} />);
    expect(screen.getByText(/about 116 minutes/)).toBeInTheDocument();
  });

  it("names the top preacher and series, and reading plan days", () => {
    const { unmount } = render(<WordSlide kind="speaker" data={sampleYear} />);
    expect(screen.getByText("Pastor Tunde")).toBeInTheDocument();
    expect(screen.getByText(/Faith/)).toBeInTheDocument();
    unmount();
    render(<WordSlide kind="reading" data={sampleYear} />);
    expect(exact("25")).toBeInTheDocument();
    expect(screen.getByText(/1 book finished/)).toBeInTheDocument();
  });

  it("lists the top sermons in order", () => {
    render(<WordSlide kind="topSermons" data={sampleYear} />);
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Walking by Faith");
    expect(items[1]).toHaveTextContent("Grace Abounds");
    expect(items[0]).toHaveTextContent("52 min");
  });

  it("greets the member for the year", () => {
    render(<IntroSlide data={sampleYear} />);
    expect(screen.getByText(/Your 2026 at Everlasting Hills/)).toBeInTheDocument();
    expect(screen.getByText(/Kemi/)).toBeInTheDocument();
  });
});
