import type { WrappedResponse } from "@/lib/api/wrapped";
import { SlideFrame } from "./SlideFrame";
import { MONTHS, plural } from "./copy";

/** The Gathering slides: services attended, the longest run, the best month. */
export function GatheringSlide({ kind, data }: { kind: "attended" | "run" | "month"; data: WrappedResponse }) {
  const g = data.gathering ?? { attended: 0, held: 0, longestRun: 0, bestMonth: null, sunday: 0, midweek: 0 };
  if (kind === "attended") {
    return (
      <SlideFrame label="In the house" big={g.attended}>
        <p className="text-xl font-semibold">You came to {g.attended} of {plural(g.held, "services")}</p>
        <p className="text-white/75">{plural(g.sunday, "Sundays")} · {g.midweek} midweek</p>
      </SlideFrame>
    );
  }
  if (kind === "run") {
    return (
      <SlideFrame label="Your longest run" big={g.longestRun}>
        <p className="text-xl font-semibold">{plural(g.longestRun, "services")} in a row</p>
      </SlideFrame>
    );
  }
  const best = g.bestMonth;
  return (
    <SlideFrame label="Your best month" big={best ? best.count : 0}>
      <p className="text-xl font-semibold">
        {best ? `${MONTHS[best.month - 1]}: ${plural(best.count, "services")}` : "No best month yet"}
      </p>
    </SlideFrame>
  );
}
