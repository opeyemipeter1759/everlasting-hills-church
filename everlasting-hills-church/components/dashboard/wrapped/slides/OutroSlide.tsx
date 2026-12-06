"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw, Share2 } from "lucide-react";
import type { WrappedResponse } from "@/lib/api/wrapped";
import { makeShareImage } from "../share-card";
import { shareImage, type ShareResult } from "../share-image";
import { persona } from "../persona";
import { Rise } from "../motion/Rise";
import { Face } from "./Face";
import { SlideFrame } from "./SlideFrame";

type Phase = "idle" | "working" | ShareResult | "error";

const NOTE: Record<Phase, string> = {
  idle: "", cancelled: "",
  working: "Making your image…",
  shared: "Shared. Thank you for a wonderful year!",
  downloaded: "Saved to your device. Post it to your status!",
  error: "We couldn't make the image. Please try again.",
};

/** Keeps taps on a button from also pausing or moving the story. */
const own = { onPointerDown: (e: React.PointerEvent) => e.stopPropagation(), onPointerUp: (e: React.PointerEvent) => e.stopPropagation() };

/** The last slide: the year on one card, Share (the image is made as the slide opens), and Watch again. */
export function OutroSlide({ data, onReplay }: { data: WrappedResponse; onReplay?: () => void }) {
  const [phase, setPhase] = useState<Phase>("idle");
  // Made ahead of the tap: phones only open the share sheet straight after one.
  const image = useRef<Promise<Blob> | null>(null);
  useEffect(() => {
    image.current = makeShareImage(data);
    image.current.catch(() => undefined);
  }, [data]);

  async function share() {
    setPhase("working");
    try {
      setPhase(await shareImage(await (image.current ?? makeShareImage(data)), data.year));
    } catch {
      image.current = null;
      setPhase("error");
    }
  }

  const g = data.gathering;
  const w = data.word;
  // Only what the member took part in.
  const stats = ([
    [g?.attended ?? 0, "services"], [g?.longestRun ?? 0, "in a row"],
    [w?.minutes ?? 0, "sermon minutes"], [w?.planDays ?? 0, "plan days"],
    [data.writing?.published ?? 0, "articles"],
  ] as [number, string][]).filter(([value]) => value > 0).slice(0, 4);
  const top = w?.topSermons[0];
  return (
    <SlideFrame label="That's a wrap" className="!pt-16">
      <Rise className="w-full rounded-[28px] bg-black/25 p-5 backdrop-blur-md">
        <div className="flex items-center gap-4 text-left">
          <Face name={data.member?.firstName ?? "Me"} photoUrl={data.member?.photoUrl ?? null} size="h-20 w-20 text-[14px]" label={false} />
          <div>
            <p className="text-sm font-semibold opacity-80">{data.member?.firstName ?? "Your"} · {data.year} Wrapped</p>
            <p className="font-display text-3xl font-black text-[#FFD166]">{persona(data).title}</p>
          </div>
        </div>
        {stats.length > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-2">
            {stats.map(([n, label]) => (
              <div key={label} className="rounded-2xl bg-white/10 p-3 text-left">
                <p className="font-display text-3xl font-black">{n.toLocaleString()}</p>
                <p className="text-xs font-semibold opacity-75">{label}</p>
              </div>
            ))}
          </div>
        ) : null}
        {top && <p className="mt-3 text-left text-sm"><span className="opacity-75">Top sermon </span><span className="font-bold">{top.title}</span></p>}
      </Rise>
      <Rise delay={0.4} className="flex w-full flex-col gap-2">
        <button type="button" onClick={share} disabled={phase === "working"} data-noshare="" {...own}
          className="pointer-events-auto inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 font-bold text-[#87102C] shadow-xl transition active:scale-95 disabled:opacity-70">
          <Share2 size={18} aria-hidden="true" /> Share my Wrapped
        </button>
        {onReplay && (
          <button type="button" onClick={onReplay} data-noshare="" {...own}
            className="pointer-events-auto inline-flex items-center justify-center gap-2 rounded-full border border-white/50 px-6 py-3 font-semibold transition active:scale-95">
            <RotateCcw size={16} aria-hidden="true" /> Watch again
          </button>
        )}
      </Rise>
      <p role="status" data-noshare="" className="min-h-[1.25rem] text-sm opacity-90">{NOTE[phase]}</p>
    </SlideFrame>
  );
}
