export const field =
  "block min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-base text-gray-900 outline-none transition focus:border-[#87102C] focus:ring-2 focus:ring-[#87102C]/20 dark:border-white/15 dark:bg-white/5 dark:text-white";
export const label = "block text-sm font-semibold text-gray-800 dark:text-white/90";

/** Naira typed with commas or spaces ("250,000") → 250000. */
export function parseNaira(raw: string): number | null {
  const digits = raw.replace(/[\s,₦]/g, "");
  if (!/^\d+$/.test(digits)) return null;
  const n = Number(digits);
  return n >= 1 ? n : null;
}

export function NairaInput({ id, label: text, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className={label}>{text}</label>
      <div className="relative mt-1.5">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-gray-500">₦</span>
        <input id={id} inputMode="numeric" autoComplete="off" placeholder="50,000" value={value} onChange={(e) => onChange(e.target.value)} className={`${field} pl-8 text-lg font-bold tabular-nums`} />
      </div>
    </div>
  );
}
