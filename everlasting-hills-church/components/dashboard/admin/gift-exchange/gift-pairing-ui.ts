import { showToast } from "@/components/ui/toast/toast";
import type { GiftChangeResponse, GiftPairGroup } from "@/lib/api/gift-exchange-draw";

export const failed = (err: unknown) => showToast.error((err as { message?: string }).message ?? "Couldn't save that. Please try again.");
export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });

export const GROUP_LABEL: Record<GiftPairGroup, string> = {
  GIFT_ONLY: "Gift exchange only",
  PICNIC: "Gift exchange + picnic",
};

const btn = "inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold disabled:opacity-50";
export const btnOutline = `${btn} border border-gray-200 text-gray-700 hover:border-[#87102C]/40 hover:text-[#87102C] dark:border-white/15 dark:text-white/80 dark:hover:text-[#FFB3C1]`;
export const btnSolid = `${btn} bg-[#87102C] text-white hover:bg-[#6E0C24]`;

/** Every word typed appears in the name, in any order. */
export const matchesName = (name: string, query: string) =>
  query.toLowerCase().split(/\s+/).filter(Boolean).every((w) => name.toLowerCase().includes(w));

/** What changed, and who still needs telling. */
export function changeSummary({ changes, partnersEmailed }: Pick<GiftChangeResponse, "changes" | "partnersEmailed">): string {
  const done = changes.map((c) => `${c.giverName} now buys for ${c.receiverName}.`).join(" ");
  if (!partnersEmailed) return done;
  const missed = changes.filter((c) => !c.emailed).map((c) => c.giverName);
  if (missed.length === 0) return `${done} Emailed.`;
  return `${done} Could not email ${missed.join(", ")}, so please tell them.`;
}
