import type { WrappedResponse } from "@/lib/api/wrapped";
import { SlideFrame } from "./SlideFrame";
import { plural } from "./copy";

/** The Word slides: sermon listening, the top preacher and series, reading. */
export function WordSlide({ kind, data }: { kind: "sermons" | "speaker" | "reading"; data: WrappedResponse }) {
  const w = data.word ?? { sermonsStarted: 0, sermonsFinished: 0, minutes: 0, topSpeaker: null, topSeries: null, planDays: 0, booksRead: 0 };
  if (kind === "sermons") {
    return (
      <SlideFrame label="Sermons" big={w.sermonsStarted}>
        <p className="text-xl font-semibold">{plural(w.sermonsStarted, "sermons")} played, {w.sermonsFinished} to the end</p>
        <p className="text-white/75">about {plural(w.minutes, "minutes")} of the Word</p>
      </SlideFrame>
    );
  }
  if (kind === "speaker") {
    return (
      <SlideFrame label="On repeat">
        {w.topSpeaker && (
          <>
            <p className="text-white/75">You listened most to</p>
            <p className="text-4xl font-black">{w.topSpeaker}</p>
          </>
        )}
        {w.topSeries && <p className="text-xl font-semibold">Your series: {w.topSeries}</p>}
      </SlideFrame>
    );
  }
  return (
    <SlideFrame label="In the Word" big={w.planDays}>
      <p className="text-xl font-semibold">reading plan {w.planDays === 1 ? "day" : "days"}</p>
      <p className="text-white/75">{plural(w.booksRead, "books")} finished</p>
    </SlideFrame>
  );
}
