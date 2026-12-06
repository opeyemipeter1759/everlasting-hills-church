"use client";

import type { WrappedWord } from "@/lib/api/wrapped";
import { Play } from "lucide-react";
import { Rise } from "../motion/Rise";

/** The member's top sermons, numbered like a chart, with their thumbnails. */
export function TopSermons({ sermons }: { sermons: WrappedWord["topSermons"] }) {
  return (
    <ol className="w-full space-y-3 text-left">
      {sermons.map((s, i) => (
        <li key={`${s.title}-${i}`}>
          <Rise delay={0.25 + i * 0.2} className="flex items-center gap-4 rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
            <span className="w-7 shrink-0 text-center font-display text-3xl font-black">{i + 1}</span>
            {s.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.thumbnailUrl} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover shadow-lg" />
            ) : (
              <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F72585] to-[#7209B7] shadow-lg">
                <Play size={24} fill="currentColor" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-lg font-bold">{s.title}</span>
              <span className="block truncate text-sm opacity-75">{s.speaker} · {s.minutes} min</span>
            </span>
          </Rise>
        </li>
      ))}
    </ol>
  );
}
