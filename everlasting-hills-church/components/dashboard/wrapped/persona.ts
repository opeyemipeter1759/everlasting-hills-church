import type { WrappedResponse } from "@/lib/api/wrapped";

export type PersonaKey = "PILLAR" | "LISTENER" | "SCHOLAR" | "SPARK" | "SEED";

export interface Persona {
  key: PersonaKey;
  title: string;
  line: string;
}

const PERSONAS: Record<PersonaKey, Omit<Persona, "key">> = {
  PILLAR: { title: "The Pillar", line: "Week after week, you were in the house. People could count on you." },
  LISTENER: { title: "The Listener", line: "Sermons were your soundtrack. The Word was always playing." },
  SCHOLAR: { title: "The Scholar", line: "Day after day, you kept the Word close and read it through." },
  SPARK: { title: "The Spark", line: "A little here, a little there. The fire is lit, keep it burning." },
  SEED: { title: "The Seed", line: "Every great tree starts small. Next year is yours to grow." },
};

/**
 * The member's church personality, from whichever part of their year was
 * strongest: being in the house, listening, or reading.
 */
export function persona(data: WrappedResponse): Persona {
  const g = data.gathering;
  const w = data.word;
  const attended = g?.attended ?? 0;
  const minutes = w?.minutes ?? 0;
  const planDays = w?.planDays ?? 0;
  const books = w?.booksRead ?? 0;
  if (!attended && !minutes && !planDays && !books) return { key: "SEED", ...PERSONAS.SEED };

  const scores: [PersonaKey, number][] = [
    ["PILLAR", g?.held ? attended / g.held : 0],
    ["LISTENER", Math.min(minutes / 180, 1)],
    ["SCHOLAR", Math.min((planDays + books * 20) / 90, 1)],
  ];
  const [key, score] = scores.reduce((best, s) => (s[1] > best[1] ? s : best));
  const pick: PersonaKey = score < 0.25 ? "SPARK" : key;
  return { key: pick, ...PERSONAS[pick] };
}
