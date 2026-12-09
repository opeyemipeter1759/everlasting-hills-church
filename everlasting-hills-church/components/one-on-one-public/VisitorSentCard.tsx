import { EnvelopeSimpleOpen, Icon } from "@/components/icons";
import PrepareGuide from "./PrepareGuide";

/** After a visitor sends a request: check your email to confirm, and start preparing while you wait. */
export default function VisitorSentCard({ email, pastor }: { email: string; pastor: string }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <div className="flex flex-col items-start gap-4 rounded-2xl border border-[#E7CDD3]/60 bg-white p-8 dark:border-white/[0.09] dark:bg-white/[0.05]">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFE8ED] text-[#87102C] dark:bg-[#87102C]/25 dark:text-[#FFB3C1]">
          <Icon icon={EnvelopeSimpleOpen} size={22} />
        </span>
        <h2 className="font-serif text-3xl font-bold text-[#111] dark:text-white">Check your email</h2>
        <p className="text-[15px] text-[#3B2A2E] dark:text-white/80">
          We’ve sent a link to <strong className="break-all">{email}</strong>. Tap it within 30 minutes to confirm your request, and it will reach {pastor}. If it
          doesn’t arrive in a few minutes, check your spam folder.
        </p>
        <p className="text-sm text-[#7A6A6F] dark:text-white/55">The same link lets you see, change or withdraw your request later, so keep the email.</p>
      </div>
      <PrepareGuide pastor={pastor} />
    </div>
  );
}
