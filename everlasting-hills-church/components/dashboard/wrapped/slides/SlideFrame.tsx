"use client";

import type { ReactNode } from "react";
import { Rise } from "../motion/Rise";

/**
 * The layout every slide shares: a small label at the top and the slide's
 * content filling the rest, centred. Colours and motion come from the story.
 */
export function SlideFrame({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`relative flex h-full w-full flex-col px-7 pb-20 pt-20 ${className}`}>
      <Rise className="text-center">
        <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.25em] backdrop-blur-sm">
          {label}
        </span>
      </Rise>
      <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">{children}</div>
    </div>
  );
}

/** The huge number style used across the slides. */
export const BIG = "font-display text-[88px] font-black leading-[0.9] tracking-tight sm:text-[104px]";
