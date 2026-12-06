"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Crown, Icon } from "@/components/icons";
import { useSessionReady } from "@/hooks";
import { useWrapped } from "@/lib/api/wrapped";

function isWrappedSeason() {
  const month = Number(new Intl.DateTimeFormat("en", { month: "numeric", timeZone: "Africa/Lagos" }).format(new Date()));
  return month === 12 || month === 1;
}

export default function WrappedHomeBanner() {
  const { user, ready } = useSessionReady();
  const signedIn = ready && !!user?.loggedIn;
  const { data } = useWrapped(signedIn);
  if (!isWrappedSeason() || (signedIn && !data?.open)) return null;

  const title = signedIn ? `Watch your ${data?.year} Wrapped` : "Sign in to watch your Wrapped";
  return (
    <section className="mx-auto my-6 w-[min(92%,1100px)] overflow-hidden rounded-3xl bg-gradient-to-r from-[#2A0410] via-[#87102C] to-[#C2185B] p-5 text-white shadow-xl sm:my-10 sm:p-8">
      <Link href="/dashboard/wrapped" aria-label={title} className="group flex items-center justify-between gap-5">
        <span className="flex min-w-0 items-center gap-4">
          <Image src="/logo.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-full bg-white/10 p-1" />
          <span>
            <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#FFD166]">
              <Icon icon={Crown} size={15} /> EHC Wrapped
            </span>
            <span className="mt-1 block font-display text-xl font-black sm:text-3xl">{title}</span>
            <span className="mt-1 block text-sm text-white/80">Celebrate your year in the house and in the Word.</span>
          </span>
        </span>
        <Icon icon={ArrowUpRight} size={24} className="shrink-0 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
      </Link>
    </section>
  );
}
