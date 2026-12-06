import { describe, expect, it } from "vitest";
import { buildSlides } from "./wrapped-slides";
import { sampleYear, zeroYear } from "./wrapped-fixtures";

const AWARDS = ["award-FAITHFUL", "award-LISTENER", "award-IN_THE_WORD", "award-BOOKWORM", "award-TOP_WRITER", "award-MOST_COMMENTED", "award-BEST_ARTICLE"];

describe("buildSlides", () => {
  it("leaves out what the member did not take part in", () => {
    expect(buildSlides(zeroYear)).toEqual(["intro", "persona", "church", ...AWARDS, "outro"]);
  });

  it("shows the writing slide for someone who only commented", () => {
    expect(buildSlides({ ...zeroYear, writing: { ...zeroYear.writing!, commentsMade: 2 } })).toContain("writing");
  });

  it("adds the first service, months, top sermons and preacher slides when there is something to show", () => {
    expect(buildSlides(sampleYear)).toEqual(["intro", "attended", "first", "months", "run", "sermons", "topSermons", "speaker",
      "reading", "writing", "persona", "church", ...AWARDS, "outro"]);
  });

  it("adds the preacher slide for a series alone", () => {
    expect(buildSlides({ ...sampleYear, word: { ...sampleYear.word!, topSpeaker: null } })).toContain("speaker");
  });

  it("has nothing to play while closed", () => {
    expect(buildSlides({ open: false, year: null, member: null, gathering: null, word: null, writing: null, church: null, awards: [] })).toEqual([]);
  });
});
