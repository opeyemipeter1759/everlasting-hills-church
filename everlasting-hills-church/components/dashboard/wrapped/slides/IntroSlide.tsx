import type { WrappedResponse } from "@/lib/api/wrapped";
import { SlideFrame } from "./SlideFrame";

export function IntroSlide({ data }: { data: WrappedResponse }) {
  const name = data.member?.firstName;
  return (
    <SlideFrame label="Wrapped">
      <h2 className="text-4xl font-black leading-tight">Your {data.year} at Everlasting Hills</h2>
      <p className="text-lg text-white/80">{name ? `${name}, here is your year in the house and in the Word.` : "Here is your year in the house and in the Word."}</p>
    </SlideFrame>
  );
}
