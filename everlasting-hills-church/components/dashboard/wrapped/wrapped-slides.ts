import type { AwardKey, WrappedResponse } from "@/lib/api/wrapped";

export type SlideKey =
  | "intro" | "attended" | "first" | "months" | "run"
  | "sermons" | "topSermons" | "speaker" | "reading" | "writing"
  | "persona" | "church" | `award-${AwardKey}` | "outro";

/**
 * The slides to play, in order. A slide about something the member did not
 * take part in (no services, no sermons, no reading, no articles) is left out;
 * the awards and the church slide are everyone's, so they always play.
 */
export function buildSlides(data: WrappedResponse): SlideKey[] {
  if (!data.open || !data.gathering || !data.word) return [];
  const g = data.gathering;
  const w = data.word;
  const wr = data.writing;
  const when = (ok: unknown, ...keys: SlideKey[]) => (ok ? keys : []);
  return [
    "intro",
    ...when(g.attended > 0, "attended", ...(g.firstService ? (["first"] as SlideKey[]) : []), "months", "run"),
    ...when(w.sermonsStarted > 0, "sermons", ...(w.topSermons.length ? (["topSermons"] as SlideKey[]) : []),
      ...(w.topSpeaker || w.topSeries ? (["speaker"] as SlideKey[]) : [])),
    ...when(w.planDays > 0 || w.booksRead > 0, "reading"),
    ...when(wr && (wr.published > 0 || wr.commentsMade > 0), "writing"),
    "persona", ...when(data.church, "church"),
    ...data.awards.map((a) => `award-${a.key}` as const),
    "outro",
  ];
}
