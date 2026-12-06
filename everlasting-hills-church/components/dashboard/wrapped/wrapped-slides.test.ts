import { describe, expect, it } from "vitest";
import { buildSlides } from "./wrapped-slides";
import { sampleYear, zeroYear } from "./wrapped-fixtures";

const AWARDS = ["award-FAITHFUL", "award-LISTENER", "award-IN_THE_WORD", "award-BOOKWORM"];

describe("buildSlides", () => {
  it("builds the zero year in order, zeros included, empty charts and lists left out", () => {
    expect(buildSlides(zeroYear)).toEqual(["intro", "attended", "run", "sermons", "reading", "persona", "church", ...AWARDS, "outro"]);
  });

  it("adds the first service, months, top sermons and preacher slides when there is something to show", () => {
    expect(buildSlides(sampleYear)).toEqual(["intro", "attended", "first", "months", "run", "sermons", "topSermons", "speaker",
      "reading", "persona", "church", ...AWARDS, "outro"]);
  });

  it("adds the preacher slide for a series alone", () => {
    expect(buildSlides({ ...zeroYear, word: { ...zeroYear.word!, topSeries: "Faith" } })).toContain("speaker");
  });

  it("has nothing to play while closed", () => {
    expect(buildSlides({ open: false, year: null, member: null, gathering: null, word: null, church: null, awards: [] })).toEqual([]);
  });
});
