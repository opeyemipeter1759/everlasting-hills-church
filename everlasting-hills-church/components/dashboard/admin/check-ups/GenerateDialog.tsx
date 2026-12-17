"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Shuffle } from "lucide-react";
import Modal from "@/components/ui/overlay/Modal";
import { MemberAvatar } from "@/components/ui/display/MemberAvatar";
import { showToast } from "@/components/ui/toast/toast";
import { useGenerateCheckUps, type CheckUpGroup, type CheckUpLeader } from "@/lib/api/check-ups";
import { GENDER_LABEL, GROUP_HINT, GROUP_PLURAL, btnOutline, btnSolid, failed } from "@/components/dashboard/check-ups/labels";

const GROUPS: CheckUpGroup[] = ["MEMBER", "WORKER", "VISITOR"];
const VISITOR_WINDOWS = [30, 60, 90, 180, 365];

interface Props {
  open: boolean;
  onClose: () => void;
  leaders: CheckUpLeader[];
  /** A draft is under review and will be replaced. */
  replacesDraft: boolean;
}

/** Choose who to check up on and which leaders take part, then shuffle. */
export function GenerateDialog({ open, onClose, leaders, replacesDraft }: Props) {
  const generate = useGenerateCheckUps();
  const [groups, setGroups] = useState<Set<CheckUpGroup>>(new Set(GROUPS));
  const [visitorDays, setVisitorDays] = useState(90);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (open) generate.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const byGender = useMemo(
    () => ({
      MALE: leaders.filter((l) => l.gender === "MALE"),
      FEMALE: leaders.filter((l) => l.gender === "FEMALE"),
      none: leaders.filter((l) => !l.gender),
    }),
    [leaders],
  );
  const taking = (list: CheckUpLeader[]) => list.filter((l) => !excluded.has(l.id)).length;

  const toggle = <T,>(set: Set<T>, v: T) => {
    const next = new Set(set);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    return next;
  };

  const submit = () =>
    generate.mutate(
      { groups: GROUPS.filter((g) => groups.has(g)), visitorDays, excludeLeaderIds: Array.from(excluded) },
      {
        onSuccess: (res) => {
          const n = res.items?.length ?? 0;
          showToast.success(`Shuffled ${n} ${n === 1 ? "person" : "people"}. Review the draft, then approve it.`);
          onClose();
        },
        onError: failed,
      },
    );

  return (
    <Modal open={open} onClose={onClose} maxWidth="lg" title="Shuffle leaders" description="Men are matched with male leaders, women with female leaders. Nothing is sent until you approve.">
      <div className="space-y-6">
        <fieldset>
          <legend className="text-sm font-bold text-gray-900 dark:text-white">Who should be checked up on?</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {GROUPS.map((g) => (
              <label
                key={g}
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition ${
                  groups.has(g) ? "border-[#87102C]/50 bg-[#87102C]/[0.04] dark:bg-[#87102C]/15" : "border-gray-200 dark:border-white/10"
                }`}
              >
                <input type="checkbox" className="mt-0.5 accent-[#87102C]" checked={groups.has(g)} onChange={() => setGroups((s) => toggle(s, g))} />
                <span>
                  <span className="block font-semibold text-gray-900 dark:text-white">{GROUP_PLURAL[g]}</span>
                  <span className="block text-xs text-gray-500 dark:text-white/50">{GROUP_HINT[g]}</span>
                </span>
              </label>
            ))}
          </div>
          {groups.has("VISITOR") && (
            <label className="mt-3 flex flex-wrap items-center gap-2 text-sm text-gray-700 dark:text-white/75">
              First-timers who came in the last
              <select
                value={visitorDays}
                onChange={(e) => setVisitorDays(Number(e.target.value))}
                className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-sm dark:border-white/15 dark:bg-white/5"
              >
                {VISITOR_WINDOWS.map((d) => <option key={d} value={d}>{d} days</option>)}
              </select>
            </label>
          )}
          <p className="mt-2 text-xs text-gray-500 dark:text-white/45">Leaders are never in the list themselves: they are the ones checking up.</p>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-bold text-gray-900 dark:text-white">Leaders taking part</legend>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-white/50">
            {taking(byGender.MALE)} male and {taking(byGender.FEMALE)} female leaders. Untick anyone who should sit this round out.
          </p>
          <div className="mt-2 max-h-72 space-y-3 overflow-y-auto rounded-xl border border-gray-100 p-2 dark:border-white/[0.06]">
            {(["MALE", "FEMALE"] as const).map((g) => (
              <div key={g}>
                <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-white/40">{GENDER_LABEL[g]} leaders</p>
                {byGender[g].length === 0 ? (
                  <p className="px-1 text-xs text-amber-700 dark:text-amber-300">None: {g === "MALE" ? "men" : "women"} will be left unassigned.</p>
                ) : (
                  <div className="grid gap-1 sm:grid-cols-2">
                    {byGender[g].map((l) => (
                      <label key={l.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-sm hover:bg-gray-50 dark:hover:bg-white/[0.04]">
                        <input type="checkbox" className="accent-[#87102C]" checked={!excluded.has(l.id)} onChange={() => setExcluded((s) => toggle(s, l.id))} />
                        <MemberAvatar name={l.name} photoUrl={l.photoUrl} size="xs" />
                        <span className="truncate text-gray-800 dark:text-white/85">{l.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {byGender.none.length > 0 && (
              <div>
                <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-white/40">No gender on record</p>
                <p className="px-1 text-xs text-gray-500 dark:text-white/50">
                  {byGender.none.map((l) => l.name).join(", ")}. They can&apos;t be matched until their gender is added on their profile.
                </p>
              </div>
            )}
          </div>
        </fieldset>

        {replacesDraft && (
          <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            This replaces the draft you are reviewing, and any changes you made to it.
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" className={btnOutline} onClick={onClose} disabled={generate.isPending}>Cancel</button>
          <button type="button" className={btnSolid} onClick={submit} disabled={generate.isPending || groups.size === 0}>
            {generate.isPending ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Shuffle size={13} aria-hidden="true" />} Shuffle
          </button>
        </div>
      </div>
    </Modal>
  );
}
