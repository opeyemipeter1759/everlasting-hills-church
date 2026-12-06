"use client";

import type { WrappedResponse } from "@/lib/api/wrapped";
import { motion, useReducedMotion } from "framer-motion";
import { CountUp } from "../motion/CountUp";
import { Pop, Rise } from "../motion/Rise";
import { BIG, SlideFrame } from "./SlideFrame";
import { lagosDay, MONTHS, plural } from "./copy";

const EMPTY = { attended: 0, held: 0, longestRun: 0, bestMonth: null, sunday: 0, midweek: 0, byMonth: [], firstService: null };

/** The Gathering slides: services attended (with a ring), the first service, the longest run. */
export function GatheringSlide({ kind, data }: { kind: "attended" | "first" | "run"; data: WrappedResponse }) {
  const still = useReducedMotion();
  const g = data.gathering ?? EMPTY;

  if (kind === "attended") {
    const share = g.held ? g.attended / g.held : 0;
    return (
      <SlideFrame label="In the house">
        <Pop className="relative flex h-60 w-60 items-center justify-center">
          <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="10" />
            <motion.circle cx="60" cy="60" r="52" fill="none" stroke="var(--accent)" strokeWidth="10" strokeLinecap="round"
              initial={{ pathLength: still ? share : 0 }} animate={{ pathLength: share }} transition={{ delay: 0.3, duration: 1.4, ease: "easeOut" }} />
          </svg>
          <CountUp value={g.attended} className={BIG} />
        </Pop>
        <Rise delay={0.4}><p className="font-display text-3xl font-black leading-tight">You came to {g.attended} of {plural(g.held, "services")}</p></Rise>
        <Rise delay={0.7} className="flex gap-2 text-sm font-semibold">
          <span className="rounded-full bg-white/15 px-3 py-1.5">{plural(g.sunday, "Sundays")}</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">{g.midweek} midweek</span>
        </Rise>
      </SlideFrame>
    );
  }

  if (kind === "first" && g.firstService) {
    const day = lagosDay(g.firstService);
    const [, date] = day.split(", ");
    const [num, month] = (date ?? "").split(" ");
    return (
      <SlideFrame label="Where it started">
        <Rise><p className="text-xl font-semibold opacity-85">It all started on</p></Rise>
        <Pop delay={0.2} className="w-48 overflow-hidden rounded-3xl bg-white text-[#111] shadow-2xl">
          <span className="block bg-[#C2185B] py-2 text-sm font-bold uppercase tracking-widest text-white">{month}</span>
          <span className="block py-3 font-display text-8xl font-black leading-none">{num}</span>
        </Pop>
        <Rise delay={0.5}><p className="font-display text-3xl font-black">{day}</p></Rise>
        <Rise delay={0.7}><p className="opacity-80">your first service of {data.year}</p></Rise>
      </SlideFrame>
    );
  }

  const dots = Math.min(g.longestRun, 12);
  return (
    <SlideFrame label="Your longest run">
      <CountUp value={g.longestRun} className={BIG} />
      <Rise delay={0.2}><p className="font-display text-3xl font-black">{plural(g.longestRun, "services")} in a row</p></Rise>
      <div className="flex max-w-[260px] flex-wrap justify-center gap-2" aria-hidden="true">
        {Array.from({ length: dots }, (_, i) => (
          <motion.span key={i} className="h-5 w-5 rounded-full bg-[var(--accent)] shadow-[0_0_16px_var(--accent)]"
            initial={still ? false : { scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.5 + i * 0.09, type: "spring" }} />
        ))}
        {g.longestRun > 12 && <span className="text-sm font-bold">+{g.longestRun - 12}</span>}
      </div>
      {g.bestMonth && <Rise delay={0.9}><p className="opacity-80">Your best month was {MONTHS[g.bestMonth.month - 1]}</p></Rise>}
    </SlideFrame>
  );
}
