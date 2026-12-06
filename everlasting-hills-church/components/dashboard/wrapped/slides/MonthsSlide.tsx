"use client";

import type { WrappedResponse } from "@/lib/api/wrapped";
import { motion, useReducedMotion } from "framer-motion";
import { Rise } from "../motion/Rise";
import { SlideFrame } from "./SlideFrame";
import { MONTHS, plural } from "./copy";

/** Twelve bars, one per month, rising one after another; the best month glows. */
export function MonthsSlide({ data }: { data: WrappedResponse }) {
  const still = useReducedMotion();
  const months = data.gathering?.byMonth ?? [];
  const best = data.gathering?.bestMonth;
  const top = Math.max(1, ...months);
  return (
    <SlideFrame label="Month by month">
      {best && (
        <Rise>
          <p className="font-display text-4xl font-black leading-tight">{MONTHS[best.month - 1]} was your month</p>
          <p className="mt-1 opacity-85">{plural(best.count, "services")} in {MONTHS[best.month - 1]}</p>
        </Rise>
      )}
      <div className="flex h-52 w-full items-end justify-between gap-1.5" aria-hidden="true">
        {months.map((n, i) => {
          const isBest = best?.month === i + 1;
          return (
            <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className={`text-[11px] font-bold ${n ? "" : "opacity-0"}`}>{n}</span>
              <motion.span data-testid="month-bar"
                className={`w-full rounded-t-lg ${isBest ? "bg-[var(--accent)] shadow-[0_0_24px_var(--accent)]" : "bg-white/35"}`}
                initial={still ? false : { height: 0 }} animate={{ height: `${Math.max(4, (n / top) * 100)}%` }}
                transition={{ delay: 0.3 + i * 0.07, type: "spring", stiffness: 120, damping: 16 }} />
              <span className="text-[11px] font-semibold opacity-75">{MONTHS[i]![0]}</span>
            </div>
          );
        })}
      </div>
    </SlideFrame>
  );
}
