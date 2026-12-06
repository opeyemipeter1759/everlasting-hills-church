"use client";

import type { WrappedResponse } from "@/lib/api/wrapped";
import { Heart, MessageCircle, PenLine } from "lucide-react";
import { CountUp } from "../motion/CountUp";
import { Pop, Rise } from "../motion/Rise";
import { BIG, SlideFrame } from "./SlideFrame";
import { plural } from "./copy";

/** The member's writing: articles published, likes, comments, their top article; or just the comments they left. */
export function WritingSlide({ data }: { data: WrappedResponse }) {
  const w = data.writing ?? { published: 0, likes: 0, reads: 0, commentsReceived: 0, mostComments: 0, commentsMade: 0, topArticle: null };
  const chips = [
    w.likes > 0 && { icon: Heart, text: plural(w.likes, "likes") },
    w.commentsReceived > 0 && { icon: MessageCircle, text: plural(w.commentsReceived, "comments") },
  ].filter(Boolean) as { icon: typeof Heart; text: string }[];
  return (
    <SlideFrame label="Your writing">
      <Pop className="flex h-24 w-24 items-center justify-center rounded-3xl bg-white/15 shadow-[0_0_60px_rgba(255,255,255,0.2)]">
        <PenLine size={46} aria-hidden="true" />
      </Pop>
      {w.published > 0 ? (
        <>
          <CountUp value={w.published} className={BIG} />
          <Rise delay={0.2}><p className="font-display text-3xl font-black">articles published</p></Rise>
          {chips.length > 0 && (
            <Rise delay={0.4} className="flex flex-wrap justify-center gap-2 text-sm font-semibold">
              {chips.map(({ icon: Icon, text }) => (
                <span key={text} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
                  <Icon size={14} aria-hidden="true" /> {text}
                </span>
              ))}
            </Rise>
          )}
          {w.topArticle && (
            <Rise delay={0.6} className="w-full rounded-3xl bg-white/12 p-4 text-left backdrop-blur-sm">
              <span className="text-xs font-bold uppercase tracking-widest opacity-75">Your top article</span>
              <span className="mt-1 block font-display text-2xl font-black leading-tight">{w.topArticle.title}</span>
              {w.topArticle.likes > 0 && <span className="mt-1 block text-sm opacity-80">{plural(w.topArticle.likes, "likes")}</span>}
            </Rise>
          )}
        </>
      ) : null}
      {w.commentsMade > 0 && (
        <Rise delay={0.8}>
          <p className={w.published > 0 ? "opacity-85" : "font-display text-3xl font-black leading-tight"}>
            You left {plural(w.commentsMade, "comments")} on other people&apos;s articles
          </p>
        </Rise>
      )}
    </SlideFrame>
  );
}
