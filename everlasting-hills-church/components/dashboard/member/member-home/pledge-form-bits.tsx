import type { ReactNode } from "react";

/** Inputs, labels and the naira field shared by the Financial Pledge Form. */

export const digitsOnly = (value: string) => value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 11);
export const grouped = (digits: string) => (digits ? Number(digits).toLocaleString("en-NG") : "");

export const inputClassFor = (publicView: boolean) =>
  publicView
    ? "block min-h-12 w-full rounded-xl border bg-white px-3.5 text-base text-gray-900 outline-none transition focus:border-[#87102C] focus:ring-2 focus:ring-[#87102C]/20"
    : "block min-h-12 w-full rounded-xl border bg-white px-3.5 text-base text-gray-900 outline-none transition focus:border-[#87102C] focus:ring-2 focus:ring-[#87102C]/20 dark:bg-white/5 dark:text-white";
export const borderFor = (error: string | undefined, publicView: boolean) =>
  error
    ? publicView ? "border-red-400" : "border-red-400 dark:border-red-400/70"
    : publicView ? "border-gray-300" : "border-gray-300 dark:border-white/15";
export const labelClassFor = (publicView: boolean) =>
  publicView
    ? "block text-sm font-semibold text-gray-800"
    : "block text-sm font-semibold text-gray-800 dark:text-white/90";
export const requiredClassFor = (publicView: boolean) =>
  publicView ? "text-[#87102C]" : "text-[#87102C] dark:text-rose-300";
export const errorClassFor = (publicView: boolean) =>
  publicView
    ? "text-sm font-medium text-red-600"
    : "text-sm font-medium text-red-600 dark:text-red-300";

export function Field({
  id,
  label,
  hint,
  error,
  publicView,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  publicView: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={labelClassFor(publicView)}>
        {label} <span className={requiredClassFor(publicView)} aria-hidden="true">*</span>
      </label>
      {hint && (
        <p id={`${id}-hint`} className={publicView ? "text-xs text-gray-500" : "text-xs text-gray-500 dark:text-white/50"}>
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} className={errorClassFor(publicView)}>
          {error}
        </p>
      )}
    </div>
  );
}

/** "2027-03" for a "YYYY-MM-DD" day. */
const monthOf = (day: string) => day.slice(0, 7);

/** How many monthly gifts from this month to the month of `until`, both counted. */
export function monthsUntil(today: string, until: string): number {
  const [y1, m1] = monthOf(today).split("-").map(Number);
  const [y2, m2] = monthOf(until).split("-").map(Number);
  return Math.max((y2 - y1) * 12 + (m2 - m1) + 1, 0);
}
