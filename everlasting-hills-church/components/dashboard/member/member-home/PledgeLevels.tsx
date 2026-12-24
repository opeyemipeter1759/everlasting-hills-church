"use client";

import { motion, useReducedMotion } from "framer-motion";

/** Walls going up, the project's own picture. Still when motion is reduced. */
export function Levels() {
  const still = useReducedMotion();
  const bars = [0.45, 0.8, 0.6, 1, 0.7, 0.9, 0.5, 0.75, 0.95, 0.55, 0.85, 0.65];
  return (
    <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-4 flex h-28 items-end gap-1.5 opacity-40 sm:right-8 sm:h-40 sm:gap-2">
      {bars.map((height, index) => (
        <motion.span
          key={index}
          className="block w-2 origin-bottom rounded-t-full bg-[#f2b84b] sm:w-3"
          style={{ height: `${height * 100}%` }}
          initial={still ? undefined : { scaleY: 0 }}
          animate={still ? undefined : { scaleY: 1 }}
          transition={still ? undefined : { duration: 0.9, ease: "easeOut", delay: index * 0.08 }}
        />
      ))}
    </div>
  );
}
