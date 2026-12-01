"use client";

import { eyebrow } from "./ui";

/** A labelled group in the check-in form, with an optional hint and error. */
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className={`${eyebrow} !text-gray-500 dark:!text-white/50`}>{label}</span>
        {hint && <span className="text-[11px] tabular-nums text-gray-400 dark:text-white/35">{hint}</span>}
      </div>
      {children}
      {error && <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}

/** A toggle chip. Selected: a burgundy outline and tint, not a heavy fill. */
export function Pill({
  active,
  onClick,
  className = "",
  children,
}: {
  active: boolean;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-xl border font-medium transition ${
        active
          ? "border-[#87102C]/60 bg-[#87102C]/[0.06] text-[#87102C] shadow-[0_0_0_1px_rgba(135,16,44,0.35)] dark:border-[#FFB3C1]/40 dark:bg-[#87102C]/25 dark:text-[#FFB3C1]"
          : "border-black/[0.08] bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:bg-white/[0.02] dark:text-white/65 dark:hover:bg-white/[0.05]"
      } ${className}`}
    >
      {children}
    </button>
  );
}
