import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GatheringSlide } from "./GatheringSlides";
import { WordSlide } from "./WordSlides";
import { IntroSlide } from "./IntroSlide";
import { sampleYear, zeroYear } from "../wrapped-fixtures";

afterEach(cleanup);

describe("Gathering and Word slides", () => {
  it("shows zeros as zeros, with no missed count", () => {
    render(<GatheringSlide kind="attended" data={zeroYear} />);
    expect(screen.getByText(/You came to 0 of 12 services/)).toBeInTheDocument();
    expect(screen.queryByText(/missed/i)).not.toBeInTheDocument();
  });

  it("shows the run and the best month", () => {
    const { unmount } = render(<GatheringSlide kind="run" data={sampleYear} />);
    expect(screen.getByText(/6 services in a row/)).toBeInTheDocument();
    unmount();
    render(<GatheringSlide kind="month" data={sampleYear} />);
    expect(screen.getByText(/September/)).toBeInTheDocument();
  });

  it("shows a best month of none yet at zero", () => {
    render(<GatheringSlide kind="month" data={zeroYear} />);
    expect(screen.getByText("0")).toBeInTheDocument();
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
    expect(screen.getByText("25")).toBeInTheDocument();
    expect(screen.getByText(/1 book finished/)).toBeInTheDocument();
  });

  it("greets the member for the year", () => {
    render(<IntroSlide data={sampleYear} />);
    expect(screen.getByText(/Your 2026 at Everlasting Hills/)).toBeInTheDocument();
    expect(screen.getByText(/Kemi/)).toBeInTheDocument();
  });
});
