"use client";

import { Loader2, Trash2 } from "lucide-react";
import { MemberAvatar } from "@/components/ui/display/MemberAvatar";
import { showToast } from "@/components/ui/toast/toast";
import { useRemoveCheckUp, useSetCheckUpLeader, type CheckUpAssignment, type CheckUpLeader } from "@/lib/api/check-ups";
import { FeedbackBadge, GENDER_LABEL, GROUP_CHIP, GROUP_LABEL, failed, field } from "@/components/dashboard/check-ups/labels";

/** One person in the round: their leader (same gender only), feedback, and taking them out. */
export function CheckUpRow({ item, leaders, approved }: { item: CheckUpAssignment; leaders: CheckUpLeader[]; approved: boolean }) {
  const setLeader = useSetCheckUpLeader();
  const remove = useRemoveCheckUp();
  const p = item.person;
  // Only leaders of the person's gender; anyone if theirs is not on record.
  const choices = leaders.filter((l) => (item.gender ? l.gender === item.gender : !!l.gender));
  const current = item.leader && !choices.some((l) => l.id === item.leader!.id) ? [item.leader] : [];

  return (
    <tr className={!item.leader ? "bg-amber-50/40 dark:bg-amber-500/[0.04]" : undefined}>
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <MemberAvatar name={p?.name ?? "?"} photoUrl={p?.photoUrl ?? null} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-gray-900 dark:text-white">{p?.name ?? "Removed"}</p>
            <p className="truncate text-xs text-gray-500 dark:text-white/45">
              {[item.gender ? GENDER_LABEL[item.gender] : "Gender not on record", p?.phone].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
      </td>
      <td className="px-3 py-3">
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${GROUP_CHIP[item.category]}`}>{GROUP_LABEL[item.category]}</span>
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center gap-2">
          <select
            value={item.leader?.id ?? ""}
            disabled={setLeader.isPending}
            onChange={(e) =>
              setLeader.mutate(
                { id: item.id, leaderId: e.target.value || null },
                {
                  onSuccess: () =>
                    showToast.success(
                      e.target.value
                        ? `${p?.name ?? "They"} moved${approved ? "; the new leader has been emailed" : ""}.`
                        : `${p?.name ?? "They"} no longer has a leader.`,
                    ),
                  onError: failed,
                },
              )
            }
            className={`${field} max-w-[220px]`}
            aria-label={`Leader for ${p?.name ?? "this person"}`}
          >
            <option value="">Not assigned</option>
            {[...current, ...choices].map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          {setLeader.isPending && <Loader2 size={14} className="animate-spin text-gray-400" aria-label="Saving" />}
        </div>
      </td>
      <td className="px-3 py-3">
        {item.leader ? <FeedbackBadge feedback={item.feedback} approved={approved} /> : <span className="text-xs text-gray-400">—</span>}
        {approved && item.feedback.lastNote && (
          <p className="mt-1 line-clamp-2 max-w-[280px] text-xs text-gray-600 dark:text-white/55" title={item.feedback.lastNote}>
            {item.feedback.lastNote}
          </p>
        )}
      </td>
      <td className="px-3 py-3 text-right">
        <button
          type="button"
          disabled={remove.isPending}
          onClick={() => remove.mutate(item.id, { onSuccess: () => showToast.success(`${p?.name ?? "They"} taken out of this round.`), onError: failed })}
          className="rounded-lg p-2 text-gray-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/10"
          title="Take out of this round"
          aria-label={`Take ${p?.name ?? "this person"} out of this round`}
        >
          <Trash2 size={14} aria-hidden="true" />
        </button>
      </td>
    </tr>
  );
}
