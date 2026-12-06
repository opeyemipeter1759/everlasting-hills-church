import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MonthsSlide } from "./MonthsSlide";
import { PersonaSlide } from "./PersonaSlide";
import { ChurchSlide } from "./ChurchSlide";
import { OutroSlide } from "./OutroSlide";
import { sampleYear } from "../wrapped-fixtures";

afterEach(cleanup);

describe("year slides", () => {
  it("charts every month and names the best one", () => {
    render(<MonthsSlide data={sampleYear} />);
    expect(screen.getAllByTestId("month-bar")).toHaveLength(12);
    expect(screen.getByText("September was your month")).toBeInTheDocument();
  });

  it("shows the church personality", () => {
    render(<PersonaSlide data={sampleYear} />);
    expect(screen.getByText("The Listener")).toBeInTheDocument();
  });

  it("shows the church together, with no names", () => {
    render(<ChurchSlide data={sampleYear} />);
    expect(screen.getByText("747", { selector: ".sr-only" })).toBeInTheDocument();
    expect(screen.getByText(/68 of us/)).toBeInTheDocument();
  });

  it("leaves zero figures off the summary", () => {
    render(<OutroSlide data={{ ...sampleYear, word: { ...sampleYear.word!, minutes: 0 } }} />);
    expect(screen.queryByText("sermon minutes")).not.toBeInTheDocument();
    expect(screen.getByText("services")).toBeInTheDocument();
  });

  it("sums the year up with share and watch again", () => {
    const onReplay = vi.fn();
    render(<OutroSlide data={sampleYear} onReplay={onReplay} />);
    expect(screen.getByText("The Listener")).toBeInTheDocument();
    expect(screen.getByText("Walking by Faith")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Share my Wrapped/ })).toBeInTheDocument();
    screen.getByRole("button", { name: /Watch again/ }).click();
    expect(onReplay).toHaveBeenCalled();
  });
});
