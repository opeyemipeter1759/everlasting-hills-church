"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { useSubmitPledge, type Pledge, type PledgeInput } from "@/lib/api/pledges";
import { ordinalDay } from "@/lib/pledge-terms";
import { userMessageForError } from "@/lib/api/user-message";
import { Choice, Field, NairaInput, borderFor, errorClassFor, inputClassFor } from "./pledge-form-bits";

/**
 * The Financial Pledge Form for the Building Project, with the church's own
 * wording. It first asks how the person wants to give: a set amount every
 * month, on a day of their choosing and with no end date, or once, on a date.
 * Used on the public pledge page and in the appeal on the member home page.
 */

export const PLEDGE_INTRO =
  "We are inviting members, friends, and partners of the church to prayerfully support the Building Project financially. Your support will help build a lasting home for worship, ministry and the generations to come. Please complete this form to indicate your financial pledge and expected timeline for fulfilling it.";

export const PLEDGE_CONFIRMATION =
  "I confirm that the amount stated above represents my intended financial support towards the Building Project. I have provided my expected timeline for fulfilling this pledge and will communicate with the project team if my circumstances change.";

type Kind = "monthly" | "once";

interface Values {
  fullName: string;
  phone: string;
  email: string;
  kind: Kind | "";
  /** Naira a month, for monthly giving. */
  monthly: string;
  /** Day of the month, "1" to "31", for monthly giving. */
  payDay: string;
  /** Naira, for giving once. */
  once: string;
  /** The day of a one-off gift. */
  givingOn: string;
  contactMe: "yes" | "no" | "";
  confirmed: boolean;
}

type Errors = Partial<Record<keyof Values, string>>;

const FIELD_ORDER: (keyof Values)[] = ["fullName", "phone", "email", "kind", "monthly", "payDay", "once", "givingOn", "contactMe", "confirmed"];

const MAX = 10_000_000_000;
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

/** Today in Lagos, as YYYY-MM-DD. */
export const lagosToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

function validate(values: Values, today: string): Errors {
  const errors: Errors = {};
  if (values.fullName.trim().length < 2) errors.fullName = "Enter your full name";
  if (!/^\+?[0-9][0-9 ()-]{6,19}$/.test(values.phone.trim())) {
    errors.phone = "Enter your WhatsApp number, for example 0810 235 5043";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "Enter a valid email address";
  if (!values.kind) errors.kind = "Choose monthly giving or giving once";
  if (values.kind === "monthly") {
    if (!Number(values.monthly)) errors.monthly = "Enter how much you wish to pledge monthly";
    else if (Number(values.monthly) > MAX) errors.monthly = "The maximum is ₦10 billion";
    if (!values.payDay) errors.payDay = "Choose the day of the month you will give";
  }
  if (values.kind === "once") {
    if (!Number(values.once)) errors.once = "Enter how much you wish to give";
    else if (Number(values.once) > MAX) errors.once = "The maximum pledge is ₦10 billion";
    if (!values.givingOn) errors.givingOn = "Choose when you will give";
    else if (values.givingOn < today) errors.givingOn = "Choose a date from today onwards";
  }
  if (!values.contactMe) errors.contactMe = "Choose yes or no";
  if (!values.confirmed) errors.confirmed = "Please tick the pledge confirmation";
  return errors;
}

/** The form's starting values for someone changing their pledge. Older pledges made as a total start from what fits. */
function fromExisting(existing: Pledge, today: string): Values {
  const monthly = existing.amount === null || existing.method === "MONTHLY";
  const once = existing.method === "ONE_TIME";
  return {
    fullName: existing.fullName,
    phone: existing.phone,
    email: existing.email,
    kind: monthly ? "monthly" : once ? "once" : "",
    monthly: monthly && existing.installmentAmount ? String(existing.installmentAmount) : "",
    payDay: existing.payDay ? String(existing.payDay) : "",
    once: once && existing.amount ? String(existing.amount) : "",
    // A date already past needs a new one.
    givingOn: once && existing.completeBy && existing.completeBy >= today ? existing.completeBy : "",
    contactMe: existing.contactMe ? "yes" : "no",
    confirmed: false,
  };
}

interface PledgeFormProps {
  existing: Pledge | null;
  prefill: { fullName: string; phone: string; email: string };
  onSaved: (pledge: Pledge) => void;
  access?: "member" | "public";
}

export default function PledgeForm({ existing, prefill, onSaved, access = "member" }: PledgeFormProps) {
  const today = lagosToday();
  const publicView = access === "public";
  const submit = useSubmitPledge(undefined, access);
  const [values, setValues] = useState<Values>(() =>
    existing
      ? fromExisting(existing, today)
      : { ...prefill, kind: "", monthly: "", payDay: "", once: "", givingOn: "", contactMe: "", confirmed: false },
  );
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validate(values, today) : {};

  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((current) => ({ ...current, [key]: value }));
  const describedBy = (id: string, error?: string, hint?: boolean) =>
    [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  const text = (id: keyof Values, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <Field id={`pledge-${id}`} label={label} error={errors[id]} publicView={publicView}>
      <input
        id={`pledge-${id}`}
        value={values[id] as string}
        onChange={(event) => set(id, event.target.value as never)}
        aria-invalid={Boolean(errors[id])}
        aria-describedby={describedBy(`pledge-${id}`, errors[id])}
        className={`${inputClassFor(publicView)} ${borderFor(errors[id], publicView)}`}
        {...props}
      />
    </Field>
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    const found = validate(values, today);
    const first = FIELD_ORDER.find((key) => found[key]);
    if (first) {
      document.getElementById(`pledge-${first}`)?.focus();
      return;
    }
    const terms: Pick<PledgeInput, "method" | "amount" | "installmentAmount" | "payDay" | "completeBy"> =
      values.kind === "monthly"
        ? { method: "MONTHLY", installmentAmount: Number(values.monthly), payDay: Number(values.payDay) }
        : { method: "ONE_TIME", amount: Number(values.once), completeBy: values.givingOn };
    const input: PledgeInput = {
      fullName: values.fullName.trim(),
      phone: values.phone.trim(),
      email: values.email.trim(),
      ...terms,
      contactMe: values.contactMe === "yes",
      confirmed: true,
    };
    try {
      onSaved(await submit.mutateAsync(input));
    } catch {
      // Shown below the submit button.
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-6 p-5 sm:p-7" style={publicView ? { colorScheme: "light" } : undefined}>
      {text("fullName", "Full Name", { autoComplete: "name" })}
      {text("phone", "Phone Number (WhatsApp Number)", { type: "tel", inputMode: "tel", autoComplete: "tel" })}
      {text("email", "Email Address", { type: "email", autoComplete: "email" })}

      <Choice<Kind>
        name="pledge-kind"
        legend="How would you like to give?"
        value={values.kind}
        error={errors.kind}
        publicView={publicView}
        onChange={(kind) => set("kind", kind)}
        options={[
          { value: "monthly", label: "Monthly, consistently", hint: "The same amount every month" },
          { value: "once", label: "Once", hint: "A single gift on a day you choose" },
        ]}
      />

      {values.kind === "monthly" && (
        <>
          <Field id="pledge-monthly" label="How much do you wish to pledge monthly?" error={errors.monthly} publicView={publicView}>
            <NairaInput id="pledge-monthly" value={values.monthly} error={errors.monthly} publicView={publicView} describedBy={describedBy("pledge-monthly", errors.monthly)} onChange={(v) => set("monthly", v)} />
          </Field>
          <Field id="pledge-payDay" label="Which day of the month will you give?" hint="In a shorter month, it falls on the last day." error={errors.payDay} publicView={publicView}>
            <select
              id="pledge-payDay"
              value={values.payDay}
              onChange={(event) => set("payDay", event.target.value)}
              aria-invalid={Boolean(errors.payDay)}
              aria-describedby={describedBy("pledge-payDay", errors.payDay, true)}
              className={`${inputClassFor(publicView)} ${borderFor(errors.payDay, publicView)}`}
            >
              <option value="">Choose a day</option>
              {DAYS.map((day) => <option key={day} value={day}>The {ordinalDay(day)}</option>)}
            </select>
          </Field>
        </>
      )}

      {values.kind === "once" && (
        <>
          <Field id="pledge-once" label="How much do you wish to give?" error={errors.once} publicView={publicView}>
            <NairaInput id="pledge-once" value={values.once} error={errors.once} publicView={publicView} describedBy={describedBy("pledge-once", errors.once)} onChange={(v) => set("once", v)} />
          </Field>
          {text("givingOn", "When will you give it?", { type: "date", min: today })}
        </>
      )}

      <Choice<"yes" | "no">
        name="pledge-contactMe"
        legend="Would you like the project team to contact you regarding your pledge?"
        value={values.contactMe}
        error={errors.contactMe}
        publicView={publicView}
        onChange={(answer) => set("contactMe", answer)}
        options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]}
      />

      <div
        className={`rounded-2xl border p-4 ${
          errors.confirmed
            ? publicView ? "border-red-400 bg-red-50/60" : "border-red-400 bg-red-50/60 dark:border-red-400/60 dark:bg-red-500/10"
            : publicView ? "border-[#f2b84b]/60 bg-[#fff8e8]" : "border-[#f2b84b]/60 bg-[#fff8e8] dark:border-[#f2b84b]/30 dark:bg-[#f2b84b]/10"
        }`}
      >
        <p className={publicView ? "text-xs font-black uppercase tracking-[0.14em] text-[#8a5a00]" : "text-xs font-black uppercase tracking-[0.14em] text-[#8a5a00] dark:text-[#f2c86b]"}>
          Pledge Confirmation
        </p>
        <label htmlFor="pledge-confirmed" className={publicView ? "mt-2 flex cursor-pointer gap-3 text-sm leading-relaxed text-gray-800" : "mt-2 flex cursor-pointer gap-3 text-sm leading-relaxed text-gray-800 dark:text-white/85"}>
          <input
            id="pledge-confirmed"
            type="checkbox"
            checked={values.confirmed}
            onChange={(event) => set("confirmed", event.target.checked)}
            aria-invalid={Boolean(errors.confirmed)}
            aria-describedby={errors.confirmed ? "pledge-confirmed-error" : undefined}
            className="mt-0.5 h-5 w-5 shrink-0 accent-[#87102C]"
          />
          <span>{PLEDGE_CONFIRMATION}</span>
        </label>
        {errors.confirmed && <p id="pledge-confirmed-error" className={`mt-2 ${errorClassFor(publicView)}`}>{errors.confirmed}</p>}
      </div>

      <div className="space-y-3 pb-2">
        <button
          type="submit"
          disabled={submit.isPending}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#87102C] px-6 text-base font-black text-white shadow-lg shadow-[#87102C]/25 transition hover:bg-[#6f0d24] disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#87102C]"
        >
          {submit.isPending && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
          {submit.isPending ? "Sending your pledge…" : existing ? "Update my pledge" : "Submit my pledge"}
        </button>
        {submit.isError && (
          <p role="alert" className={errorClassFor(publicView)}>
            {userMessageForError(submit.error, "Your pledge couldn't be sent. Check your connection and try again.")}
          </p>
        )}
      </div>
    </form>
  );
}
