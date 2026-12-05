"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Gift, Hourglass } from "lucide-react";
import type { GiftExchangeMe } from "@/lib/api/gift-exchange";
import { metaText } from "./tokens";

const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

/**
 * After the countdown: "pairing in progress" while admins review, then who the member buys for.
 * Renders nothing before the countdown ends.
 */
export function GiftPartnerReveal({ pairing, buyingFor }: Pick<GiftExchangeMe, "pairing" | "buyingFor">) {
  const still = useReducedMotion() ?? false;
  if (!pairing) return null;

  if (pairing === "PENDING") {
    return (
      <div role="status" className="flex items-center gap-3 rounded-xl border border-[#E7CDD3] bg-[#FFF5F7] px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
        <Hourglass size={18} className="shrink-0 text-[#87102C] dark:text-[#FFB3C1]" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-[#111] dark:text-white">Gift partners are being matched</p>
          <p className={metaText}>Check back soon. Your partner appears here once the church admin confirms the pairs.</p>
        </div>
      </div>
    );
  }

  if (!buyingFor) {
    return (
      <p role="status" className="rounded-xl border border-[#E7CDD3] px-4 py-3 text-sm text-[#4a4244] dark:border-white/10 dark:text-white/75">
        You weren&apos;t matched with a gift partner this time. Please speak to a church admin.
      </p>
    );
  }

  return (
    <motion.div
      role="status"
      className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 dark:border-emerald-500/25 dark:bg-emerald-500/10"
      initial={still ? false : { opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 18 }}
    >
      {buyingFor.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={buyingFor.photoUrl} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
      ) : (
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#87102C]/10 text-sm font-bold text-[#87102C] dark:bg-[#87102C]/25 dark:text-[#FFB3C1]">
          {initials(buyingFor.name)}
        </span>
      )}
      <div className="min-w-0">
        <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
          <Gift size={12} aria-hidden="true" /> You&apos;re buying a gift for
        </p>
        <p className="truncate text-base font-bold text-[#111] dark:text-white">{buyingFor.name}</p>
      </div>
    </motion.div>
  );
}
