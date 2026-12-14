"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Select } from "@/components/ui/select/Select";
import { ordinalDay, useSaveBuildingPledge, type LeaderPledge } from "@/lib/api/leader-pledges";
import { userMessageForError } from "@/lib/api/user-message";
import { field, label, NairaInput, parseNaira } from "./form-bits";

const DAYS = Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: `The ${ordinalDay(i + 1)}` }));

/** The regular pledge: how much every month, and the day of the month they pay. */
export function BuildingPledgeForm({ pledge, onDone }: { pledge: LeaderPledge | null; onDone: () => void }) {
  const save = useSaveBuildingPledge();
  const [amount, setAmount] = useState(pledge ? pledge.amount.toLocaleString("en-NG") : "");
  const [day, setDay] = useState(pledge?.dayOfMonth ? String(pledge.dayOfMonth) : "");
  const [note, setNote] = useState(pledge?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseNaira(amount);
    if (!value) return setError("Enter the amount you will give every month, in naira.");
    if (!day) return setError("Choose the day of the month you will pay.");
    setError(null);
    try {
      await save.mutateAsync({ amount: value, dayOfMonth: Number(day), note: note.trim() || undefined });
      onDone();
    } catch (err) {
      setError(userMessageForError(err, "Your pledge couldn't be saved. Please try again."));
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <NairaInput id="building-amount" label="Amount I will give every month" value={amount} onChange={setAmount} />
      <div>
        <label htmlFor="building-day" className={label}>Day of the month I will pay</label>
        <Select id="building-day" aria-label="Day of the month I will pay" value={day} onChange={setDay} options={DAYS} placeholder="Choose a day" className={`${field} mt-1.5`} />
      </div>
      <div>
        <label htmlFor="building-note" className={label}>Note <span className="font-normal text-gray-500 dark:text-white/50">(optional)</span></label>
        <textarea id="building-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={`${field} mt-1.5 py-2.5`} />
      </div>
      {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={save.isPending} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24] disabled:opacity-60">
          {save.isPending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          {pledge ? "Save changes" : "Make my pledge"}
        </button>
        {pledge && (
          <button type="button" onClick={onDone} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-gray-600 hover:bg-gray-100 dark:text-white/70 dark:hover:bg-white/10">Cancel</button>
        )}
      </div>
    </form>
  );
}
