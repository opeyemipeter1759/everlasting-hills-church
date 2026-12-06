import type { SlideKey } from "./wrapped-slides";

/** A slide's colours: the background, three drifting glows, and an accent for numbers. */
export interface Theme {
  name: string;
  bg: string;
  glows: [string, string, string];
  accent: string;
}

const THEMES = {
  maroon: { name: "maroon", bg: "linear-gradient(160deg,#2A0410 0%,#87102C 55%,#C2185B 100%)", glows: ["#FF4D6D", "#FFB703", "#7B2CBF"], accent: "#FFD166" },
  sunset: { name: "sunset", bg: "linear-gradient(165deg,#3A0CA3 0%,#F72585 55%,#FF7B00 100%)", glows: ["#FFD166", "#7209B7", "#FF9F1C"], accent: "#FFE66D" },
  ocean: { name: "ocean", bg: "linear-gradient(160deg,#03045E 0%,#0077B6 60%,#00B4D8 100%)", glows: ["#90E0EF", "#F72585", "#48CAE4"], accent: "#CAF0F8" },
  violet: { name: "violet", bg: "linear-gradient(160deg,#10002B 0%,#5A189A 55%,#9D4EDD 100%)", glows: ["#F72585", "#4CC9F0", "#C77DFF"], accent: "#4CC9F0" },
  midnight: { name: "midnight", bg: "linear-gradient(170deg,#0D0221 0%,#261447 50%,#541388 100%)", glows: ["#FF5E78", "#2DE2E6", "#F6019D"], accent: "#2DE2E6" },
  forest: { name: "forest", bg: "linear-gradient(160deg,#081C15 0%,#1B4332 45%,#2D6A4F 100%)", glows: ["#D9ED92", "#FFD166", "#52B788"], accent: "#D9ED92" },
  ember: { name: "ember", bg: "linear-gradient(160deg,#370617 0%,#9D0208 45%,#E85D04 100%)", glows: ["#FFBA08", "#F48C06", "#DC2F02"], accent: "#FFE066" },
  stage: { name: "stage", bg: "radial-gradient(circle at 50% 30%,#5A189A 0%,#240046 45%,#10002B 100%)", glows: ["#FFC300", "#F72585", "#4CC9F0"], accent: "#FFD60A" },
} satisfies Record<string, Theme>;

const BY_SLIDE: Partial<Record<SlideKey, Theme>> = {
  intro: THEMES.maroon, attended: THEMES.sunset, first: THEMES.ocean, months: THEMES.violet, run: THEMES.ember,
  sermons: THEMES.ocean, topSermons: THEMES.midnight, speaker: THEMES.violet, reading: THEMES.forest, writing: THEMES.sunset,
  persona: THEMES.sunset, church: THEMES.ember, outro: THEMES.maroon,
};

/** Awards share the stage; every other slide has its own colours. */
export function themeFor(slide: SlideKey): Theme {
  return slide.startsWith("award-") ? THEMES.stage : BY_SLIDE[slide] ?? THEMES.maroon;
}
