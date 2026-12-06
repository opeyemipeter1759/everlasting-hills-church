"use client";

import { useEffect, useMemo } from "react";
import { X } from "lucide-react";
import type { WrappedResponse } from "@/lib/api/wrapped";
import { buildSlides, type SlideKey } from "./wrapped-slides";
import { useStoryPlayer } from "./useStoryPlayer";

/** One slide's content. Replaced by the real slides. */
function SlideView({ slide }: { slide: SlideKey; data: WrappedResponse }) {
  return <p className="text-2xl font-bold">{slide}</p>;
}

/**
 * The Wrapped story, full screen: a progress bar per slide, tap the left third to go
 * back and anywhere else to go on (or the arrow keys), hold to pause, and a close button.
 */
export function WrappedStory({ data, onClose, autoMs }: { data: WrappedResponse; onClose: () => void; autoMs?: number }) {
  const slides = useMemo(() => buildSlides(data), [data]);
  const { index, next, prev, setPaused, done } = useStoryPlayer(slides.length, { autoMs });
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
  return (
    <div role="dialog" aria-modal="true" aria-label={`Your ${data.year} Wrapped`}
      className="fixed inset-0 z-50 flex flex-col bg-gradient-to-br from-[#4A0818] via-[#87102C] to-[#C2185B] text-white"
      onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
      <div className="flex gap-1 px-3 pt-3" aria-hidden="true">
        {slides.map((s, i) => (
          <span key={s} data-testid="story-progress" className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
            <span className={`block h-full bg-white transition-[width] ${i < index ? "w-full" : i === index ? "w-1/2" : "w-0"}`} />
          </span>
        ))}
      </div>
      <button type="button" onClick={onClose} aria-label="Close"
        className="absolute right-3 top-5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/20 hover:bg-black/30">
        <X size={18} aria-hidden="true" />
      </button>

      <div data-testid="story-slide" data-slide={slide} className="relative flex flex-1 items-center justify-center px-6">
        <SlideView slide={slide} data={data} />
      </div>

      {/* Tap zones over the slide: left third back, the rest forward. */}
      <button type="button" aria-label="Previous" onClick={prev} className="absolute bottom-0 left-0 top-16 w-1/3 cursor-w-resize opacity-0" />
      <button type="button" aria-label="Next" onClick={next} className="absolute bottom-0 right-0 top-16 w-2/3 cursor-e-resize opacity-0" />
    </div>
  );
}
