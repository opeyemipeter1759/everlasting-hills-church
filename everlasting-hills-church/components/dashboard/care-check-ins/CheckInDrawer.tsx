"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowUpRight, Calendar, Phone, Quote } from "lucide-react";
import Drawer from "@/components/ui/overlay/Drawer";
import { MemberAvatar } from "@/components/ui/display/MemberAvatar";
import type { CheckIn } from "@/lib/api/care-check-ins";
import { ChannelTag, FollowUpFlag, KindLabel, MoodAvatar, MoodBadge, TopicTags } from "./bits";
import { personHref } from "./CheckInItem";
import { body, eyebrow, hairline, meta, titleSm } from "./ui";

const fullDate = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

interface Props {
  item: CheckIn | null;
  onClose: () => void;
  /** Offer a link to the person's record (viewers who can open it). */
  linkPerson?: boolean;
}

/** One check-in in full: the person, how they were, what was said and who logged it. */
export function CheckInDrawer({ item, onClose, linkPerson = false }: Props) {
  // Keep the last check-in on screen while the drawer slides away.
  const last = useRef(item);
  if (item) last.current = item;
  return (
    <Drawer open={!!item} onClose={onClose} maxWidth="lg">
      {last.current && <Details item={last.current} linkPerson={linkPerson} />}
    </Drawer>
  );
}

function Details({ item, linkPerson }: { item: CheckIn; linkPerson: boolean }) {
  const name = item.person?.name ?? "Someone no longer on record";
  return (
    <div className="flex min-h-full flex-col bg-white dark:bg-[#161618]">
      <header className={`flex items-start gap-4 border-b pb-5 pl-6 pr-14 pt-6 ${hairline}`}>
        <MoodAvatar name={name} photoUrl={item.person?.photoUrl} mood={item.mood} size="lg" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold tracking-[-0.01em] text-gray-950 dark:text-white">{name}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {item.person && <KindLabel person={item.person} />}
            {item.person?.groups.map((g) => (
              <span key={g} className={meta}>· {g}</span>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {item.person?.phone && (
              <a href={`tel:${item.person.phone}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/[0.08] px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:text-white/75 dark:hover:bg-white/[0.05]">
                <Phone size={12} aria-hidden="true" /> {item.person.phone}
              </a>
            )}
            {linkPerson && (
              <Link href={personHref(item)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-black/[0.08] px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:text-white/75 dark:hover:bg-white/[0.05]">
                Open record <ArrowUpRight size={12} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
        <dl className={`grid grid-cols-2 overflow-hidden rounded-xl border ${hairline}`}>
          <Cell label="Wellbeing"><MoodBadge mood={item.mood} size="md" /></Cell>
          <Cell label="Reached by"><ChannelTag channel={item.channel} /></Cell>
          <Cell label="Spoke on" wide>
            <span className="inline-flex items-center gap-1.5 text-sm text-gray-800 dark:text-white/85">
              <Calendar size={13} className="text-gray-400" aria-hidden="true" /> {fullDate(item.contactedAt)}
            </span>
          </Cell>
          {item.needsFollowUp && <Cell label="Status" wide><FollowUpFlag /></Cell>}
        </dl>

        {item.topics.length > 0 && (
          <section>
            <p className={`${eyebrow} mb-2`}>Talked about</p>
            <TopicTags topics={item.topics} />
          </section>
        )}

        <section>
          <p className={`${eyebrow} mb-2`}>Feedback</p>
          <div className="relative rounded-xl bg-gray-50 px-5 py-4 dark:bg-white/[0.04]">
            <Quote size={16} className="absolute -top-2 left-4 rounded bg-white p-0.5 text-[#87102C]/60 dark:bg-[#141416]" aria-hidden="true" />
            <p className={`${body} whitespace-pre-line text-gray-800 dark:text-white/85`}>{item.note}</p>
          </div>
        </section>
      </div>

      <footer className={`flex items-center gap-3 border-t px-6 py-4 ${hairline}`}>
        <MemberAvatar name={item.author.name} photoUrl={item.author.photoUrl} size="md" />
        <div className="min-w-0">
          <p className={meta}>Logged by</p>
          <p className={`${titleSm} truncate`}>{item.author.name}</p>
        </div>
        <p className={`${meta} ml-auto text-right`}>{fullDate(item.createdAt)}</p>
      </footer>
    </div>
  );
}

function Cell({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={`border-b border-r px-4 py-3 last:border-b-0 ${hairline} ${wide ? "col-span-2 border-r-0" : "even:border-r-0"}`}>
      <dt className={`${eyebrow} mb-1.5`}>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
