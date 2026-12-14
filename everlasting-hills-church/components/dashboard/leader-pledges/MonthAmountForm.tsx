"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Select } from "@/components/ui/select/Select";
import { addMonths, monthLabel, useSetPledgeMonth, type LeaderPledge } from "@/lib/api/leader-pledges";
import { userMessageForError } from "@/lib/api/user-message";
import { field, label, NairaInput, parseNaira } from "./form-bits";

/** "God has blessed me to give more in February": a different amount for one month, this month or up to a year ahead. */
export function MonthAmountForm({ pledge, current, onDone }: { pledge: LeaderPledge; current: string; onDone: () => void }) {
  const save = useSetPledgeMonth();
  const months = Array.from({ length: 13 }, (_, i) => addMonths(current, i)).map((m) => ({ value: m, label: monthLabel(m) }));
  const [month, setMonth] = useState(current);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseNaira(amount);
    if (!value) return setError(`Enter what you will give in ${monthLabel(month)}, in naira.`);
    setError(null);
    try {
      await save.mutateAsync({ month, amount: value, note: note.trim() || undefined });
      onDone();
    } catch (err) {
      setError(userMessageForError(err, "That month couldn't be saved. Please try again."));
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded-xl border border-[#E7CDD3]/60 bg-[#FFF8F9] p-4 dark:border-white/10 dark:bg-white/[0.03]">
      <p className="text-sm text-gray-700 dark:text-white/75">
        Blessed to give more one month? Say how much. Your regular {`₦${pledge.amount.toLocaleString("en-NG")}`} stays the same for the other months.
      </p>
      <div>
        <label htmlFor="building-month" className={label}>Month</label>
        <Select id="building-month" aria-label="Month" value={month} onChange={setMonth} options={months} className={`${field} mt-1.5`} />
      </div>
      <NairaInput id="building-month-amount" label={`What I will give in ${monthLabel(month)}`} value={amount} onChange={setAmount} />
      <div>
        <label htmlFor="building-month-note" className={label}>Note <span className="font-normal text-gray-500 dark:text-white/50">(optional)</span></label>
        <input id="building-month-note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={`${field} mt-1.5`} />
      </div>
      {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={save.isPending} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24] disabled:opacity-60">
          {save.isPending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />} Save for {monthLabel(month)}
        </button>
        <button type="button" onClick={onDone} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-gray-600 hover:bg-gray-100 dark:text-white/70 dark:hover:bg-white/10">Cancel</button>
      </div>
    </form>
  );
}
