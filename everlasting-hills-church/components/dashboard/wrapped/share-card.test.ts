import { describe, expect, it } from "vitest";
import { drawShareCard } from "./share-card";
import { sampleYear } from "./wrapped-fixtures";

/** A canvas context that does nothing but remember the text drawn on it. */
function fakeCanvasContext() {
  const texts: string[] = [];
  const noop = () => undefined;
  const gradient = { addColorStop: noop };
  const ctx = new Proxy({ texts } as Record<string, unknown>, {
    get(target, key: string) {
      if (key in target) return target[key];
      if (key === "fillText") return (t: string) => texts.push(String(t));
      if (key === "createLinearGradient" || key === "createRadialGradient") return () => gradient;
      if (key === "measureText") return (t: string) => ({ width: String(t).length * 20 });
      return noop;
    },
    set(target, key: string, value) { target[key] = value; return true; },
  });
  return ctx as unknown as CanvasRenderingContext2D & { texts: string[] };
}

describe("drawShareCard", () => {
  it("draws the member's own numbers and nobody else's", () => {
    const ctx = fakeCanvasContext();
    drawShareCard(ctx, sampleYear, null);
    const text = ctx.texts.join(" ");
    expect(text).toContain("2026");
    expect(text).toContain("18");
    expect(text).toContain("about 116");
    expect(text).toContain("The Listener");
    expect(text).not.toContain("Ada Obi");
  });

  it("leaves zero figures off the image", () => {
    const ctx = fakeCanvasContext();
    drawShareCard(ctx, { ...sampleYear, word: { ...sampleYear.word!, minutes: 0 } }, null);
    expect(ctx.texts).not.toContain("sermon minutes");
  });

  it("draws initials when there is no photo", () => {
    const ctx = fakeCanvasContext();
    drawShareCard(ctx, { ...sampleYear, member: { firstName: "Kemi", photoUrl: null } }, null);
    expect(ctx.texts).toContain("K");
  });
});
