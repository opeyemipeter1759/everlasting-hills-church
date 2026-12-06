"use client";

import type { WrappedResponse } from "@/lib/api/wrapped";
import { CountUp } from "../motion/CountUp";
import { Rise } from "../motion/Rise";
import { SlideFrame } from "./SlideFrame";

/** The whole church together this year: totals only, no names. */
export function ChurchSlide({ data }: { data: WrappedResponse }) {
  const c = data.church ?? { people: 0, checkIns: 0, minutes: 0, planDays: 0, books: 0 };
  const tiles = [
    { value: c.checkIns, label: "times in the house" },
    { value: c.minutes, label: "minutes of sermons" },
    { value: c.planDays, label: "reading plan days" },
    { value: c.books, label: "books finished" },
  ];
  return (
    <SlideFrame label="Together">
      <Rise>
        <p className="font-display text-4xl font-black leading-tight">You weren&apos;t alone</p>
        <p className="mt-2 text-lg opacity-90">{c.people.toLocaleString()} of us gathered in {data.year}, and together we came</p>
      </Rise>
      <div className="grid w-full grid-cols-2 gap-3">
        {tiles.map((t, i) => (
          <Rise key={t.label} delay={0.3 + i * 0.15} className="rounded-3xl bg-white/12 p-4 backdrop-blur-sm">
            <CountUp value={t.value} ms={1800} className="block font-display text-4xl font-black" />
            <span className="mt-1 block text-sm font-semibold opacity-80">{t.label}</span>
          </Rise>
        ))}
      </div>
    </SlideFrame>
  );
}
