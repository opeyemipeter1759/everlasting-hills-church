"use client";

import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";

const COLOURS = ["#FFD60A", "#FF4D6D", "#4CC9F0", "#FFFFFF", "#C77DFF", "#06D6A0"];

/** A burst of confetti from the middle of the slide, for the winners. */
export function Confetti({ count = 36, delay = 0.4 }: { count?: number; delay?: number }) {
  const still = useReducedMotion();
  const bits = useMemo(() => Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.3;
    const reach = 140 + ((i * 53) % 160);
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach - 60, rotate: (i * 97) % 360, colour: COLOURS[i % COLOURS.length], round: i % 4 === 0 };
  }), [count]);
  if (still) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[38%]">
      {bits.map((b, i) => (
        <motion.span key={i} className={`absolute block h-2.5 w-1.5 ${b.round ? "rounded-full" : "rounded-[1px]"}`}
          style={{ background: b.colour }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: b.x, y: [0, b.y, b.y + 260], opacity: [1, 1, 0], rotate: b.rotate + 540 }}
          transition={{ delay, duration: 2.4, ease: "easeOut", times: [0, 0.35, 1] }} />
      ))}
    </div>
  );
}
