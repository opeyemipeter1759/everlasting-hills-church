"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, CircleNotch, CreditCard, Icon, Info } from "@/components/icons";
import { api } from "@/lib/api/request";
import { userMessageForError } from "@/lib/api/user-message";
import GatewayPicker, { useGateways, type Gateway } from "./GatewayPicker";

const PURPOSES = ["Tithe", "Offering", "Building Project", "Seed", "Missions", "Welfare"];
const PRESETS = [5_000, 10_000, 20_000, 50_000, 100_000];
const input =
  "block min-h-12 w-full rounded-2xl border border-[#E7CDD3] bg-white px-4 text-base text-[#111] placeholder:text-[#b8a8ac] focus-visible:border-[#87102C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#87102C]/15";
const chip = (on: boolean) =>
  `min-h-11 rounded-full px-4 text-sm font-bold transition-colors ${on ? "bg-[#87102C] text-white" : "border border-[#E7CDD3] bg-white text-[#5b4a4e] hover:border-[#87102C]"}`;

/**
 * Give online on the Give page: purpose, amount, name and email, then on to
 * the gateway's secure checkout (card, bank transfer or USSD). The gateway
 * brings the giver back to /give/callback, which confirms the gift and a
 * receipt is emailed. Until a gateway is switched on it says so and points to
 * the bank accounts below.
 */
export default function OnlineGivingForm() {
  const gateways = useGateways();
  const [gateway, setGateway] = useState<Gateway | null>(null);
  const [purpose, setPurpose] = useState(PURPOSES[0]);
  const [amount, setAmount] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (gateways?.length && !gateway) setGateway(gateways[0]);
  }, [gateways, gateway]);

  const naira = Number(amount.replace(/[\s,₦]/g, ""));
  const validAmount = Number.isInteger(naira) && naira >= 100;
  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!validAmount) return setError("Enter an amount of at least ₦100, in whole naira.");
    if (!validEmail) return setError("Enter your email so we can send your receipt.");
    setError(null);
    setBusy(true);
    try {
      const body = { amount: naira, email: email.trim(), name: name.trim() || undefined, category: purpose, provider: gateway?.id };
      const { authorizationUrl } = await api.post<{ authorizationUrl: string }>("/giving/initialize", body);
      window.location.href = authorizationUrl;
    } catch (err) {
      setError(userMessageForError(err, "Your gift could not be started. Please try again."));
      setBusy(false);
    }
  }

  return (
    <section id="give-online" aria-labelledby="give-online-title" className="scroll-mt-20 bg-[#FFF8F2] py-16 md:py-24">
      <div className="mx-auto max-w-3xl px-4 xs:px-5 sm:px-8">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#87102C] xs:tracking-[0.2em]">Give online</p>
        <h2 id="give-online-title" className="text-balance text-3xl font-bold tracking-tight text-[#111] sm:text-4xl">
          Give in a minute, <span className="text-[#87102C]">securely</span>
        </h2>
        <p className="mt-3 text-[#6d565b]">Pay by card, bank transfer or USSD through our payment partner. Your receipt is emailed to you.</p>

        {gateways === null ? (
          <div aria-hidden="true" className="mt-8 h-72 animate-pulse rounded-3xl bg-white" />
        ) : gateways.length === 0 ? (
          <p className="mt-8 flex gap-3 rounded-2xl border border-[#E7CDD3] bg-white p-5 text-sm text-[#5b4a4e]">
            <Icon icon={Info} size={20} className="shrink-0 text-[#87102C]" />
            Online giving is being set up. For now, please give by bank transfer to the accounts below.
          </p>
        ) : (
          <form onSubmit={submit} noValidate className="mt-8 space-y-6 rounded-3xl border border-[#ead8cd] bg-white p-5 shadow-xl shadow-[#3f0615]/5 xs:p-7 sm:p-9">
            <fieldset>
              <legend className="mb-2 text-xs font-bold uppercase tracking-wider text-[#8a7e80]">I am giving</legend>
              <div className="flex flex-wrap gap-2">
                {PURPOSES.map((p) => (
                  <button key={p} type="button" aria-pressed={purpose === p} onClick={() => setPurpose(p)} className={chip(purpose === p)}>{p}</button>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="give-amount" className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#8a7e80]">Amount (₦)</label>
              <div className="mb-3 flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button key={p} type="button" onClick={() => setAmount(String(p))} className={chip(naira === p)}>₦{p.toLocaleString("en-NG")}</button>
                ))}
              </div>
              <input id="give-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Or enter an amount" className={`${input} font-bold tabular-nums`} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="give-name" className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#8a7e80]">Name <span className="normal-case tracking-normal font-medium">(optional)</span></label>
                <input id="give-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={input} />
              </div>
              <div>
                <label htmlFor="give-email" className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#8a7e80]">Email for your receipt</label>
                <input id="give-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
              </div>
            </div>
            <GatewayPicker gateways={gateways} value={gateway} onChange={setGateway} />
            {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="group inline-flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-[#87102C] px-6 text-base font-bold text-white transition-colors hover:bg-[#6f0d24] disabled:opacity-60">
              {busy ? <Icon icon={CircleNotch} size={18} className="animate-spin" /> : <Icon icon={CreditCard} size={18} />}
              {busy ? `Taking you to ${gateway?.label ?? "checkout"}...` : `Give${validAmount ? ` ₦${naira.toLocaleString("en-NG")}` : ""} securely`}
              {!busy && <Icon icon={ArrowRight} size={16} className="transition-transform group-hover:translate-x-0.5" />}
            </button>
            <p className="text-center text-xs text-[#8a7e80]">You will finish on {gateway?.label ?? "our payment partner"}&apos;s secure page, then come back here.</p>
          </form>
        )}
      </div>
    </section>
  );
}
