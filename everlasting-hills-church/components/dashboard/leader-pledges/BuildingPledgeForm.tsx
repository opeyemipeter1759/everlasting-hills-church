"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { useSaveBuildingPledge, type LeaderPledge } from "@/lib/api/leader-pledges";
import { userMessageForError } from "@/lib/api/user-message";

const input =
  "block min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-base text-gray-900 outline-none transition focus:border-[#87102C] focus:ring-2 focus:ring-[#87102C]/20 dark:border-white/15 dark:bg-white/5 dark:text-white";
const label = "block text-sm font-semibold text-gray-800 dark:text-white/90";

/** Naira typed with commas or spaces ("250,000") → 250000. */
export function parseNaira(raw: string): number | null {
  const digits = raw.replace(/[\s,₦]/g, "");
  if (!/^\d+$/.test(digits)) return null;
  const n = Number(digits);
  return n >= 1 ? n : null;
}

/** Make or change a leader's building project pledge: the amount each month, a note, and until when. */
export function BuildingPledgeForm({ pledge, onDone }: { pledge: LeaderPledge | null; onDone: () => void }) {
  const save = useSaveBuildingPledge();
  const [amount, setAmount] = useState(pledge ? pledge.amount.toLocaleString("en-NG") : "");
  const [note, setNote] = useState(pledge?.note ?? "");
  const [completeBy, setCompleteBy] = useState(pledge?.completeBy ?? "");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseNaira(amount);
    if (!value) return setError("Enter the amount you are committing each month, in naira.");
    setError(null);
    try {
      await save.mutateAsync({ amount: value, note: note.trim() || undefined, completeBy: completeBy || undefined });
      onDone();
    } catch (err) {
      setError(userMessageForError(err, "Your pledge couldn't be saved. Please try again."));
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div>
        <label htmlFor="building-pledge-amount" className={label}>
          Amount you commit each month <span className="text-[#87102C] dark:text-rose-300">*</span>
        </label>
        <div className="relative mt-1.5">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-gray-500">₦</span>
          <input
            id="building-pledge-amount"
            inputMode="numeric"
            autoComplete="off"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="50,000"
            aria-invalid={!!error || undefined}
            className={`${input} pl-8 text-lg font-bold tabular-nums`}
          />
        </div>
      </div>
      <div>
        <label htmlFor="building-pledge-by" className={label}>Until when (optional)</label>
        <input id="building-pledge-by" type="date" value={completeBy} onChange={(e) => setCompleteBy(e.target.value)} className={`${input} mt-1.5`} />
      </div>
      <div>
        <label htmlFor="building-pledge-note" className={label}>Note (optional)</label>
        <textarea
          id="building-pledge-note"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="For example: starting in January, on the first Sunday of each month"
          className={`${input} mt-1.5 py-2.5`}
        />
      </div>
      {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={save.isPending}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24] disabled:opacity-60"
        >
          {save.isPending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          {pledge ? "Save changes" : "Make my pledge"}
        </button>
        {pledge && (
          <button type="button" onClick={onDone} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-gray-600 hover:bg-gray-100 dark:text-white/70 dark:hover:bg-white/10">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
