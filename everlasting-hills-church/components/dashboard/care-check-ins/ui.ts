// ── The check-in screens' design tokens ─────────────────────────────────────
// One neutral surface, one type scale and one accent (the church burgundy), so
// the dashboard card, the dialog, profiles and the Audit page read as one product.

/** A card. Hairline border, faint lift, no heavy colour. */
export const surface =
  "rounded-2xl border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_1px_3px_rgba(16,24,40,0.03)] dark:border-white/[0.08] dark:bg-[#141416] dark:shadow-none";

/** Hairline used for dividers inside a surface. */
export const hairline = "border-black/[0.06] dark:border-white/[0.07]";

/** Small caps label above a section or a figure. */
export const eyebrow = "text-[10.5px] font-semibold uppercase tracking-[0.14em] text-gray-400 dark:text-white/40";

/** Page and card titles. */
export const titleLg = "text-xl font-semibold tracking-[-0.01em] text-gray-950 dark:text-white sm:text-2xl";
export const titleSm = "text-[15px] font-semibold tracking-[-0.005em] text-gray-950 dark:text-white";

/** Running and supporting text. */
export const body = "text-sm leading-relaxed text-gray-600 dark:text-white/65";
export const meta = "text-xs text-gray-500 dark:text-white/45";

/** A large figure. */
export const figure = "text-[26px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-gray-950 dark:text-white";

/** The icon tile beside a card title. */
export const iconTile =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#9b1636] to-[#7a0e28] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_2px_rgba(135,16,44,0.35)]";

const btn =
  "inline-flex items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#87102C]/40 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 dark:focus-visible:ring-offset-[#141416]";

/** Main action: burgundy, with a soft inner highlight. */
export const btnPrimary = `${btn} h-10 px-4 bg-[#87102C] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_1px_2px_rgba(135,16,44,0.3)] hover:bg-[#760e27]`;

/** Secondary action: outlined, neutral. */
export const btnGhost = `${btn} h-10 px-4 border border-black/[0.08] bg-white text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-white/80 dark:hover:bg-white/[0.06]`;

/** A compact toolbar button (Refresh, Export). */
export const btnTool = `${btn} h-9 px-3 text-xs border border-black/[0.08] bg-white text-gray-600 hover:bg-gray-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-white/70 dark:hover:bg-white/[0.06]`;

/** Text inputs and selects. */
export const field =
  "h-10 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-sm text-gray-900 shadow-[0_1px_1px_rgba(16,24,40,0.03)] outline-none transition placeholder:text-gray-400 focus:border-[#87102C]/50 focus:ring-4 focus:ring-[#87102C]/10 dark:border-white/10 dark:bg-white/[0.03] dark:text-white dark:[color-scheme:dark]";

/** A loading placeholder block. */
export const skeleton = "animate-pulse rounded-xl bg-gray-100 dark:bg-white/[0.05]";
