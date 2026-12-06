"use client";

import type { WrappedAward } from "@/lib/api/wrapped";
import { Crown, Trophy } from "lucide-react";
import { Confetti } from "../motion/Confetti";
import { Pop, Rise } from "../motion/Rise";
import { Face } from "./Face";
import { SlideFrame } from "./SlideFrame";
import { plural } from "./copy";

type Winner = WrappedAward["winners"][number];

/** One winner: photo (big for a single winner), crown for the first, name under it. */
function Podium({ winner, size, crown, delay }: { winner: Winner; size: string; crown: boolean; delay: number }) {
  return (
    <Pop delay={delay} className="flex min-w-0 flex-col items-center gap-2">
      <span className="relative">
        {crown && <Crown aria-hidden="true" size={44} className="absolute -top-9 left-1/2 -translate-x-1/2 rotate-[-8deg] fill-[#FFD60A] text-[#FFD60A] drop-shadow-lg" />}
        <Face name={winner.name} photoUrl={winner.photoUrl} size={size} />
      </span>
      <span className="max-w-[9rem] text-center text-base font-bold leading-tight">{winner.name}</span>
    </Pop>
  );
}

/** One award: the church's winner(s) with their photos on a podium, and where the member placed. */
export function AwardSlide({ award }: { award: WrappedAward }) {
  const { winners, othersCount, mine, unit } = award;
  // Nothing about the member when they did not take part.
  const you = mine.value > 0 ? `You: ${plural(mine.value, unit)}${mine.topPercent !== null ? ` · Top ${mine.topPercent}%` : ""}` : null;
  const detail = winners[0]?.detail;
  // The first winner stands in the middle, raised.
  const order = winners.length === 3 ? [winners[1]!, winners[0]!, winners[2]!] : winners;
  return (
    <SlideFrame label="Church award">
      {winners.length > 0 && <Confetti />}
      <Rise>
        <p className="font-display text-[40px] font-black leading-[1.05] text-[#FFD60A]">{award.title}</p>
      </Rise>
      {winners.length === 0 ? (
        <Pop delay={0.3} className="flex flex-col items-center gap-3">
          <span className="flex h-36 w-36 items-center justify-center rounded-full bg-white/10"><Trophy size={64} aria-hidden="true" /></span>
          <p className="font-display text-3xl font-black">No winner yet</p>
        </Pop>
      ) : (
        <>
          <div className={`mt-8 flex w-full items-end justify-center ${winners.length > 1 ? "gap-3" : ""}`}>
            {order.map((w) => {
              const first = w === winners[0];
              const size = winners.length === 1 ? "h-48 w-48 text-[30px]" : first ? "h-32 w-32 text-[22px]" : "h-24 w-24 text-[18px]";
              return <Podium key={`${w.name}-${winners.indexOf(w)}`} winner={w} size={size} crown={first} delay={first ? 0.35 : 0.6} />;
            })}
          </div>
          {detail && <Rise delay={0.7}><p className="max-w-xs font-display text-2xl font-black italic leading-tight">“{detail}”</p></Rise>}
          <Rise delay={0.8}>
            <p className="text-lg font-semibold">
              {plural(winners[0]!.value, unit)}
              {othersCount > 0 && <span className="opacity-80"> · and {othersCount} others</span>}
            </p>
          </Rise>
        </>
      )}
      {you && (
        <Rise delay={1}>
          <p className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#240046] shadow-lg">{you}</p>
        </Rise>
      )}
    </SlideFrame>
  );
}
