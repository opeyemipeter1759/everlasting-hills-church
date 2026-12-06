import type { AwardKey, WrappedResponse } from "@/lib/api/wrapped";

export type SlideKey = "intro" | "attended" | "run" | "month" | "sermons" | "speaker" | "reading" | `award-${AwardKey}` | "outro";

/** The slides to play, in order. Zeros still get their slides; the preacher slide needs a preacher or series. */
export function buildSlides(data: WrappedResponse): SlideKey[] {
  if (!data.open || !data.gathering || !data.word) return [];
  const speaker: SlideKey[] = data.word.topSpeaker || data.word.topSeries ? ["speaker"] : [];
  return [
    "intro",
    "attended", "run", "month",
    "sermons", ...speaker, "reading",
    ...data.awards.map((a) => `award-${a.key}` as const),
    "outro",
  ];
}
