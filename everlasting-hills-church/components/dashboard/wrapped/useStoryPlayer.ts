"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Which story slide is showing. Moves on by itself every `autoMs` (0 turns that
 * off) unless paused, and never off the last slide; `next` on the last slide
 * marks the story done. It moves on even with animations turned off on the
 * device: that setting is about motion, and the member can hold to pause.
 */
export function useStoryPlayer(count: number, { autoMs = 6000 }: { autoMs?: number } = {}) {
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [paused, setPaused] = useState(false);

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
  const restart = useCallback(() => {
    setDone(false);
    setIndex(0);
  }, []);

  useEffect(() => {
    // The last slide waits for the member (it has the Share button).
    if (!autoMs || paused || done || index >= count - 1) return;
    const id = setTimeout(next, autoMs);
    return () => clearTimeout(id);
  }, [index, autoMs, paused, done, count, next]);

  return { index, next, prev, restart, paused, setPaused, done };
}
