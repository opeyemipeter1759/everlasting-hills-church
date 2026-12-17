"use client";

import { Loader2 } from "lucide-react";
import { useMyPledge, type Me } from "@/lib/api/leader-pledges";
import RemittanceAccount from "@/components/pledge/RemittanceAccount";
import { MyCommitment } from "./MyCommitment";
import { MyGiving } from "./MyGiving";
import { RecordPaymentSection } from "./RecordPaymentSection";
import { PledgeForm } from "./PledgeForm";
import { PledgeTotals } from "./PledgeTotals";

const card = "rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03] sm:p-6";

function Note({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={card}>
      <h2 className="text-base font-bold text-gray-900 dark:text-white">{title}</h2>
      <p className="mt-1 text-sm text-gray-600 dark:text-white/70">{children}</p>
    </div>
  );
}

/**
 * A leader's own pledge page, with a link of its own to share: the pledge form
 * until they commit; then their commitment (give, edit, pause), "Record a
 * payment" for transfers and cash, and "My giving" with a CSV download.
 */
export default function MyPledgeScreen() {
  const { data, isLoading, isError } = useMyPledge();
  const live = (data?.eligible ? data : null) as Extract<Me, { eligible: true }> | null;

  let body: React.ReactNode;
  if (isLoading) body = <div className="flex justify-center py-16"><Loader2 className="animate-spin text-[#87102C]" aria-label="Loading" /></div>;
  else if (isError) body = <Note title="Your pledge could not be loaded">Please refresh the page and try again.</Note>;
  else if (!live) body = <Note title="For leaders">Monthly pledges are made by the church&apos;s leaders. If you lead and cannot see the form, ask an admin.</Note>;
  else if (!live.campaign) body = <Note title="No campaign open">There is no pledge campaign running at the moment.</Note>;
  else if (live.pledge) {
    body = (
      <>
        <MyCommitment campaign={live.campaign} pledge={live.pledge} providers={live.providers} together={live.together} />
        <RecordPaymentSection pledge={live.pledge} />
        <MyGiving pledge={live.pledge} campaignTitle={live.campaign.title} />
      </>
    );
  }
  else {
    body = (
      <div className={card}>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#87102C] dark:text-[#f2b84b]">Leaders · {live.campaign.title}</p>
        <h2 className="mt-1 text-lg font-bold text-gray-900 dark:text-white">Make your monthly commitment</h2>
        {live.campaign.description && <p className="mt-1 text-sm text-gray-600 dark:text-white/70">{live.campaign.description}</p>}
        <div className="mt-4"><PledgeTotals together={live.together} /></div>
        <div className="mt-5"><PledgeForm campaign={live.campaign} onDone={() => undefined} /></div>
        <p className="mt-5 text-sm text-gray-600 dark:text-white/70">Each month, give online or pay into the Building Project account:</p>
        <RemittanceAccount tone="surface" className="mt-2" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My pledge</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-white/70">Pledge once, give every month, and raise the amount whenever you are able.</p>
      </div>
      {body}
    </div>
  );
}
