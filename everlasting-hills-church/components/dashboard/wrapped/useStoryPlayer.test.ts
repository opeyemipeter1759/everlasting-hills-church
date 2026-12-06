import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useStoryPlayer } from "./useStoryPlayer";

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock("framer-motion", () => ({ useReducedMotion: () => motion.reduced }));

afterEach(() => {
  vi.useRealTimers();
  motion.reduced = false;
});

describe("useStoryPlayer", () => {
  it("advances on its own and stops at the end", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useStoryPlayer(2));
    act(() => vi.advanceTimersByTime(6000));
    expect(result.current.index).toBe(1);
    act(() => result.current.next());
    expect(result.current.done).toBe(true);
    expect(result.current.index).toBe(1);
  });

  it("waits on the last slide, so the member can share before it closes", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useStoryPlayer(2));
    act(() => vi.advanceTimersByTime(6000));
    act(() => vi.advanceTimersByTime(60000));
    expect(result.current.index).toBe(1);
    expect(result.current.done).toBe(false);
  });

  it("still moves on by itself when the device has animations turned off", () => {
    vi.useFakeTimers();
    motion.reduced = true;
    const { result } = renderHook(() => useStoryPlayer(3));
    act(() => vi.advanceTimersByTime(6000));
    expect(result.current.index).toBe(1);
  });

  it("does not advance while paused", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useStoryPlayer(3));
    act(() => result.current.setPaused(true));
    act(() => vi.advanceTimersByTime(20000));
    expect(result.current.index).toBe(0);
  });

  it("restarts from the first slide", () => {
    const { result } = renderHook(() => useStoryPlayer(2, { autoMs: 0 }));
    act(() => result.current.next());
    act(() => result.current.next());
    act(() => result.current.restart());
    expect(result.current.index).toBe(0);
    expect(result.current.done).toBe(false);
  });

  it("goes back but not before the first slide", () => {
    const { result } = renderHook(() => useStoryPlayer(3, { autoMs: 0 }));
    act(() => result.current.next());
    act(() => result.current.prev());
    act(() => result.current.prev());
    expect(result.current.index).toBe(0);
  });
});
