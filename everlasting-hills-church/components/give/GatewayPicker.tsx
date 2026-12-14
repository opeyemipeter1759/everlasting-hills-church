"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api/axios";

export interface Gateway {
  id: string;
  label: string;
}

/**
 * The payment gateways set up on the server (Paystack, Flutterwave, OPay), as
 * a choice when there is more than one. The first is chosen for the giver, so
 * with a single gateway nothing shows.
 */
export default function GatewayPicker({ value, onChange }: { value: Gateway | null; onChange: (g: Gateway | null) => void }) {
  const [gateways, setGateways] = useState<Gateway[]>([]);

  useEffect(() => {
    apiClient
      .get<Gateway[]>("/giving/providers")
      .then((res) => {
        setGateways(res.data ?? []);
        onChange(res.data?.[0] ?? null);
      })
      .catch(() => setGateways([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (gateways.length < 2) return null;
  return (
    <div>
      <p className="block text-[11px] uppercase tracking-wider font-bold text-white/40 mb-2">Pay with</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Pay with">
        {gateways.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => onChange(g)}
            aria-pressed={value?.id === g.id}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              value?.id === g.id ? "bg-church-accent text-church-dark" : "bg-white/[0.04] text-white/50 hover:bg-white/[0.08]"
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>
    </div>
  );
}
