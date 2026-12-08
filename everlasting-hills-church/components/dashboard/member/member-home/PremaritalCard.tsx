"use client";

import Link from "next/link";
import { HeartHandshake } from "lucide-react";
import { useMarriageAccess } from "@/lib/api/premarital";
import { card, cardTitle, hdrBdr, iconBg, iconCl, kicker, linkCl, muted } from "./tokens";

/**
 * A member's own pre-marital counselling, on their dashboard home: shown only
 * to someone whose sign-in is on an application, and opening their couple
 * dashboard (documents, letters, sessions). Same rule as the sidebar item.
 */
export function PremaritalCard() {
  const { data } = useMarriageAccess();
  if (!data?.couple) return null;

  return (
    <section className={card} aria-label="Pre-marital counselling">
      <div className={`flex items-center gap-3 px-5 py-4 ${hdrBdr}`}>
        <span className={iconBg}>
          <HeartHandshake size={15} className={iconCl} aria-hidden="true" />
        </span>
        <div>
          <p className={kicker}>Pre-marital</p>
          <h3 className={cardTitle}>Your counselling</h3>
        </div>
      </div>
      <div className="flex flex-col gap-1.5 px-5 py-5">
        <p className={muted}>Your sessions, your letters to download, and the documents to upload.</p>
        <Link href="/dashboard/pre-marital" className={linkCl}>
          Open pre-marital counselling →
        </Link>
      </div>
    </section>
  );
}
