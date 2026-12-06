"use client";

import Link from "next/link";
import { Award } from "lucide-react";
import { useWrapped } from "@/lib/api/wrapped";

/** On the member dashboard from 1 December to 31 January: opens the member's Wrapped. */
export function WrappedDashboardCard() {
  const { data } = useWrapped();
  if (!data?.open) return null;
  return (
    <Link href="/dashboard/wrapped"
      className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-[#4A0818] via-[#87102C] to-[#C2185B] p-5 text-white shadow-sm transition hover:shadow-md">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15">
        <Award size={22} aria-hidden="true" />
      </span>
      <span>
        <span className="block text-lg font-bold">Your {data.year} Wrapped is here</span>
        <span className="block text-sm text-white/80">Your year in the house and in the Word, and this year&apos;s winners.</span>
      </span>
    </Link>
  );
}
