"use client";

import type { WrappedResponse } from "@/lib/api/wrapped";
import { motion, useReducedMotion } from "framer-motion";
import { Pop, Rise } from "../motion/Rise";
import { Face } from "./Face";
import { SlideFrame } from "./SlideFrame";

export function IntroSlide({ data }: { data: WrappedResponse }) {
  const still = useReducedMotion();
  const name = data.member?.firstName;
  return (
    <SlideFrame label="Wrapped">
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[13%] select-none text-center font-display text-[140px] font-black leading-none text-transparent [-webkit-text-stroke:2px_rgba(255,255,255,0.18)]">
        {data.year}
      </span>
      <Pop className="relative">
        {!still && (
          <motion.span aria-hidden="true" className="absolute inset-0 rounded-full border-2 border-white/60"
            animate={{ scale: [1, 1.5], opacity: [0.8, 0] }} transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }} />
        )}
        <Face name={name ?? "Everlasting Hills"} photoUrl={data.member?.photoUrl ?? null} size="h-40 w-40 text-[22px]" label={false} />
      </Pop>
      <Rise delay={0.3}>
        <h2 className="font-display text-[44px] font-black leading-[1.02]">Your {data.year} at Everlasting Hills</h2>
      </Rise>
      <Rise delay={0.6}>
        <p className="text-lg opacity-85">{name ? `${name}, let's look back at your year in the house and in the Word.` : "Let's look back at your year in the house and in the Word."}</p>
      </Rise>
    </SlideFrame>
  );
}
