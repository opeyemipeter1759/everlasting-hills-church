"use client";

import { useState } from "react";
import Link from "next/link";
import { Flag } from "lucide-react";
import { MemberAvatar } from "@/components/ui/display/MemberAvatar";
import type { CheckIn } from "@/lib/api/care-check-ins";
import { channelOf, moodOf, topicLabel, whenText } from "./labels";
import { KindBadge } from "./PersonPicker";

/** Where to open the person: a first-timer's profile, or the member's record. */
export function personHref(c: Pick<CheckIn, "subject">): string {
  return c.subject.kind === "VISITOR" ? `/dashboard/follow-up/person/${c.subject.id}` : `/dashboard/admin/members/${c.subject.id}`;
}

interface Props {
  item: CheckIn;
  /** Hide the person's name and face: the list is already about them. */
  hidePerson?: boolean;
  /** Link the person's name to their record (only for viewers who can open it). */
  linkPerson?: boolean;
}

/** One check-in: who it was about, how they were, what was said, and who logged it. */
export function CheckInItem({ item, hidePerson = false, linkPerson = false }: Props) {
  const [open, setOpen] = useState(false);
  const mood = moodOf(item.mood);
  const channel = channelOf(item.channel);
  const ChannelIcon = channel.icon;
  const long = item.note.length > 180;
  const name = item.person?.name ?? "Someone no longer on record";

  return (
    <article className="relative rounded-2xl border border-gray-100 bg-white p-4 transition hover:border-[#87102C]/20 hover:shadow-[0_4px_18px_rgba(135,16,44,0.06)] dark:border-white/[0.07] dark:bg-white/[0.03]">
      <div className="flex items-start gap-3">
        {!hidePerson && <MemberAvatar name={name} photoUrl={item.person?.photoUrl} size="md" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {!hidePerson &&
              (linkPerson ? (
                <Link href={personHref(item)} className="truncate text-sm font-bold text-gray-900 hover:text-[#87102C] hover:underline dark:text-white">
                  {name}
                </Link>
              ) : (
                <span className="truncate text-sm font-bold text-gray-900 dark:text-white">{name}</span>
              ))}
            {!hidePerson && item.person && <KindBadge kind={item.person.kind} label={item.person.label} />}
            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${mood.chip}`}>
              <span aria-hidden="true">{mood.emoji}</span> {mood.label}
            </span>
            {item.needsFollowUp && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#87102C] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                <Flag size={10} aria-hidden="true" /> Follow up
              </span>
            )}
          </div>
          {!hidePerson && item.person?.groups.length ? (
            <p className="mt-0.5 truncate text-[11px] text-gray-400 dark:text-white/35">{item.person.groups.join(" · ")}</p>
          ) : null}

          <p className={`mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-700 dark:text-white/75 ${!open && long ? "line-clamp-3" : ""}`}>{item.note}</p>
          {long && (
            <button type="button" onClick={() => setOpen((v) => !v)} className="mt-1 text-xs font-semibold text-[#87102C] hover:underline dark:text-[#FFB3C1]">
              {open ? "Show less" : "Read more"}
            </button>
          )}

          {item.topics.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1">
              {item.topics.map((t) => (
                <span key={t} className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium text-gray-600 dark:bg-white/[0.06] dark:text-white/60">
                  {topicLabel(t)}
                </span>
              ))}
            </div>
          )}

          <footer className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-dashed border-gray-100 pt-2.5 text-[11px] text-gray-500 dark:border-white/[0.07] dark:text-white/45">
            <span className="inline-flex items-center gap-1.5">
              <MemberAvatar name={item.author.name} photoUrl={item.author.photoUrl} size="xs" />
              Logged by <strong className="font-semibold text-gray-800 dark:text-white/85">{item.author.name}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <ChannelIcon size={11} aria-hidden="true" /> {channel.label}
            </span>
            <time dateTime={item.contactedAt} title={new Date(item.contactedAt).toLocaleString("en-GB")}>{whenText(item.contactedAt)}</time>
          </footer>
        </div>
      </div>
    </article>
  );
}
