"use client";

import Link from "next/link";
import { Award, Play } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useWrapped } from "@/lib/api/wrapped";

/** On the member dashboard from 1 December to 31 January: opens the member's Wrapped. */
export function WrappedDashboardCard() {
  const { data } = useWrapped();
  const still = useReducedMotion();
  if (!data?.open) return null;
  return (
    <Link href="/dashboard/wrapped"
      className="group relative block overflow-hidden rounded-2xl p-5 text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-xl"
      style={{ background: "linear-gradient(135deg,#2A0410 0%,#87102C 45%,#F72585 100%)" }}>
      <motion.span aria-hidden="true" className="absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[#FFB703]/50 blur-2xl"
        animate={still ? undefined : { x: [0, -20, 0], y: [0, 15, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }} />
      <motion.span aria-hidden="true" className="absolute -bottom-14 left-6 h-36 w-36 rounded-full bg-[#7B2CBF]/60 blur-2xl"
        animate={still ? undefined : { x: [0, 25, 0] }} transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }} />
      <span aria-hidden="true" className="absolute -right-4 bottom-0 font-display text-7xl font-black leading-none text-transparent [-webkit-text-stroke:1.5px_rgba(255,255,255,0.25)]">
        {data.year}
      </span>
      <span className="relative flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20 backdrop-blur">
          <Award size={22} aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block text-lg font-bold">Your {data.year} Wrapped is here</span>
          <span className="block text-sm text-white/85">Your year in the house and in the Word, and this year&apos;s winners.</span>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#87102C] transition group-hover:scale-105">
            <Play size={12} fill="currentColor" aria-hidden="true" /> Watch now
          </span>
        </span>
      </span>
    </Link>
  );
}
