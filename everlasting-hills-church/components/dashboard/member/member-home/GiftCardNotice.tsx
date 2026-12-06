import { bodyText } from "./tokens";

/** Why a member can't sign up: their entry was rejected, or the pairs are confirmed and sign-ups have closed. */
export function GiftCardNotice({ kind, reason }: { kind: "rejected" | "closed"; reason: string | null }) {
  if (kind === "closed") {
    return <p className={bodyText}>Gift partners have been confirmed, so sign-ups are closed. Speak to a church admin if you&apos;d still like to join.</p>;
  }
  return (
    <p className="rounded-xl border border-[#E7CDD3] bg-[#FFF5F7] px-4 py-3 text-sm text-[#4a4244] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/75">
      Your sign-up wasn&apos;t accepted this time{reason ? `: ${reason}` : "."} Please speak to a church admin if you have questions.
    </p>
  );
}
