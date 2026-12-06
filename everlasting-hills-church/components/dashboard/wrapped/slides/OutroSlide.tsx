"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import type { WrappedResponse } from "@/lib/api/wrapped";
import { shareWrapped } from "../share-card";
import { SlideFrame } from "./SlideFrame";

type Phase = "idle" | "working" | "shared" | "downloaded" | "error";

const NOTE: Record<Phase, string> = {
  idle: "",
  working: "Making your image…",
  shared: "Shared. Thank you for a wonderful year!",
  downloaded: "Saved to your device. Post it to your status!",
  error: "We couldn't make the image. Please try again.",
};

/** The last slide: a thank-you and a Share button for the member's own image. */
export function OutroSlide({ data }: { data: WrappedResponse }) {
  const [phase, setPhase] = useState<Phase>("idle");

  async function share() {
    setPhase("working");
    try {
      setPhase(await shareWrapped(data));
    } catch (e) {
      setPhase((e as DOMException)?.name === "AbortError" ? "idle" : "error");
    }
  }

  return (
    <SlideFrame label="That's a wrap">
      <h2 className="text-4xl font-black leading-tight">Thank you for {data.year}{data.member ? `, ${data.member.firstName}` : ""}</h2>
      <p className="text-lg text-white/80">See you in the house next year.</p>
      <button type="button" onClick={share} disabled={phase === "working"}
        onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}
        className="pointer-events-auto mt-2 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-bold text-[#87102C] shadow-lg disabled:opacity-70">
        <Share2 size={18} aria-hidden="true" /> Share my Wrapped
      </button>
      <p role="status" className="min-h-[1.5rem] text-sm text-white/80">{NOTE[phase]}</p>
    </SlideFrame>
  );
}
