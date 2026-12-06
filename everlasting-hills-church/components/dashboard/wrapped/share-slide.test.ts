import { describe, expect, it } from "vitest";
import { keepInShare } from "./share-slide";

describe("keepInShare", () => {
  it("leaves the story's controls out of a shared slide", () => {
    const button = document.createElement("button");
    button.dataset.noshare = "";
    expect(keepInShare(button)).toBe(false);
    expect(keepInShare(document.createElement("p"))).toBe(true);
    expect(keepInShare(document.createTextNode("hi") as unknown as HTMLElement)).toBe(true);
  });
});
