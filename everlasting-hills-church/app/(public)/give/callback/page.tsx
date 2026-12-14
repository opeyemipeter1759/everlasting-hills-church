"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle, CircleNotch, House, Icon, XCircle } from "@/components/icons";
import { apiClient } from "@/lib/api/axios";

type Status = "verifying" | "success" | "failed";

function CallbackInner() {
  const params = useSearchParams();
  const reference = params.get("reference") ?? params.get("trxref") ?? params.get("tx_ref");
  const [purpose, setPurpose] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("verifying");

  useEffect(() => {
    if (!reference) {
      setStatus("failed");
      return;
    }
    let active = true;
    (async () => {
      // Some gateways still say "pending" for a few seconds after sending the giver back: ask again before deciding.
      for (let attempt = 0; attempt < 6 && active; attempt += 1) {
        try {
          const res = await apiClient.get<{ status: string; purpose?: string }>(
            `/giving/verify/${encodeURIComponent(reference)}`,
          );
          if (!active) return;
          setPurpose(res.data?.purpose ?? null);
          if (res.data?.status !== "pending") {
            setStatus(res.data?.status === "success" ? "success" : "failed");
            return;
          }
        } catch {
          if (active) setStatus("failed");
          return;
        }
        await new Promise((r) => setTimeout(r, 3000));
      }
      if (active) setStatus("failed");
    })();
    return () => {
      active = false;
    };
  }, [reference]);

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-church-dark px-5 text-center text-white">
      <div className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute right-[-10%] top-[-20%] h-[60%] w-[60%] rounded-full bg-[#87102C]/15 blur-[140px]" />
      </div>

      <div className="relative z-10 max-w-md">
        {status === "verifying" && (
          <>
            <Icon icon={CircleNotch} size={48} className="mx-auto mb-6 animate-spin text-church-accent" />
            <h1 className="text-2xl font-bold">Confirming your gift...</h1>
            <p className="mt-3 text-white/55">This will only take a moment.</p>
          </>
        )}

        {status === "success" && (
          <>
            <Icon icon={CheckCircle} size={56} className="mx-auto mb-6 text-emerald-400" />
            <h1 className="text-balance text-3xl font-bold">Thank you for your gift</h1>
            <p className="mx-auto mt-4 max-w-sm text-white/55">
              Your gift was received successfully. A receipt is on its way to your
              email. May the Lord bless you abundantly.
            </p>
          </>
        )}

        {status === "failed" && (
          <>
            <Icon icon={XCircle} size={56} className="mx-auto mb-6 text-[#e8768a]" />
            <h1 className="text-balance text-3xl font-bold">We could not confirm that</h1>
            <p className="mx-auto mt-4 max-w-sm text-white/55">
              Your payment may not have completed. If you were charged, please
              contact us and we will sort it out right away.
            </p>
          </>
        )}

        {status !== "verifying" && (
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl bg-[#87102C] px-7 py-3.5 text-sm font-semibold transition-all hover:-translate-y-0.5 hover:bg-[#6E0C24]"
            >
              <Icon icon={House} size={16} />
              Back Home
            </Link>
            <Link
              href={purpose === "leader-pledge" ? "/dashboard" : "/give"}
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-7 py-3.5 text-sm font-semibold transition-colors hover:bg-white/5"
            >
              {purpose === "leader-pledge" ? "Back to my dashboard" : "Give Again"}
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}

export default function GiveCallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackInner />
    </Suspense>
  );
}
