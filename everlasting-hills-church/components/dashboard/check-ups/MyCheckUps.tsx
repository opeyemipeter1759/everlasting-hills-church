"use client";

import { useState } from "react";
import { Loader2, MessageCircle, MessageSquarePlus, Phone, UserCheck } from "lucide-react";
import { CheckInDialog } from "@/components/dashboard/care-check-ins/CheckInDialog";
import { MemberAvatar } from "@/components/ui/display/MemberAvatar";
import { useMyCheckUps, type MyCheckUps as Data } from "@/lib/api/check-ups";
import type { CheckInPerson } from "@/lib/api/care-check-ins";
import { FeedbackBadge, GROUP_CHIP, GROUP_LABEL, dayText, monthText } from "./labels";

type Item = Data["items"][number];

/** A Nigerian number as WhatsApp wants it: digits only, with the country code. */
const whatsapp = (phone: string) => {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d.startsWith("0") ? `234${d.slice(1)}` : d}`;
};

/**
 * A leader's Check-ups page: the people they were asked to check up on, and a
 * button to send feedback on each. Feedback is an ordinary check-in, so it
 * also goes on the person's Follow Up thread under the leader's name.
 */
export default function MyCheckUps() {
  const { data, isLoading, isError, refetch } = useMyCheckUps();
  const [person, setPerson] = useState<CheckInPerson | null>(null);
  const items = data?.items ?? [];
  const done = items.filter((i) => i.feedback.count > 0).length;
  // Waiting first, then by name.
  const sorted = [...items].sort((a, b) => Number(a.feedback.count > 0) - Number(b.feedback.count > 0) || (a.person?.name ?? "").localeCompare(b.person?.name ?? ""));

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#87102C] via-[#9e1a3a] to-[#5c0a1e] p-5 text-white sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
              <UserCheck size={19} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-2xl font-black tracking-tight">My check-ups{data?.round ? ` · ${monthText(data.round.month)}` : ""}</h1>
              <p className="mt-1 max-w-lg text-sm text-white/75">
                Call, text or visit each person, then send feedback on how they are. The church leadership sees it, and it goes on
                their Follow Up thread under your name.
              </p>
            </div>
          </div>
          {items.length > 0 && (
            <div className="rounded-xl bg-white/10 px-4 py-3 ring-1 ring-white/20">
              <p className="text-xs text-white/70">Feedback sent</p>
              <p className="text-2xl font-black">{done} <span className="text-base font-semibold text-white/70">of {items.length}</span></p>
              <div className="mt-1.5 h-1.5 w-32 overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full bg-white" style={{ width: `${(done / items.length) * 100}%` }} />
              </div>
            </div>
          )}
        </div>
      </section>

      {isLoading ? (
        <div className="flex justify-center py-16 text-gray-400"><Loader2 className="animate-spin" aria-label="Loading" /></div>
      ) : isError || !data ? (
        <div role="alert" className="rounded-2xl border border-gray-200 p-6 text-sm text-gray-700 dark:border-white/10 dark:text-white/75">
          Your check-ups could not load. <button type="button" onClick={() => refetch()} className="font-semibold underline">Try again</button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500 dark:border-white/15 dark:text-white/50">
          Nobody has been assigned to you yet. When the church shares out check-ups you&apos;ll get an email, and your people will show here.
        </div>
      ) : (
        <>
          {data.round?.approvedAt && <p className="text-xs text-gray-500 dark:text-white/45">For {monthText(data.round.month)}, assigned {dayText(data.round.approvedAt)}.</p>}
          <ul className="grid gap-3 sm:grid-cols-2">
            {sorted.map((i) => <Card key={i.id} item={i} onFeedback={() => i.person && setPerson(i.person)} />)}
          </ul>
        </>
      )}

      <CheckInDialog open={!!person} onClose={() => setPerson(null)} person={person} endpoint="/check-ups/mine/feedback" />
    </div>
  );
}

function Card({ item, onFeedback }: { item: Item; onFeedback: () => void }) {
  const p = item.person;
  const link = "inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-gray-200 px-3 text-xs font-semibold text-gray-700 hover:border-[#87102C]/40 hover:text-[#87102C] dark:border-white/15 dark:text-white/80";
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.02]">
      <div className="flex items-start gap-3">
        <MemberAvatar name={p?.name ?? "?"} photoUrl={p?.photoUrl ?? null} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-gray-900 dark:text-white">{p?.name ?? "No longer in the church records"}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-gray-500 dark:text-white/50">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${GROUP_CHIP[item.category]}`}>{GROUP_LABEL[item.category]}</span>
            {p?.groups.length ? <span className="truncate">{p.groups.join(", ")}</span> : null}
          </p>
        </div>
        <FeedbackBadge feedback={item.feedback} approved />
      </div>

      {item.feedback.lastNote && (
        <p className="line-clamp-2 rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-600 dark:bg-white/[0.04] dark:text-white/60">{item.feedback.lastNote}</p>
      )}

      <div className="mt-auto flex flex-wrap gap-2">
        {p?.phone && (
          <>
            <a href={`tel:${p.phone}`} className={link}><Phone size={13} aria-hidden="true" /> Call</a>
            <a href={whatsapp(p.phone)} target="_blank" rel="noopener noreferrer" className={link}><MessageCircle size={13} aria-hidden="true" /> WhatsApp</a>
          </>
        )}
        <button
          type="button"
          onClick={onFeedback}
          disabled={!p}
          className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#87102C] px-3 text-xs font-bold text-white hover:bg-[#6E0C24] disabled:opacity-50"
        >
          <MessageSquarePlus size={13} aria-hidden="true" /> {item.feedback.count ? "Send more feedback" : "Send feedback"}
        </button>
      </div>
    </li>
  );
}
