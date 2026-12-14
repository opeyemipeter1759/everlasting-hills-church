"use client";

import { Trash2 } from "lucide-react";
import { showToast } from "@/components/ui/toast/toast";
import { userMessageForError } from "@/lib/api/user-message";
import { dayLabel, monthLabel, naira, useRemoveOwnPayment, type MyPledge } from "@/lib/api/leader-pledges";

const HOW: Record<string, string> = { PAYSTACK: "Online (Paystack)", FLUTTERWAVE: "Online (Flutterwave)", OPAY: "Online (OPay)", TRANSFER: "Bank transfer", CASH: "Cash", OTHER: "Other" };

/** Everything a leader has given towards their pledge, newest first. They may remove an entry they recorded by mistake. */
export function MyGiving({ pledge }: { pledge: MyPledge }) {
  const remove = useRemoveOwnPayment();
  const total = pledge.payments.reduce((s, p) => s + p.amountKobo, 0);

  async function drop(id: string) {
    if (!window.confirm("Remove this payment from your record?")) return;
    try {
      await remove.mutateAsync(id);
      showToast.success("Payment removed.");
    } catch (err) {
      showToast.error(userMessageForError(err, "The payment couldn't be removed. Please try again."));
    }
  }

  return (
    <section aria-labelledby="my-giving-title" className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03] sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="my-giving-title" className="text-base font-bold text-gray-900 dark:text-white">My giving</h2>
        <p className="text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{naira(total)} given</p>
      </div>
      {pledge.payments.length === 0 ? (
        <p className="mt-2 text-sm text-gray-600 dark:text-white/65">Nothing recorded yet. When you give, use &quot;Give&quot; above to pay online or record a transfer or cash gift.</p>
      ) : (
        <ul className="mt-3 divide-y divide-gray-100 dark:divide-white/10">
          {pledge.payments.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold tabular-nums text-gray-900 dark:text-white">{naira(p.amountKobo)} <span className="text-sm font-normal text-gray-500 dark:text-white/50">for {monthLabel(p.periodMonth)}</span></p>
                <p className="text-xs text-gray-500 dark:text-white/50">
                  {HOW[p.method] ?? p.method} · {dayLabel(p.paidAt.slice(0, 10))}{p.recordedByYou ? " · recorded by you" : ""}{p.note ? ` · ${p.note}` : ""}
                </p>
              </div>
              {p.recordedByYou && (
                <button type="button" onClick={() => drop(p.id)} disabled={remove.isPending} aria-label={`Remove ${naira(p.amountKobo)} for ${monthLabel(p.periodMonth)}`} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-red-600 dark:text-white/50 dark:hover:bg-white/10">
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
