import type { AwardKey, WrappedResponse } from "@/lib/api/wrapped";

export type SlideKey =
  | "intro" | "attended" | "first" | "months" | "run"
  | "sermons" | "topSermons" | "speaker" | "reading"
  | "persona" | "church" | `award-${AwardKey}` | "outro";

/**
 * The slides to play, in order. Zeros still get their slides; a chart or list
 * with nothing in it (no first service, no months, no sermons) is left out.
 */
export function buildSlides(data: WrappedResponse): SlideKey[] {
  if (!data.open || !data.gathering || !data.word) return [];
  const g = data.gathering;
  const w = data.word;
  const when = (ok: unknown, ...keys: SlideKey[]) => (ok ? keys : []);
  return [
    "intro",
    "attended", ...when(g.firstService, "first"), ...when(g.attended > 0, "months"), "run",
    "sermons", ...when(w.topSermons.length, "topSermons"), ...when(w.topSpeaker || w.topSeries, "speaker"), "reading",
    "persona", ...when(data.church, "church"),
    ...data.awards.map((a) => `award-${a.key}` as const),
    "outro",
  ];
}
