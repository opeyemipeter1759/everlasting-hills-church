"use client";

import { useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWrapped } from "@/lib/api/wrapped";
import { WrappedStory } from "./WrappedStory";

/** /dashboard/wrapped: the story while Wrapped is open, otherwise when it opens. */
export function WrappedPage() {
  const router = useRouter();
  const { data, isLoading, isError } = useWrapped();
  const close = useCallback(() => router.push("/dashboard"), [router]);

  if (isLoading) return <p className="p-6 text-center text-sm text-[#8a7e80]">Loading your year…</p>;
  if (isError || !data) return <p className="p-6 text-center text-sm text-[#8a7e80]">We couldn&apos;t load your Wrapped. Please try again.</p>;
  if (!data.open) {
    return (
      <div className="mx-auto max-w-md space-y-3 p-6 text-center">
        <h1 className="text-xl font-bold text-[#111] dark:text-white">Wrapped opens on 1 December</h1>
        <p className="text-sm text-[#8a7e80] dark:text-white/55">Come back then to see your year at Everlasting Hills.</p>
        <Link href="/dashboard" className="inline-block text-sm font-semibold text-[#87102C] hover:underline dark:text-[#FFB3C1]">Back to dashboard</Link>
      </div>
    );
  }
  return <WrappedStory data={data} onClose={close} />;
}
