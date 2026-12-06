"use client";

import { useCallback, useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

/**
 * Which story slide is showing. Moves on by itself every `autoMs` (0 turns that
 * off) unless paused or the person prefers reduced motion, and never off the last
 * slide; `next` on the last slide marks the story done.
 */
export function useStoryPlayer(count: number, { autoMs = 6000 }: { autoMs?: number } = {}) {
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [paused, setPaused] = useState(false);
  const still = useReducedMotion() ?? false;

  const next = useCallback(() => {
    setIndex((i) => {
      if (i >= count - 1) {
        setDone(true);
        return i;
      }
      return i + 1;
    });
  }, [count]);
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    // The last slide waits for the member (it has the Share button).
    if (!autoMs || paused || still || done || index >= count - 1) return;
    const id = setTimeout(next, autoMs);
    return () => clearTimeout(id);
  }, [index, autoMs, paused, still, done, count, next]);

  return { index, next, prev, paused, setPaused, done };
}
