import { describe, expect, it } from "vitest";
import { buildSlides } from "./wrapped-slides";
import { zeroYear } from "./wrapped-fixtures";

describe("buildSlides", () => {
  it("builds slides in order, zeros included", () => {
    expect(buildSlides(zeroYear)).toEqual(["intro", "attended", "run", "month", "sermons", "reading",
      "award-FAITHFUL", "award-LISTENER", "award-IN_THE_WORD", "award-BOOKWORM", "outro"]);
  });

  it("adds the preacher slide only when there is a top preacher or series", () => {
    expect(buildSlides({ ...zeroYear, word: { ...zeroYear.word!, topSpeaker: "Pastor Tunde" } })).toContain("speaker");
    expect(buildSlides({ ...zeroYear, word: { ...zeroYear.word!, topSeries: "Faith" } })).toContain("speaker");
  });

  it("has nothing to play while closed", () => {
    expect(buildSlides({ open: false, year: null, member: null, gathering: null, word: null, awards: [] })).toEqual([]);
  });
});
