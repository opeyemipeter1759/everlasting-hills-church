"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/ui/overlay/ConfirmDialog";
import { showToast } from "@/components/ui/toast/toast";
import { userMessageForError } from "@/lib/api/user-message";
import { useCampaignStatus, type Campaign } from "@/lib/api/pledge-admin";

/** Activate a draft (leaders can then pledge) or close a campaign. */
export function CampaignActions({ campaign }: { campaign: Campaign }) {
  const status = useCampaignStatus();
  const [asking, setAsking] = useState<"activate" | "close" | null>(null);
  if (campaign.status === "CLOSED") return null;

  async function run() {
    if (!asking) return;
    try {
      await status.mutateAsync({ id: campaign.id, action: asking });
      showToast.success(asking === "activate" ? "Campaign is open. Leaders will be asked to pledge." : "Campaign closed.");
      setAsking(null);
    } catch (err) {
      showToast.error(userMessageForError(err, "That did not work. Please try again."));
    }
  }

  return (
    <>
      {campaign.status === "DRAFT" ? (
        <button type="button" onClick={() => setAsking("activate")} className="min-h-10 rounded-xl bg-[#87102C] px-4 text-sm font-bold text-white hover:bg-[#6f0d24]">Activate</button>
      ) : (
        <button type="button" onClick={() => setAsking("close")} className="min-h-10 rounded-xl border border-rose-300 px-4 text-sm font-bold text-rose-700 hover:bg-rose-50 dark:border-rose-400/40 dark:text-rose-300 dark:hover:bg-rose-500/10">Close campaign</button>
      )}
      <ConfirmDialog
        open={!!asking}
        title={asking === "activate" ? `Open "${campaign.title}" for pledges?` : `Close "${campaign.title}"?`}
        description={asking === "activate" ? "Every eligible leader will be asked to make a monthly commitment on their dashboard." : "Leaders will no longer be asked to pledge and reminders stop. What has been pledged and paid stays on record."}
        confirmLabel={asking === "activate" ? "Activate" : "Close campaign"}
        tone={asking === "close" ? "danger" : "info"}
        loading={status.isPending}
        onConfirm={run}
        onCancel={() => setAsking(null)}
      />
    </>
  );
}
