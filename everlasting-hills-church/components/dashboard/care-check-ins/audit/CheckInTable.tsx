"use client";

import { MemberAvatar } from "@/components/ui/display/MemberAvatar";
import type { CheckIn } from "@/lib/api/care-check-ins";
import { ChannelTag, FollowUpFlag, KindLabel, MoodAvatar, MoodBadge } from "../bits";
import { CheckInRow } from "../CheckInRow";
import { hairline } from "../ui";

const TH = "px-4 py-2.5 text-left text-[10.5px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-white/40";
const TD = "px-4 py-3 align-middle";

const dateParts = (iso: string) => {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
    time: d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
  };
};

/** The check-in feed as a table (desktop) or a list (phone). A row opens the full check-in. */
export function CheckInTable({ items, onOpen }: { items: CheckIn[]; onOpen: (c: CheckIn) => void }) {
  return (
    <>
      <div className="p-1.5 md:hidden">
        {items.map((item) => <CheckInRow key={item.id} item={item} onOpen={onOpen} showAuthor />)}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <thead className={`border-b bg-gray-50/70 dark:bg-white/[0.02] ${hairline}`}>
            <tr>
              <th className={TH}>Person</th>
              <th className={TH}>Wellbeing</th>
              <th className={`${TH} w-[34%]`}>Feedback</th>
              <th className={TH}>Channel</th>
              <th className={TH}>Logged by</th>
              <th className={`${TH} text-right`}>Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
            {items.map((item) => {
              const name = item.person?.name ?? "Someone no longer on record";
              const { day, time } = dateParts(item.contactedAt);
              return (
                <tr
                  key={item.id}
                  tabIndex={0}
                  onClick={() => onOpen(item)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen(item))}
                  className="cursor-pointer transition hover:bg-gray-50/80 focus-visible:bg-gray-50 focus-visible:outline-none dark:hover:bg-white/[0.03] dark:focus-visible:bg-white/[0.04]"
                >
                  <td className={TD}>
                    <div className="flex items-center gap-3">
                      <MoodAvatar name={name} photoUrl={item.person?.photoUrl} mood={item.mood} />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-gray-950 dark:text-white">{name}</p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          {item.person && <KindLabel person={item.person} />}
                          {item.person?.groups[0] && <span className="truncate text-[11px] text-gray-400 dark:text-white/35">{item.person.groups[0]}</span>}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className={TD}>
                    <div className="flex flex-col items-start gap-1">
                      <MoodBadge mood={item.mood} />
                      {item.needsFollowUp && <FollowUpFlag />}
                    </div>
                  </td>
                  <td className={TD}>
                    <p className="line-clamp-2 max-w-[440px] text-[13px] leading-relaxed text-gray-600 dark:text-white/65">{item.note}</p>
                  </td>
                  <td className={TD}><ChannelTag channel={item.channel} /></td>
                  <td className={TD}>
                    <div className="flex items-center gap-2">
                      <MemberAvatar name={item.author.name} photoUrl={item.author.photoUrl} size="xs" />
                      <span className="truncate text-[13px] text-gray-700 dark:text-white/75">{item.author.name}</span>
                    </div>
                  </td>
                  <td className={`${TD} whitespace-nowrap text-right`}>
                    <p className="text-[13px] tabular-nums text-gray-700 dark:text-white/75">{day}</p>
                    <p className="text-[11px] tabular-nums text-gray-400 dark:text-white/35">{time}</p>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
