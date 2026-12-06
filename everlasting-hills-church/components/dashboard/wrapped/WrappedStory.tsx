"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Share2, X } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { toBlob } from "html-to-image";
import type { WrappedResponse } from "@/lib/api/wrapped";
import { shareImage } from "./share-image";
import { keepInShare } from "./share-slide";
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
  const shareTarget = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const [shareNote, setShareNote] = useState("");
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

  async function shareCurrentSlide() {
    if (!shareTarget.current) return;
    setSharing(true);
    setShareNote("");
    try {
      const image = await toBlob(shareTarget.current, { pixelRatio: 2, cacheBust: true, filter: keepInShare });
      if (!image) throw new Error("Could not create the slide image");
      const result = await shareImage(image, data.year);
      setShareNote(result === "shared" ? "Slide shared." : result === "downloaded" ? "Slide saved to your device." : "");
    } catch {
      setShareNote("We couldn't make the image. Please try again.");
    } finally {
      setSharing(false);
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={`Your ${data.year} Wrapped`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0306]">
      <div className="relative h-[100dvh] w-full select-none overflow-hidden text-white sm:h-[min(94dvh,900px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[32px] sm:shadow-[0_30px_120px_rgba(194,24,91,0.35)]"
        onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
        <div ref={shareTarget} className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          <Backdrop key={theme.name} theme={theme} />
          <motion.div key={slide} data-testid="story-slide" data-slide={slide}
            className="absolute inset-0" style={{ color: "#fff", ["--accent" as string]: theme.accent }}
            initial={still ? false : { opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45, ease: "easeOut" }}>
            <SlideView slide={slide} data={data} onReplay={restart} />
          </motion.div>
          <div className="absolute inset-x-0 bottom-4 z-30 flex items-center justify-center gap-2 text-white drop-shadow">
            <Image src="/logo.png" alt="Everlasting Hills Church" width={28} height={28} className="h-7 w-7 rounded-full bg-white/10 p-0.5" />
            <span className="text-xs font-bold tracking-wide">Everlasting Hills Church</span>
          </div>
        </div>

        <div className="absolute inset-x-0 top-0 z-40 space-y-3 px-3 pt-3">
          <ProgressBars count={slides.length} index={index} ms={autoMs} paused={paused} />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-[0.2em] opacity-85">EHC Wrapped {data.year}</span>
            <span className="flex items-center gap-2">
              <button type="button" onClick={shareCurrentSlide} aria-label="Share this slide" disabled={sharing}
                onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}
                className="flex h-9 items-center gap-2 rounded-full bg-black/25 px-3 text-xs font-bold backdrop-blur hover:bg-black/40 disabled:opacity-60">
                <Share2 size={15} aria-hidden="true" /> {sharing ? "Sharing…" : "Share"}
              </button>
              <button type="button" onClick={onClose} aria-label="Close" onPointerDown={(e) => e.stopPropagation()}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-black/25 backdrop-blur hover:bg-black/40">
                <X size={18} aria-hidden="true" />
              </button>
            </span>
          </div>
          <p aria-live="polite" className="text-right text-xs font-semibold">{shareNote}</p>
        </div>

        {/* Tap zones under the slide (which lets taps through, except its own buttons): left third back, the rest forward. */}
        <button type="button" aria-label="Previous" onClick={prev} className="absolute bottom-0 left-0 top-20 z-10 w-1/3 cursor-w-resize opacity-0" />
        <button type="button" aria-label="Next" onClick={next} className="absolute bottom-0 right-0 top-20 z-10 w-2/3 cursor-e-resize opacity-0" />
      </div>
    </div>
  );
}
