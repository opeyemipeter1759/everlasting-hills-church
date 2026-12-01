"use client";

import { useState } from "react";
import { MemberAvatar } from "@/components/ui/display/MemberAvatar";
import type { CheckIn } from "@/lib/api/care-check-ins";
import { agoText, ChannelTag, FollowUpFlag, KindLabel, MoodAvatar, MoodBadge, TopicTags } from "./bits";
import { moodOf } from "./labels";
import { hairline } from "./ui";

/** Where to open the person: a first-timer's profile, or the member's record. */
export function personHref(c: Pick<CheckIn, "subject">): string {
  return c.subject.kind === "VISITOR" ? `/dashboard/follow-up/person/${c.subject.id}` : `/dashboard/admin/members/${c.subject.id}`;
}

interface Props {
  item: CheckIn;
  /** Hide the person's name and face: the list is already about them. */
  hidePerson?: boolean;
}

/**
 * One check-in as a card: a coloured edge for how the person was, what was
 * said, the topics, and who logged it and when.
 */
export function CheckInItem({ item, hidePerson = false }: Props) {
  const [open, setOpen] = useState(false);
  const long = item.note.length > 220;
  const name = item.person?.name ?? "Someone no longer on record";

  return (
    <article
      className={`relative overflow-hidden rounded-xl border bg-white pl-5 pr-4 py-4 before:absolute before:inset-y-0 before:left-0 before:w-[3px] dark:bg-white/[0.02] ${hairline} ${moodOf(item.mood).edge}`}
    >
      <header className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        {!hidePerson && (
          <>
            <MoodAvatar name={name} photoUrl={item.person?.photoUrl} mood={item.mood} size="sm" />
            <span className="truncate text-sm font-semibold text-gray-950 dark:text-white">{name}</span>
            {item.person && <KindLabel person={item.person} />}
          </>
        )}
        <MoodBadge mood={item.mood} />
        {item.needsFollowUp && <FollowUpFlag />}
        <span className="ml-auto flex items-center gap-3">
          <ChannelTag channel={item.channel} />
          <time
            dateTime={item.contactedAt}
            title={new Date(item.contactedAt).toLocaleString("en-GB")}
            className="text-xs tabular-nums text-gray-400 dark:text-white/35"
          >
            {agoText(item.contactedAt)}
          </time>
        </span>
      </header>

      <p className={`mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-700 dark:text-white/75 ${!open && long ? "line-clamp-3" : ""}`}>{item.note}</p>
      {long && (
        <button type="button" onClick={() => setOpen((v) => !v)} className="mt-1 text-xs font-medium text-[#87102C] hover:underline dark:text-[#FFB3C1]">
          {open ? "Show less" : "Read more"}
        </button>
      )}

      {item.topics.length > 0 && (
        <div className="mt-3">
          <TopicTags topics={item.topics} />
        </div>
      )}

      <footer className={`mt-3.5 flex items-center gap-2 border-t pt-3 text-xs text-gray-500 dark:text-white/45 ${hairline}`}>
        <MemberAvatar name={item.author.name} photoUrl={item.author.photoUrl} size="xs" />
        <span>
          Logged by <span className="font-medium text-gray-800 dark:text-white/85">{item.author.name}</span>
        </span>
      </footer>
    </article>
  );
}
