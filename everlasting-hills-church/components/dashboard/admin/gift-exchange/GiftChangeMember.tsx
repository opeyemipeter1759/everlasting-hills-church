"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useDebounced } from "@/components/dashboard/follow-up/MasterListToolbar";
import { showToast } from "@/components/ui/toast/toast";
import { useChangeGiftMember, useGiftCandidates, useGiftEmailStatus, type GiftDraw, type GiftMemberChange } from "@/lib/api/gift-exchange-draw";
import GiftChangePreview from "./GiftChangePreview";
import GiftMemberSearch, { type GiftPerson } from "./GiftMemberSearch";
import { GROUP_LABEL, btnOutline, btnSolid, changeSummary, failed, matchesName } from "./gift-pairing-ui";

type Action = GiftMemberChange["action"];

/** Changes one member in the approved pairs: remove them, replace them, or move them to the other group. */
export default function GiftChangeMember({ groups }: { groups: GiftDraw["groups"] }) {
  const change = useChangeGiftMember();
  const { data: emails } = useGiftEmailStatus();
  const [query, setQuery] = useState("");
  const [member, setMember] = useState<GiftPerson | null>(null);
  const [action, setAction] = useState<Action>("remove");
  const [newQuery, setNewQuery] = useState("");
  const [replacement, setReplacement] = useState<GiftPerson | null>(null);
  const settled = useDebounced(newQuery).trim();
  const found = useGiftCandidates(action === "replace" ? settled : "");

  const people = groups
    .flatMap((g) => g.pairs.map((p) => ({ id: p.giverId, name: p.giverName, note: GROUP_LABEL[g.group] })))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (people.length === 0) return null;

  const pick = (p: GiftPerson | null) => { setMember(p); setAction("remove"); setReplacement(null); setNewQuery(""); setQuery(""); };
  const matches = query.trim() ? people.filter((p) => matchesName(p.name, query)) : [];
  const from = member && groups.find((g) => g.pairs.some((p) => p.giverId === member.id));
  const to = groups.find((g) => g.group !== from?.group);
  // Leaving a circle of two would strand the other person; replacing them is fine.
  const canLeave = !!from && from.pairs.length > 2;
  const blocked: Record<Action, boolean> = { remove: !canLeave, replace: false, move: !canLeave || !to?.pairs.length };
  const ready = !!member && !!from && !blocked[action] && (action !== "replace" || !!replacement);
  const labels: Record<Action, string> = { remove: "Remove", replace: "Replace", move: to ? `Move to ${GROUP_LABEL[to.group].toLowerCase()}` : "Move" };

  const submit = () => {
    if (!member || !to) return;
    const body: GiftMemberChange =
      action === "replace" ? { action, memberId: member.id, replacementId: replacement!.id }
      : action === "move" ? { action, memberId: member.id, group: to.group }
      : { action, memberId: member.id };
    change.mutate(body, { onSuccess: (res) => { pick(null); showToast.success(changeSummary(res)); }, onError: failed });
  };

  return (
    <div className="space-y-3 rounded-xl bg-gray-50 p-4 dark:bg-white/[0.04]">
      <h3 className="text-sm font-bold text-[#111] dark:text-white">Change someone in the pairs</h3>
      <GiftMemberSearch label="Member" query={query} onQuery={setQuery} results={matches} picked={member} onPick={pick} disabled={change.isPending}
        status={query.trim() && matches.length === 0 ? "Nobody in the pairs matches that name." : null} />

      {member && from && (
        <>
          <fieldset disabled={change.isPending} className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-[#111] dark:text-white">
            <legend className="mb-1 text-xs font-semibold text-gray-600 dark:text-white/65">What to do</legend>
            {(["remove", "replace", "move"] as const).map((a) => (
              <label key={a} className={`inline-flex items-center gap-2 ${blocked[a] ? "opacity-50" : ""}`}>
                <input type="radio" name="gift-change" checked={action === a} disabled={blocked[a]} onChange={() => setAction(a)} className="accent-[#87102C]" />
                {labels[a]}
              </label>
            ))}
          </fieldset>
          {!canLeave && <p className="text-xs text-gray-600 dark:text-white/65">Only two people are in this group, so {member.name} can only be replaced.</p>}

          {action === "replace" && (
            <GiftMemberSearch label="Replace with" query={newQuery} onQuery={setNewQuery} picked={replacement} onPick={setReplacement}
              results={found.data ?? []} disabled={change.isPending}
              status={settled.length < 2 ? "Search any active member who isn't in the pairs."
                : found.isLoading ? "Searching…" : found.isError ? "The search failed. Please try again."
                : found.data?.length === 0 ? "No active member outside the pairs matches that name." : null} />
          )}

          {ready && <GiftChangePreview action={action} from={from} to={to?.group} member={member} replacement={replacement} emailing={!!emails?.emailedAt} />}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!ready || change.isPending} className={btnSolid} onClick={submit}>
              {change.isPending && <Loader2 size={13} className="animate-spin" aria-hidden="true" />} Yes, {action} {member.name}
            </button>
            <button type="button" disabled={change.isPending} className={btnOutline} onClick={() => pick(null)}>Cancel</button>
          </div>
        </>
      )}
    </div>
  );
}
