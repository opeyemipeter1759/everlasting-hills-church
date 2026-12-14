"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Select } from "@/components/ui/select/Select";
import { userMessageForError } from "@/lib/api/user-message";
import {
  addMonths, commitmentLine, defaultStartMonth, monthLabel, naira, ordinalDay, pledgeErrors, useCreatePledge, useUpdatePledge,
  type MyPledge,
} from "@/lib/api/leader-pledges";

export const field =
  "block min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-base text-gray-900 outline-none transition focus:border-[#87102C] focus:ring-2 focus:ring-[#87102C]/20 dark:border-white/15 dark:bg-white/5 dark:text-white";
export const label = "block text-sm font-semibold text-gray-800 dark:text-white/90";
const DAYS = Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: `The ${ordinalDay(i + 1)}` }));

/** "250,000" or "₦250 000" → 250000, else null. */
export function parseNaira(raw: string): number | null {
  const digits = raw.replace(/[\s,₦]/g, "");
  return /^\d+$/.test(digits) && Number(digits) >= 1 ? Number(digits) : null;
}

interface Props {
  campaign: { id: string; minPledgeKobo: number; startMonth: string; endMonth: string | null };
  /** Editing an existing pledge: only amount, day and note change, from the next unpaid month. */
  pledge?: MyPledge | null;
  onDone: () => void;
}

/** Make or change a leader's monthly pledge, with the commitment it amounts to spelt out before saving. */
export function PledgeForm({ campaign, pledge, onDone }: Props) {
  const create = useCreatePledge();
  const update = useUpdatePledge();
  const [amount, setAmount] = useState(pledge ? String(pledge.monthlyAmountKobo / 100) : "");
  const [day, setDay] = useState(pledge ? String(pledge.dueDay) : "");
  const [start, setStart] = useState<string | null>(null);
  const [note, setNote] = useState(pledge?.note ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string | null>(null);

  const value = parseNaira(amount);
  const dueDay = day ? Number(day) : null;
  const earliest = dueDay ? defaultStartMonth(dueDay) : defaultStartMonth(31);
  const first = earliest < campaign.startMonth ? campaign.startMonth : earliest;
  const startMonth = start && start >= first ? start : first;
  const months = Array.from({ length: 12 }, (_, i) => addMonths(first, i)).filter((m) => !campaign.endMonth || m <= campaign.endMonth);
  const pending = create.isPending || update.isPending;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const found = pledgeErrors({ monthlyAmount: value, dueDay, minPledgeKobo: campaign.minPledgeKobo });
    setErrors(found);
    if (Object.keys(found).length) return;
    setFailed(null);
    try {
      if (pledge) await update.mutateAsync({ monthlyAmount: value!, dueDay: dueDay!, note: note.trim() || null });
      else await create.mutateAsync({ campaignId: campaign.id, monthlyAmount: value!, dueDay: dueDay!, startMonth, note: note.trim() || undefined });
      onDone();
    } catch (err) {
      setFailed(userMessageForError(err, "Your pledge couldn't be saved. Please try again."));
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <label htmlFor="pledge-amount" className={label}>Monthly amount</label>
        <div className="relative mt-1.5">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-gray-500">₦</span>
          <input id="pledge-amount" inputMode="numeric" autoComplete="off" placeholder="50,000" value={value ? value.toLocaleString("en-NG") : amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} aria-invalid={!!errors.monthlyAmount || undefined} className={`${field} pl-8 text-lg font-bold tabular-nums`} />
        </div>
        {campaign.minPledgeKobo > 0 && <p className="mt-1 text-xs text-gray-500 dark:text-white/50">At least {naira(campaign.minPledgeKobo)} a month.</p>}
        {errors.monthlyAmount && <p className="mt-1 text-sm text-red-600 dark:text-red-300">{errors.monthlyAmount}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pledge-day" className={label}>Day of the month</label>
          <Select id="pledge-day" aria-label="Day of the month" value={day} onChange={setDay} options={DAYS} placeholder="Choose a day" className={`${field} mt-1.5`} />
          {errors.dueDay && <p className="mt-1 text-sm text-red-600 dark:text-red-300">{errors.dueDay}</p>}
        </div>
        {!pledge && (
          <div>
            <label htmlFor="pledge-start" className={label}>Starting</label>
            <Select id="pledge-start" aria-label="Starting" value={startMonth} onChange={setStart} options={months.map((m) => ({ value: m, label: monthLabel(m) }))} className={`${field} mt-1.5`} />
          </div>
        )}
      </div>
      <div>
        <label htmlFor="pledge-note" className={label}>Note <span className="font-normal text-gray-500 dark:text-white/50">(optional)</span></label>
        <textarea id="pledge-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={`${field} mt-1.5 py-2.5`} />
      </div>
      {value && dueDay && (
        <p className="rounded-xl border border-[#f2b84b]/60 bg-[#fff8e8] p-3 text-sm font-semibold text-[#5c3b00] dark:border-[#f2b84b]/30 dark:bg-[#f2b84b]/10 dark:text-[#f2c86b]">
          {pledge ? `From your next unpaid month: ${naira(value * 100)} on the ${ordinalDay(dueDay)} of every month.` : commitmentLine(value, dueDay, startMonth)}
        </p>
      )}
      {failed && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-300">{failed}</p>}
      <button type="submit" disabled={pending} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24] disabled:opacity-60">
        {pending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
        {pledge ? "Save changes" : "Make my commitment"}
      </button>
    </form>
  );
}
