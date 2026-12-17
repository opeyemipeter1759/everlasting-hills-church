"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api/request";

export interface Gateway {
  id: string;
  label: string;
}

/** The payment gateways switched on at the server (Paystack, Flutterwave, OPay). Null while loading. */
export function useGateways() {
  const [gateways, setGateways] = useState<Gateway[] | null>(null);
  useEffect(() => {
    api.get<Gateway[]>("/giving/providers").then((g) => setGateways(g ?? []), () => setGateways([]));
  }, []);
  return gateways;
}

/** A choice of gateway, shown only when more than one is switched on. */
export default function GatewayPicker({ gateways, value, onChange }: { gateways: Gateway[]; value: Gateway | null; onChange: (g: Gateway) => void }) {
  if (gateways.length < 2) return null;
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#8a7e80]">Pay with</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Pay with">
        {gateways.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => onChange(g)}
            aria-pressed={value?.id === g.id}
            className={`min-h-11 rounded-full px-5 text-sm font-bold transition-colors ${
              value?.id === g.id ? "bg-[#87102C] text-white" : "border border-[#E7CDD3] bg-white text-[#5b4a4e] hover:border-[#87102C]"
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>
    </div>
  );
}
