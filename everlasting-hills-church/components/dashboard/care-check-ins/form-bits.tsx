"use client";

/** A labelled group in the check-in form, with an optional hint and error. */
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-gray-700 dark:text-white/70">{label}</span>
        {hint && <span className="text-[11px] text-gray-400 dark:text-white/35">{hint}</span>}
      </div>
      {children}
      {error && <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}

/** A toggle chip: the selected one is filled with the church colour. */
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
      className={`inline-flex items-center justify-center gap-1 rounded-xl border font-semibold transition ${
        active
          ? "border-[#87102C] bg-[#87102C] text-white shadow-sm"
          : "border-gray-200 bg-white text-gray-600 hover:border-[#87102C]/40 hover:text-[#87102C] dark:border-white/10 dark:bg-white/[0.03] dark:text-white/70 dark:hover:text-[#FFB3C1]"
      } ${className}`}
    >
      {children}
    </button>
  );
}
