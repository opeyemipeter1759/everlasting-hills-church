import type { WrappedResponse } from "@/lib/api/wrapped";
import type { SlideKey } from "./wrapped-slides";
import { IntroSlide } from "./slides/IntroSlide";
import { GatheringSlide } from "./slides/GatheringSlides";
import { MonthsSlide } from "./slides/MonthsSlide";
import { WordSlide } from "./slides/WordSlides";
import { WritingSlide } from "./slides/WritingSlide";
import { PersonaSlide } from "./slides/PersonaSlide";
import { ChurchSlide } from "./slides/ChurchSlide";
import { AwardSlide } from "./slides/AwardSlide";
import { OutroSlide } from "./slides/OutroSlide";

/** The slide for a key. */
export function SlideView({ slide, data, onReplay }: { slide: SlideKey; data: WrappedResponse; onReplay: () => void }) {
  switch (slide) {
    case "intro": return <IntroSlide data={data} />;
    case "attended": case "first": case "run": return <GatheringSlide kind={slide} data={data} />;
    case "months": return <MonthsSlide data={data} />;
    case "sermons": case "topSermons": case "speaker": case "reading": return <WordSlide kind={slide} data={data} />;
    case "writing": return <WritingSlide data={data} />;
    case "persona": return <PersonaSlide data={data} />;
    case "church": return <ChurchSlide data={data} />;
    case "outro": return <OutroSlide data={data} onReplay={onReplay} />;
    default: {
      const award = data.awards.find((a) => `award-${a.key}` === slide);
      return award ? <AwardSlide award={award} /> : null;
    }
  }
}
