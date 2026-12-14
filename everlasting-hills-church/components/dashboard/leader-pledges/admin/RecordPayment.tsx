"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import FormModal from "@/components/ui/overlay/FormModal";
import { Select } from "@/components/ui/select/Select";
import { showToast } from "@/components/ui/toast/toast";
import { userMessageForError } from "@/lib/api/user-message";
import { lagosToday, monthLabel, naira } from "@/lib/api/leader-pledges";
import { useRecordPayment, type PledgeRow } from "@/lib/api/pledge-admin";
import { field, label, parseNaira } from "../PledgeForm";

const METHODS = [
  { value: "TRANSFER", label: "Bank transfer" },
  { value: "CASH", label: "Cash" },
  { value: "OTHER", label: "Other" },
];

/** Record a transfer or cash a leader gave towards their pledge for the month. */
export function RecordPayment({ row, month, onClose }: { row: PledgeRow | null; month: string; onClose: () => void }) {
  const record = useRecordPayment();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("TRANSFER");
  const [reference, setReference] = useState("");
  const [paidAt, setPaidAt] = useState(lagosToday());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!row) return;
    const left = Math.max(row.expectedKobo - row.receivedKobo, 0) / 100;
    setAmount(left ? String(left) : "");
    setReference("");
    setNote("");
    setError(null);
  }, [row]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseNaira(amount);
    if (!row || !value) return setError("Enter the amount received, in naira.");
    try {
      await record.mutateAsync({ pledgeId: row.id, periodMonth: month, amount: value, method: method as "TRANSFER", reference: reference.trim() || undefined, paidAt, note: note.trim() || undefined });
      showToast.success(`${naira(value * 100)} recorded for ${row.name}.`);
      onClose();
    } catch (err) {
      setError(userMessageForError(err, "The payment couldn't be recorded. Please try again."));
    }
  }

  return (
    <FormModal open={!!row} title="Record a payment" subtitle={row ? `${row.name} · ${monthLabel(month)}` : undefined} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <label htmlFor="pay-amount" className={label}>Amount received (₦)</label>
          <input id="pay-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} mt-1.5 font-bold tabular-nums`} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pay-method" className={label}>How</label>
            <Select id="pay-method" aria-label="How" value={method} onChange={setMethod} options={METHODS} className={`${field} mt-1.5`} />
          </div>
          <div>
            <label htmlFor="pay-date" className={label}>Date received</label>
            <input id="pay-date" type="date" value={paidAt} max={lagosToday()} onChange={(e) => setPaidAt(e.target.value)} className={`${field} mt-1.5`} />
          </div>
        </div>
        <div>
          <label htmlFor="pay-ref" className={label}>Bank reference <span className="font-normal text-gray-500 dark:text-white/50">(optional)</span></label>
          <input id="pay-ref" value={reference} onChange={(e) => setReference(e.target.value)} className={`${field} mt-1.5`} />
        </div>
        <div>
          <label htmlFor="pay-note" className={label}>Note <span className="font-normal text-gray-500 dark:text-white/50">(optional)</span></label>
          <input id="pay-note" value={note} onChange={(e) => setNote(e.target.value)} className={`${field} mt-1.5`} />
        </div>
        {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-300">{error}</p>}
        <button type="submit" disabled={record.isPending} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24] disabled:opacity-60">
          {record.isPending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />} Record payment
        </button>
      </form>
    </FormModal>
  );
}
