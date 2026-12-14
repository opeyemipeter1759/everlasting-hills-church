"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Select } from "@/components/ui/select/Select";
import { showToast } from "@/components/ui/toast/toast";
import { userMessageForError } from "@/lib/api/user-message";
import { addMonths, lagosToday, monthLabel, naira, useRecordOwnPayment, type OwnPaymentInput } from "@/lib/api/leader-pledges";
import { field, label, parseNaira } from "./PledgeForm";

const METHODS = [
  { value: "TRANSFER", label: "Bank transfer" },
  { value: "CASH", label: "Cash" },
  { value: "OTHER", label: "Other" },
];

/** This month and the five before it, not before the pledge began. */
function months(startMonth: string) {
  const now = lagosToday().slice(0, 7);
  return Array.from({ length: 6 }, (_, i) => addMonths(now, -i))
    .filter((m) => m >= startMonth)
    .map((m) => ({ value: m, label: monthLabel(m) }));
}

/** A leader records a transfer or cash gift they made, so their giving is tracked. */
export function RecordOwnPayment({ startMonth, suggestedKobo, onDone }: { startMonth: string; suggestedKobo: number; onDone: () => void }) {
  const record = useRecordOwnPayment();
  const options = months(startMonth);
  const [month, setMonth] = useState(options[0]?.value ?? lagosToday().slice(0, 7));
  const [amount, setAmount] = useState(suggestedKobo > 0 ? String(suggestedKobo / 100) : "");
  const [method, setMethod] = useState("TRANSFER");
  const [paidAt, setPaidAt] = useState(lagosToday());
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseNaira(amount);
    if (!value) return setError("Enter the amount you gave, in naira.");
    try {
      await record.mutateAsync({ periodMonth: month, amount: value, method: method as OwnPaymentInput["method"], paidAt, reference: reference.trim() || undefined, note: note.trim() || undefined });
      showToast.success(`${naira(value * 100)} recorded for ${monthLabel(month)}. Thank you!`);
      onDone();
    } catch (err) {
      setError(userMessageForError(err, "Your payment couldn't be recorded. Please try again."));
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="own-amount" className={label}>Amount you gave (₦)</label>
          <input id="own-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} mt-1.5 font-bold tabular-nums`} />
        </div>
        <div>
          <label htmlFor="own-month" className={label}>Towards</label>
          <Select id="own-month" aria-label="Towards" value={month} onChange={setMonth} options={options} className={`${field} mt-1.5`} />
        </div>
        <div>
          <label htmlFor="own-method" className={label}>How</label>
          <Select id="own-method" aria-label="How" value={method} onChange={setMethod} options={METHODS} className={`${field} mt-1.5`} />
        </div>
        <div>
          <label htmlFor="own-date" className={label}>Date you gave</label>
          <input id="own-date" type="date" value={paidAt} max={lagosToday()} onChange={(e) => setPaidAt(e.target.value)} className={`${field} mt-1.5`} />
        </div>
      </div>
      <div>
        <label htmlFor="own-ref" className={label}>Bank reference <span className="font-normal text-gray-500 dark:text-white/50">(optional)</span></label>
        <input id="own-ref" value={reference} onChange={(e) => setReference(e.target.value)} className={`${field} mt-1.5`} />
      </div>
      <div>
        <label htmlFor="own-note" className={label}>Note <span className="font-normal text-gray-500 dark:text-white/50">(optional)</span></label>
        <input id="own-note" value={note} onChange={(e) => setNote(e.target.value)} className={`${field} mt-1.5`} />
      </div>
      {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-300">{error}</p>}
      <button type="submit" disabled={record.isPending} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24] disabled:opacity-60">
        {record.isPending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />} Record my payment
      </button>
    </form>
  );
}
