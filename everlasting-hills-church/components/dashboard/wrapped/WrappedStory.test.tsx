import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WrappedStory } from "./WrappedStory";
import { sampleYear } from "./wrapped-fixtures";

afterEach(cleanup);

describe("WrappedStory", () => {
  it("shows one progress bar per slide and moves with taps and arrow keys", () => {
    render(<WrappedStory data={sampleYear} onClose={vi.fn()} autoMs={0} />);
    expect(screen.getAllByTestId("story-progress")).toHaveLength(16);
    expect(screen.getByTestId("story-slide")).toHaveAttribute("data-slide", "intro");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByTestId("story-slide")).toHaveAttribute("data-slide", "attended");
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(screen.getByTestId("story-slide")).toHaveAttribute("data-slide", "intro");
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByTestId("story-slide")).toHaveAttribute("data-slide", "attended");
  });

  it("closes from the close button", () => {
    const onClose = vi.fn();
    render(<WrappedStory data={sampleYear} onClose={onClose} autoMs={0} />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });
});
