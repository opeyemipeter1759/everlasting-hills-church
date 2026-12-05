import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { GiftDraw } from "@/lib/api/gift-exchange-draw";

export function StatusBadge({ approved }: { approved: boolean }) {
  return approved ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
      <CheckCircle2 size={12} aria-hidden="true" /> Approved: members can see their partner
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
      Waiting for your approval
    </span>
  );
}

/** Who signed up or left since the draw was made: reshuffling brings the pairs up to date. */
export function GiftDrawChanges({ draw }: { draw: GiftDraw }) {
  if (draw.notInDraw.length === 0 && draw.noLongerIn.length === 0) return null;
  const names = (list: { name: string }[]) => list.map((m) => m.name).join(", ");
  return (
    <div role="status" className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="space-y-1">
        {draw.notInDraw.length > 0 && <p><strong>Not paired:</strong> {names(draw.notInDraw)}. They signed up after the draw or are alone in their group.</p>}
        {draw.noLongerIn.length > 0 && <p><strong>No longer taking part:</strong> {names(draw.noLongerIn)}.</p>}
        {draw.status === "DRAFT" && <p>Reshuffle the group to bring the pairs up to date.</p>}
      </div>
    </div>
  );
}
