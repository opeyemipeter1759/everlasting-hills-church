"use client";

import { useState } from "react";
import { CreditCard, Loader2 } from "lucide-react";
import FormModal from "@/components/ui/overlay/FormModal";
import { showToast } from "@/components/ui/toast/toast";
import { userMessageForError } from "@/lib/api/user-message";
import { naira, usePayPledge, type MyPledge, type Provider } from "@/lib/api/leader-pledges";
import { field, label, parseNaira } from "./PledgeForm";
import RemittanceAccount from "@/components/pledge/RemittanceAccount";
import { RecordOwnPayment } from "./RecordOwnPayment";

type Way = "online" | "record";
const tab = (on: boolean) =>
  `min-h-10 flex-1 rounded-lg px-3 text-sm font-semibold ${on ? "bg-white text-[#87102C] shadow-sm dark:bg-white/15 dark:text-white" : "text-gray-600 dark:text-white/60"}`;

/**
 * Give towards a pledge: online through a gateway (any amount, so a leader can
 * give more than they pledged), or record a transfer or cash gift already made.
 */
export function GiveModal({ open, onClose, pledge, providers }: { open: boolean; onClose: () => void; pledge: MyPledge; providers: Provider[] }) {
  const pay = usePayPledge();
  const left = Math.max(pledge.thisMonth.expectedKobo - pledge.thisMonth.receivedKobo, 0);
  const suggested = left > 0 ? left : pledge.monthlyAmountKobo;
  const [way, setWay] = useState<Way>(providers.length ? "online" : "record");
  const [amount, setAmount] = useState(String(suggested / 100));
  const value = parseNaira(amount);

  async function payWith(provider: Provider["id"]) {
    if (!value) return showToast.error("Enter the amount to give, in naira.");
    try {
      const { authorizationUrl } = await pay.mutateAsync({ provider, amount: value });
      window.location.href = authorizationUrl;
    } catch (err) {
      showToast.error(userMessageForError(err, "The payment could not be started. Please try again."));
    }
  }

  return (
    <FormModal open={open} title="Give towards my pledge" subtitle={left > 0 ? `${naira(left)} left for this month` : "This month is fully given. Thank you!"} onClose={onClose}>
      <div className="mb-4 flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-white/[0.06]" role="tablist">
        <button type="button" role="tab" aria-selected={way === "online"} onClick={() => setWay("online")} className={tab(way === "online")}>Give online</button>
        <button type="button" role="tab" aria-selected={way === "record"} onClick={() => setWay("record")} className={tab(way === "record")}>I gave by transfer or cash</button>
      </div>
      {way === "record" ? (
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-white/70">Pay into the Building Project account, then record it here so it counts towards your pledge.</p>
          <RemittanceAccount tone="surface" />
          <RecordOwnPayment startMonth={pledge.startMonth} suggestedKobo={left} onDone={onClose} />
        </div>
      ) : providers.length === 0 ? (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          Online giving is not switched on yet. If you gave by transfer or cash, record it under &quot;I gave by transfer or cash&quot;.
        </p>
      ) : (
        <div className="space-y-4">
          <div>
            <label htmlFor="give-amount" className={label}>Amount to give (₦)</label>
            <input id="give-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} mt-1.5 font-bold tabular-nums`} />
            <p className="mt-1 text-xs text-gray-500 dark:text-white/50">Counts towards this month. You are welcome to give more than you pledged.</p>
          </div>
          {providers.map((p) => (
            <button key={p.id} type="button" onClick={() => payWith(p.id)} disabled={pay.isPending || !value} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24] disabled:opacity-60">
              {pay.isPending ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <CreditCard size={15} aria-hidden="true" />}
              Give {value ? naira(value * 100) : ""} with {p.label}
            </button>
          ))}
        </div>
      )}
    </FormModal>
  );
}
