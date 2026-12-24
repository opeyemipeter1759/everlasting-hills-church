"use client";

import { useState } from "react";
import { Loader2, Mail, MailCheck } from "lucide-react";
import { showToast } from "@/components/ui/toast/toast";
import { useEmailGiftPartners, useGiftEmailStatus } from "@/lib/api/gift-exchange-draw";
import { btnOutline, btnSolid, failed, when } from "./gift-pairing-ui";

const lagosToday = () => new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);
const dayLabel = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`);
  const part = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
  return `${part({ weekday: "long" })}, ${part({ day: "numeric", month: "long", year: "numeric" })}`;
};

/** Emails every member in the approved draw who they buy for: pick the day, read the email, send. Once per approval. */
export default function GiftPartnerEmails({ total }: { total: number }) {
  const { data, isLoading, isError, refetch } = useGiftEmailStatus();
  const send = useEmailGiftPartners();
  const [date, setDate] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [notEmailed, setNotEmailed] = useState<string[]>([]);

  if (isLoading) return null;
  if (isError || !data) {
    return (
      <p role="alert" className="text-sm text-gray-700 dark:text-white/75">
        Couldn&apos;t check whether members were emailed. <button type="button" onClick={() => refetch()} className="font-semibold underline">Try again</button>
      </p>
    );
  }
  if (data.emailedAt) {
    return (
      <div role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">
        <p className="flex items-center gap-2 font-semibold"><MailCheck size={16} aria-hidden="true" /> Members were emailed their partner {when(data.emailedAt)}.</p>
        {notEmailed.length > 0 && <p className="mt-1">Not emailed (no email address or not active): {notEmailed.join(", ")}.</p>}
      </div>
    );
  }

  const submit = () =>
    send.mutate(date, {
      onSuccess: (res) => {
        setConfirming(false);
        setNotEmailed(res.notEmailed);
        showToast.success(`Emailed ${res.sent} member${res.sent === 1 ? "" : "s"} their partner.`);
      },
      onError: failed,
    });

  return (
    <div className="space-y-3 rounded-xl bg-gray-50 p-4 dark:bg-white/[0.04]">
      <h3 className="text-sm font-bold text-[#111] dark:text-white">Email members their partner</h3>
      {confirming ? (
        <>
          <div className="space-y-2 rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-700 dark:border-white/10 dark:bg-[#181316] dark:text-white/75">
            <p className="font-semibold text-[#111] dark:text-white">Your gift exchange partner</p>
            <p>Hello [first name],</p>
            <p>The gift exchange pairs are ready. You are buying a gift for: <strong>[their partner]</strong></p>
            <p>We will exchange gifts at our get-together on <strong>{dayLabel(date)}</strong>.</p>
            <p>Please bring your gift with you, and keep your partner&apos;s name a secret until then.</p>
            <p>You can also see your partner on your dashboard.</p>
          </div>
          <p className="text-sm font-semibold text-[#111] dark:text-white">Send this to {total} member{total === 1 ? "" : "s"}? It can&apos;t be undone.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={send.isPending} className={btnSolid} onClick={submit}>
              {send.isPending ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Mail size={13} aria-hidden="true" />} Yes, send emails
            </button>
            <button type="button" disabled={send.isPending} className={btnOutline} onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-[200px] text-xs font-semibold text-gray-600 dark:text-white/65">
            Gift exchange date
            <input type="date" min={lagosToday()} value={date} onChange={(e) => setDate(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-gray-200 bg-white px-2 text-sm text-gray-900 dark:border-white/10 dark:bg-[#181316] dark:text-white" />
          </label>
          <button type="button" disabled={!date || total === 0} className={btnSolid} onClick={() => setConfirming(true)}>
            <Mail size={13} aria-hidden="true" /> Preview and send
          </button>
        </div>
      )}
    </div>
  );
}
