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

/** A row of large radio buttons, for a short choice like Monthly or Once, or Yes or No. */
export function Choice<T extends string>({
  name, legend, value, options, error, publicView, onChange,
}: {
  name: string;
  legend: string;
  value: T | "";
  options: { value: T; label: string; hint?: string }[];
  error?: string;
  publicView: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="space-y-2" aria-describedby={error ? `${name}-error` : undefined}>
      <legend className={labelClassFor(publicView)}>
        {legend} <span className={requiredClassFor(publicView)} aria-hidden="true">*</span>
      </legend>
      <div className={`grid gap-2 ${options.some((o) => o.hint) ? "sm:grid-cols-2" : "grid-cols-2 sm:flex"}`}>
        {options.map((option, index) => (
          <label
            key={option.value}
            className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition sm:px-5 ${
              value === option.value
                ? publicView
                  ? "border-[#87102C] bg-[#FFF4F6] text-[#5c0a1e]"
                  : "border-[#87102C] bg-[#FFF4F6] text-[#5c0a1e] dark:border-rose-300/60 dark:bg-[#87102C]/20 dark:text-white"
                : publicView
                  ? "border-gray-300 text-gray-700 hover:border-gray-400"
                  : "border-gray-300 text-gray-700 hover:border-gray-400 dark:border-white/15 dark:text-white/80"
            }`}
          >
            <input
              id={index === 0 ? name : undefined}
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="h-4 w-4 shrink-0 accent-[#87102C]"
            />
            <span>
              <span className="block font-semibold">{option.label}</span>
              {option.hint && <span className={publicView ? "block text-xs font-normal text-gray-500" : "block text-xs font-normal text-gray-500 dark:text-white/55"}>{option.hint}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && <p id={`${name}-error`} className={errorClassFor(publicView)}>{error}</p>}
    </fieldset>
  );
}

/** A naira amount typed as digits and shown grouped: 50000 reads as 50,000. */
export function NairaInput({
  id, value, error, publicView, describedBy, onChange,
}: {
  id: string;
  value: string;
  error?: string;
  publicView: boolean;
  describedBy?: string;
  onChange: (digits: string) => void;
}) {
  return (
    <div className="relative">
      <span className={publicView ? "pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-base font-bold text-gray-500" : "pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-base font-bold text-gray-500 dark:text-white/50"}>
        ₦
      </span>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={grouped(value)}
        onChange={(event) => onChange(digitsOnly(event.target.value))}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`${inputClassFor(publicView)} ${borderFor(error, publicView)} pl-8 text-lg font-bold tabular-nums`}
      />
    </div>
  );
}
