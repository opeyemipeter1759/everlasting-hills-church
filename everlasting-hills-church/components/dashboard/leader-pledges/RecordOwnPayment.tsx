"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Select } from "@/components/ui/select/Select";
import { showToast } from "@/components/ui/toast/toast";
import { userMessageForError } from "@/lib/api/user-message";
import { lagosToday, monthLabel, naira, useRecordOwnPayment, type OwnPaymentInput } from "@/lib/api/leader-pledges";
import { field, label, parseNaira } from "./PledgeForm";

const STATEMENT_MAX_MB = 10;

const METHODS = [
  { value: "TRANSFER", label: "Bank transfer" },
  { value: "CASH", label: "Cash" },
  { value: "OTHER", label: "Other" },
];

/** A leader records a transfer or cash gift they made, so their giving is tracked. */
export function RecordOwnPayment({ suggestedKobo, onDone }: { suggestedKobo: number; onDone: () => void }) {
  const record = useRecordOwnPayment();
  const [amount, setAmount] = useState(suggestedKobo > 0 ? String(suggestedKobo / 100) : "");
  const [method, setMethod] = useState("TRANSFER");
  const [paidAt, setPaidAt] = useState(lagosToday());
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [statement, setStatement] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseNaira(amount);
    if (!value) return setError("Enter the amount you gave, in naira.");
    if (statement && statement.size > STATEMENT_MAX_MB * 1024 * 1024) return setError(`The statement must be ${STATEMENT_MAX_MB} MB or smaller.`);
    try {
      const row = await record.mutateAsync({ amount: value, method: method as OwnPaymentInput["method"], paidAt, reference: reference.trim() || undefined, note: note.trim() || undefined, statement });
      showToast.success(`${naira(value * 100)} recorded for ${monthLabel(row.periodMonth)}. Thank you!`);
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
        <label htmlFor="own-statement" className={label}>Bank statement <span className="font-normal text-gray-500 dark:text-white/50">(optional: PDF or photo, up to {STATEMENT_MAX_MB} MB)</span></label>
        <input id="own-statement" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setStatement(e.target.files?.[0] ?? null)}
          className="mt-1.5 block w-full text-sm text-gray-700 file:mr-3 file:min-h-10 file:rounded-xl file:border-0 file:bg-[#87102C]/[0.08] file:px-4 file:font-semibold file:text-[#87102C] dark:text-white/70 dark:file:bg-white/10 dark:file:text-white" />
      </div>
      <div>
        <label htmlFor="own-note" className={label}>Note <span className="font-normal text-gray-500 dark:text-white/50">(optional)</span></label>
        <input id="own-note" value={note} onChange={(e) => setNote(e.target.value)} className={`${field} mt-1.5`} />
      </div>
      <p className="text-xs text-gray-500 dark:text-white/50">It counts towards your oldest month not yet fully given.</p>
      {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-300">{error}</p>}
      <button type="submit" disabled={record.isPending} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24] disabled:opacity-60">
        {record.isPending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />} Record my payment
      </button>
    </form>
  );
}
