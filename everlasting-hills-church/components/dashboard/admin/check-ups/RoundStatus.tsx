"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Lock, X } from "lucide-react";
import { showToast } from "@/components/ui/toast/toast";
import { useApproveCheckUps, useDiscardCheckUps, type CheckUpsAdminView } from "@/lib/api/check-ups";
import { GROUP_PLURAL, btnOutline, btnSolid, dayText, failed, monthText } from "@/components/dashboard/check-ups/labels";

interface Props {
  data: CheckUpsAdminView;
  unassigned: number;
  leadersUsed: number;
}

/** Where the round stands, and approving or discarding a draft. */
export function RoundStatus({ data, unassigned, leadersUsed }: Props) {
  const round = data.round!;
  const items = data.items ?? [];
  const approved = round.status === "APPROVED";
  const approve = useApproveCheckUps();
  const discard = useDiscardCheckUps();
  const [confirm, setConfirm] = useState<"approve" | "discard" | null>(null);
  const busy = approve.isPending || discard.isPending;

  return (
    <section
      className={`rounded-2xl border p-4 sm:p-5 ${
        approved ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/20 dark:bg-emerald-500/[0.06]" : "border-amber-200 bg-amber-50/60 dark:border-amber-500/20 dark:bg-amber-500/[0.06]"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-bold text-gray-900 dark:text-white">
            {approved ? <CheckCircle2 size={15} className="text-emerald-600" aria-hidden="true" /> : <AlertTriangle size={15} className="text-amber-600" aria-hidden="true" />}
            {monthText(round.month)}: {approved ? `approved ${dayText(round.approvedAt!)}` : "draft, leaders have not been told yet"}
          </p>
          <p className="mt-1 text-xs text-gray-600 dark:text-white/60">
            {round.groups.map((g) => GROUP_PLURAL[g]).join(", ")}
            {round.groups.includes("VISITOR") && ` (first-timers from the last ${round.visitorDays} days)`} · shuffled {dayText(round.createdAt)}
          </p>
          {!approved && data.inForce && (
            <p className="mt-1 text-xs text-gray-600 dark:text-white/60">
              Leaders still see the {monthText(data.inForce.month)} round ({data.inForce.count} people) until you approve this one.
            </p>
          )}
          {approved && (
            <p className="mt-1 text-xs text-gray-600 dark:text-white/60">
              Changing someone&apos;s leader now emails the new leader straight away.
            </p>
          )}
        </div>

        {!approved && (
          <div className="flex flex-wrap items-center gap-2">
            {confirm === null ? (
              <>
                <button type="button" className={btnOutline} disabled={busy} onClick={() => setConfirm("discard")}>
                  <X size={13} aria-hidden="true" /> Discard draft
                </button>
                <button type="button" className={btnSolid} disabled={busy || items.length === unassigned} onClick={() => setConfirm("approve")}>
                  <Lock size={13} aria-hidden="true" /> Approve &amp; email leaders
                </button>
              </>
            ) : (
              <>
                <p className="w-full text-sm font-semibold text-gray-900 dark:text-white sm:w-auto">
                  {confirm === "approve"
                    ? `Email ${leadersUsed} leader${leadersUsed === 1 ? "" : "s"} their lists?${unassigned ? ` ${unassigned} without a leader will be left out.` : ""}`
                    : "Throw this draft away?"}
                </p>
                <button
                  type="button"
                  className={btnSolid}
                  disabled={busy}
                  onClick={() =>
                    confirm === "approve"
                      ? approve.mutate(undefined, {
                          onSuccess: (res) => {
                            setConfirm(null);
                            showToast.success(`Approved. Emailing ${res.emailing ?? leadersUsed} leaders their lists.`);
                          },
                          onError: failed,
                        })
                      : discard.mutate(undefined, { onSuccess: () => { setConfirm(null); showToast.success("Draft discarded."); }, onError: failed })
                  }
                >
                  {busy && <Loader2 size={13} className="animate-spin" aria-hidden="true" />} {confirm === "approve" ? "Yes, approve" : "Yes, discard"}
                </button>
                <button type="button" className={btnOutline} disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
