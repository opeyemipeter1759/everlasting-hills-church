"use client";

import { useEffect, useMemo } from "react";
import { X } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import type { WrappedResponse } from "@/lib/api/wrapped";
import { buildSlides } from "./wrapped-slides";
import { useStoryPlayer } from "./useStoryPlayer";
import { SlideView } from "./SlideView";
import { ProgressBars } from "./ProgressBars";
import { Backdrop } from "./motion/Backdrop";
import { themeFor } from "./theme";

/**
 * The Wrapped story: full screen on a phone, a 9:16 card on bigger screens.
 * Each slide has its own moving colours; tap the left third to go back and
 * anywhere else to go on (or the arrow keys), hold to pause, close at the top.
 */
export function WrappedStory({ data, onClose, autoMs = 6000 }: { data: WrappedResponse; onClose: () => void; autoMs?: number }) {
  const still = useReducedMotion();
  const slides = useMemo(() => buildSlides(data), [data]);
  const { index, next, prev, restart, paused, setPaused, done } = useStoryPlayer(slides.length, { autoMs });
  const slide = slides[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, onClose]);

  useEffect(() => {
    if (done) onClose();
  }, [done, onClose]);

  if (!slide) return null;
  const theme = themeFor(slide);
  return (
    <div role="dialog" aria-modal="true" aria-label={`Your ${data.year} Wrapped`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0306]">
      <div className="relative h-[100dvh] w-full select-none overflow-hidden text-white sm:h-[min(94dvh,900px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[32px] sm:shadow-[0_30px_120px_rgba(194,24,91,0.35)]"
        onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
        <Backdrop key={theme.name} theme={theme} />

        <div className="absolute inset-x-0 top-0 z-30 space-y-3 px-3 pt-3">
          <ProgressBars count={slides.length} index={index} ms={autoMs} paused={paused} />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-[0.2em] opacity-85">EHC Wrapped {data.year}</span>
            <button type="button" onClick={onClose} aria-label="Close" onPointerDown={(e) => e.stopPropagation()}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-black/25 backdrop-blur hover:bg-black/40">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <motion.div key={slide} data-testid="story-slide" data-slide={slide}
          className="pointer-events-none absolute inset-0 z-20" style={{ color: "#fff", ["--accent" as string]: theme.accent }}
          initial={still ? false : { opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45, ease: "easeOut" }}>
          <SlideView slide={slide} data={data} onReplay={restart} />
        </motion.div>

        {/* Tap zones under the slide (which lets taps through, except its own buttons): left third back, the rest forward. */}
        <button type="button" aria-label="Previous" onClick={prev} className="absolute bottom-0 left-0 top-20 z-10 w-1/3 cursor-w-resize opacity-0" />
        <button type="button" aria-label="Next" onClick={next} className="absolute bottom-0 right-0 top-20 z-10 w-2/3 cursor-e-resize opacity-0" />
      </div>
    </div>
  );
}
