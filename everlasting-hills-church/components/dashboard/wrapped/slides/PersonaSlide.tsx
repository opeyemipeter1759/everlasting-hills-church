"use client";

import type { WrappedResponse } from "@/lib/api/wrapped";
import { BookOpen, Flame, Headphones, Landmark, PenLine, Sprout, type LucideIcon } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { persona, type PersonaKey } from "../persona";
import { Pop, Rise } from "../motion/Rise";
import { SlideFrame } from "./SlideFrame";

export const PERSONA_ICON: Record<PersonaKey, LucideIcon> = {
  PILLAR: Landmark, LISTENER: Headphones, SCHOLAR: BookOpen, WRITER: PenLine, SPARK: Flame, SEED: Sprout,
};

/** The member's church personality, revealed with a spinning halo. */
export function PersonaSlide({ data }: { data: WrappedResponse }) {
  const still = useReducedMotion();
  const p = persona(data);
  const Icon = PERSONA_ICON[p.key];
  return (
    <SlideFrame label="Your church personality">
      <Rise><p className="text-lg opacity-85">This year, you were</p></Rise>
      <Pop delay={0.3} className="relative flex h-44 w-44 items-center justify-center">
        <motion.span aria-hidden="true" className="absolute inset-0 rounded-full border-4 border-dashed border-white/50"
          animate={still ? undefined : { rotate: 360 }} transition={{ duration: 12, repeat: Infinity, ease: "linear" }} />
        <span className="flex h-36 w-36 items-center justify-center rounded-full bg-white text-[#C2185B] shadow-[0_0_80px_rgba(255,255,255,0.5)]">
          <Icon size={72} aria-hidden="true" />
        </span>
      </Pop>
      <Rise delay={0.7}><p className="font-display text-5xl font-black">{p.title}</p></Rise>
      <Rise delay={0.9}><p className="max-w-xs text-lg opacity-90">{p.line}</p></Rise>
    </SlideFrame>
  );
}
