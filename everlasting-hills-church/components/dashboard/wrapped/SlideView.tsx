import type { WrappedResponse } from "@/lib/api/wrapped";
import type { SlideKey } from "./wrapped-slides";
import { IntroSlide } from "./slides/IntroSlide";
import { GatheringSlide } from "./slides/GatheringSlides";
import { WordSlide } from "./slides/WordSlides";
import { AwardSlide } from "./slides/AwardSlide";
import { OutroSlide } from "./slides/OutroSlide";

/** The slide for a key. */
export function SlideView({ slide, data }: { slide: SlideKey; data: WrappedResponse }) {
  switch (slide) {
    case "intro": return <IntroSlide data={data} />;
    case "attended": case "run": case "month": return <GatheringSlide kind={slide} data={data} />;
    case "sermons": case "speaker": case "reading": return <WordSlide kind={slide} data={data} />;
    case "outro": return <OutroSlide data={data} />;
    default: {
      const award = data.awards.find((a) => `award-${a.key}` === slide);
      return award ? <AwardSlide award={award} /> : null;
    }
  }
}
