"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import FormModal from "@/components/ui/overlay/FormModal";
import { showToast } from "@/components/ui/toast/toast";
import { userMessageForError } from "@/lib/api/user-message";
import { addMonths, lagosToday } from "@/lib/api/leader-pledges";
import { useSaveCampaign, type Campaign } from "@/lib/api/pledge-admin";
import { field, label, parseNaira } from "../PledgeForm";

/** Create or edit a campaign: title, monthly target, smallest pledge and the months it runs. */
export function CampaignForm({ open, campaign, onClose }: { open: boolean; campaign: Campaign | null; onClose: () => void }) {
  const save = useSaveCampaign();
  const thisMonth = lagosToday().slice(0, 7);
  const [title, setTitle] = useState(campaign?.title ?? "Building Project");
  const [description, setDescription] = useState(campaign?.description ?? "");
  const [target, setTarget] = useState(campaign ? String(campaign.targetMonthlyKobo / 100) : "");
  const [min, setMin] = useState(campaign ? String(campaign.minPledgeKobo / 100) : "0");
  const [start, setStart] = useState(campaign?.startMonth ?? addMonths(thisMonth, 1));
  const [end, setEnd] = useState(campaign?.endMonth ?? "");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const targetMonthly = parseNaira(target);
    if (title.trim().length < 3) return setError("Give the campaign a title.");
    if (!targetMonthly) return setError("Enter the monthly target in naira.");
    if (end && end < start) return setError("The end month must be after the start.");
    try {
      await save.mutateAsync({ id: campaign?.id, title: title.trim(), description: description.trim() || undefined, targetMonthly, minPledge: parseNaira(min) ?? 0, startMonth: start, endMonth: end || null });
      showToast.success(campaign ? "Campaign updated." : "Campaign created as a draft. Activate it to open pledges.");
      onClose();
    } catch (err) {
      setError(userMessageForError(err, "The campaign couldn't be saved."));
    }
  }

  return (
    <FormModal open={open} title={campaign ? "Edit campaign" : "New campaign"} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div><label htmlFor="c-title" className={label}>Title</label><input id="c-title" value={title} onChange={(e) => setTitle(e.target.value)} className={`${field} mt-1.5`} /></div>
        <div><label htmlFor="c-desc" className={label}>Description <span className="font-normal text-gray-500">(shown to leaders)</span></label><textarea id="c-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={`${field} mt-1.5 py-2.5`} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="c-target" className={label}>Monthly target (₦)</label><input id="c-target" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} className={`${field} mt-1.5 font-bold tabular-nums`} /></div>
          <div><label htmlFor="c-min" className={label}>Smallest monthly pledge (₦)</label><input id="c-min" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} className={`${field} mt-1.5 tabular-nums`} /></div>
          <div><label htmlFor="c-start" className={label}>First month</label><input id="c-start" type="month" value={start} onChange={(e) => setStart(e.target.value)} className={`${field} mt-1.5`} /></div>
          <div><label htmlFor="c-end" className={label}>Last month <span className="font-normal text-gray-500">(optional)</span></label><input id="c-end" type="month" value={end} onChange={(e) => setEnd(e.target.value)} className={`${field} mt-1.5`} /></div>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-300">{error}</p>}
        <button type="submit" disabled={save.isPending} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24] disabled:opacity-60">
          {save.isPending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />} {campaign ? "Save changes" : "Create campaign"}
        </button>
      </form>
    </FormModal>
  );
}
