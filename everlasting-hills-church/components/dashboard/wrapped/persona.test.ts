import { describe, expect, it } from "vitest";
import { persona } from "./persona";
import { sampleYear, zeroYear } from "./wrapped-fixtures";

const withG = (attended: number, held: number) => ({ ...zeroYear, gathering: { ...zeroYear.gathering!, attended, held } });

describe("persona", () => {
  it("is the Seed when there is nothing yet", () => {
    expect(persona(zeroYear).key).toBe("SEED");
  });
  it("is the Listener when sermons lead", () => {
    expect(persona(sampleYear)).toMatchObject({ key: "LISTENER", title: "The Listener" });
  });
  it("is the Pillar for someone in the house most weeks", () => {
    expect(persona(withG(40, 50)).key).toBe("PILLAR");
  });
  it("is the Scholar when reading leads", () => {
    expect(persona({ ...zeroYear, word: { ...zeroYear.word!, planDays: 120 } }).key).toBe("SCHOLAR");
  });
  it("is the Storyteller when writing leads", () => {
    expect(persona({ ...zeroYear, writing: { ...zeroYear.writing!, published: 4 } })).toMatchObject({ key: "WRITER", title: "The Storyteller" });
  });
  it("is the Spark for a little of everything", () => {
    expect(persona(withG(2, 50)).key).toBe("SPARK");
  });
});
