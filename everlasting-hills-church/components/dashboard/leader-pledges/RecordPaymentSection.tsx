"use client";

import { useState } from "react";
import type { MyPledge } from "@/lib/api/leader-pledges";
import { RecordOwnPayment } from "./RecordOwnPayment";

/**
 * Where a leader records a transfer or cash gift after paying into the
 * Building Project account, with the receipt. The form starts afresh after
 * each one; what they recorded appears in "My giving" below.
 */
export function RecordPaymentSection({ pledge }: { pledge: MyPledge }) {
  const [round, setRound] = useState(0);
  const left = Math.max(pledge.thisMonth.expectedKobo - pledge.thisMonth.receivedKobo, 0);
  return (
    <section id="record-payment" aria-labelledby="record-payment-title" className="scroll-mt-20 rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03] sm:p-6">
      <h2 id="record-payment-title" className="text-base font-bold text-gray-900 dark:text-white">Record a payment</h2>
      <p className="mb-4 mt-1 text-sm text-gray-600 dark:text-white/70">Paid by transfer or cash? Record it here with your receipt so it counts towards your pledge.</p>
      <RecordOwnPayment key={round} suggestedKobo={left || pledge.monthlyAmountKobo} onDone={() => setRound((n) => n + 1)} />
    </section>
  );
}
