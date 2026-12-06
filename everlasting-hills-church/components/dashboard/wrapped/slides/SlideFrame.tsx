"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

/**
 * The shared layout of a Wrapped slide: a small label, an optional big number,
 * and the line under it. Fades and rises in unless reduced motion is on.
 */
export function SlideFrame({ label, big, children }: { label: string; big?: ReactNode; children?: ReactNode }) {
  const still = useReducedMotion();
  return (
    <motion.div
      initial={still ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="flex w-full max-w-sm flex-col items-center gap-4 text-center"
    >
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-white/70">{label}</p>
      {big !== undefined && <p className="font-display text-7xl font-black leading-none sm:text-8xl">{big}</p>}
      {children}
    </motion.div>
  );
}
