"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { Theme } from "../theme";

const SPOTS = [
  { left: "-20%", top: "-10%" },
  { left: "45%", top: "35%" },
  { left: "-10%", top: "65%" },
];

/** The moving background of a slide: a gradient, three drifting glows, a slow ring and film grain. */
export function Backdrop({ theme }: { theme: Theme }) {
  const still = useReducedMotion();
  return (
    <motion.div aria-hidden="true" className="absolute inset-0 overflow-hidden" style={{ background: theme.bg }}
      initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
      {theme.glows.map((c, i) => (
        <motion.span key={i} className="absolute h-[75%] w-[85%] rounded-full opacity-50 blur-3xl"
          style={{ background: c, ...SPOTS[i] }}
          animate={still ? undefined : { x: [0, 50, -30, 0], y: [0, -40, 30, 0], scale: [1, 1.2, 0.9, 1] }}
          transition={{ duration: 14 + i * 4, repeat: Infinity, ease: "easeInOut" }} />
      ))}
      <motion.span className="absolute -right-1/3 -top-1/4 h-[80%] w-[110%] rounded-full border-[28px] border-white/[0.07]"
        animate={still ? undefined : { rotate: 360 }} transition={{ duration: 60, repeat: Infinity, ease: "linear" }} />
      <span className="absolute -bottom-1/4 -left-1/4 h-[55%] w-[80%] rounded-full border-[2px] border-dashed border-white/15" />
      <span className="absolute inset-0 bg-grain opacity-90 mix-blend-overlay" />
    </motion.div>
  );
}
