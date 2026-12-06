"use client";

import type { WrappedResponse } from "@/lib/api/wrapped";
import { BookOpen, Headphones } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { CountUp } from "../motion/CountUp";
import { Pop, Rise } from "../motion/Rise";
import { BIG, SlideFrame } from "./SlideFrame";
import { TopSermons } from "./TopSermons";
import { plural } from "./copy";

const EMPTY = { sermonsStarted: 0, sermonsFinished: 0, minutes: 0, topSpeaker: null, topSeries: null, planDays: 0, booksRead: 0, topSermons: [] };

/** Bars that bounce like a sound meter. */
function Equaliser() {
  const still = useReducedMotion();
  return (
    <div className="flex h-16 items-end gap-1.5" aria-hidden="true">
      {[0.5, 0.9, 0.6, 1, 0.7, 0.4, 0.8].map((h, i) => (
        <motion.span key={i} className="w-3 rounded-full bg-[var(--accent)]" style={{ height: `${h * 100}%` }}
          animate={still ? undefined : { scaleY: [1, 0.3, 1] }} transition={{ duration: 0.9 + i * 0.12, repeat: Infinity, ease: "easeInOut" }} />
      ))}
    </div>
  );
}

/** The Word slides: listening, top sermons, the top preacher and series, reading. */
export function WordSlide({ kind, data }: { kind: "sermons" | "topSermons" | "speaker" | "reading"; data: WrappedResponse }) {
  const w = data.word ?? EMPTY;
  if (kind === "sermons") {
    return (
      <SlideFrame label="Sermons">
        <Equaliser />
        <CountUp value={w.sermonsStarted} className={BIG} />
        <Rise delay={0.3}><p className="font-display text-3xl font-black">{plural(w.sermonsStarted, "sermons")} played</p></Rise>
        <Rise delay={0.5}><p className="text-lg opacity-85">about {plural(w.minutes, "minutes")} of the Word</p></Rise>
        <Rise delay={0.7}><p className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold">{w.sermonsFinished} heard to the very end</p></Rise>
      </SlideFrame>
    );
  }
  if (kind === "topSermons") {
    return (
      <SlideFrame label="Your top sermons">
        <Rise><p className="font-display text-4xl font-black leading-tight">On repeat this year</p></Rise>
        <TopSermons sermons={w.topSermons} />
      </SlideFrame>
    );
  }
  if (kind === "speaker") {
    return (
      <SlideFrame label="Your voice of the year">
        <Pop className="flex h-28 w-28 items-center justify-center rounded-full bg-white/15 shadow-[0_0_60px_rgba(255,255,255,0.25)]">
          <Headphones size={52} aria-hidden="true" />
        </Pop>
        {w.topSpeaker && (
          <Rise delay={0.3}>
            <p className="text-lg opacity-85">You listened most to</p>
            <p className="font-display text-5xl font-black leading-tight">{w.topSpeaker}</p>
          </Rise>
        )}
        {w.topSeries && <Rise delay={0.6}><p className="rounded-full bg-white/15 px-4 py-2 font-semibold">Your series: {w.topSeries}</p></Rise>}
      </SlideFrame>
    );
  }
  return (
    <SlideFrame label="In the Word">
      <Pop className="flex h-24 w-24 items-center justify-center rounded-3xl bg-white/15"><BookOpen size={46} aria-hidden="true" /></Pop>
      <CountUp value={w.planDays} className={BIG} />
      <Rise delay={0.3}><p className="font-display text-3xl font-black">reading plan {w.planDays === 1 ? "day" : "days"}</p></Rise>
      <Rise delay={0.5}><p className="text-lg opacity-85">{plural(w.booksRead, "books")} finished</p></Rise>
    </SlideFrame>
  );
}
