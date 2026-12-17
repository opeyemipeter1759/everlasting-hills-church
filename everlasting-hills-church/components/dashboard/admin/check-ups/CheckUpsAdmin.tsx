"use client";

import { useState } from "react";
import { Download, Loader2, Shuffle, UserCheck } from "lucide-react";
import { showToast } from "@/components/ui/toast/toast";
import { downloadCheckUpsXlsx, useCheckUpsAdmin } from "@/lib/api/check-ups";
import { btnOutline, btnSolid } from "@/components/dashboard/check-ups/labels";
import { GenerateDialog } from "./GenerateDialog";
import { Round } from "./Round";

/**
 * Administration → Check-ups. Shuffle leaders onto members, workers and
 * first-timers (same gender), change anyone's leader, approve to email every
 * leader their list, then follow their feedback and export it.
 */
export default function CheckUpsAdmin() {
  const { data, isLoading, isError, refetch } = useCheckUpsAdmin();
  const [shuffling, setShuffling] = useState(false);

  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-4 xs:p-6 dark:border-white/10 dark:bg-[#161618]">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#87102C] via-[#c23a5b] to-[#87102C]/30" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-[#87102C]/10 dark:bg-[#87102C]/15">
              <UserCheck size={19} className="text-[#87102C] dark:text-[#e8768a]" />
            </span>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white">Check-ups</h1>
              <p className="mt-1 max-w-xl text-sm text-gray-500 dark:text-white/50">
                Share members, workers and first-timers out among the leaders at random, men to male leaders and women to female
                leaders. Review the draft and change anyone&apos;s leader, then approve: each leader is emailed their list and sends
                feedback from their Check-ups page.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {data?.round && (
              <button
                type="button"
                className={btnOutline}
                onClick={() => downloadCheckUpsXlsx(data.round!.month).catch(() => showToast.error("The export could not be downloaded."))}
              >
                <Download size={13} aria-hidden="true" /> Export to Excel
              </button>
            )}
            <button type="button" className={btnSolid} onClick={() => setShuffling(true)} disabled={!data}>
              <Shuffle size={13} aria-hidden="true" /> {data?.round ? "Shuffle a new round" : "Shuffle leaders"}
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16 text-gray-400"><Loader2 className="animate-spin" aria-label="Loading" /></div>
      ) : isError || !data ? (
        <div role="alert" className="rounded-2xl border border-gray-200 p-6 text-sm text-gray-700 dark:border-white/10 dark:text-white/75">
          The check-ups could not load. <button type="button" onClick={() => refetch()} className="font-semibold underline">Try again</button>
        </div>
      ) : !data.round ? (
        <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center dark:border-white/15">
          <Shuffle className="mx-auto text-[#87102C]/60" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-gray-900 dark:text-white">No check-ups yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-gray-500 dark:text-white/50">
            {data.leaders.length} leaders are ready. Shuffle them onto the church, then review before anyone is told.
          </p>
          <button type="button" className={`${btnSolid} mt-4`} onClick={() => setShuffling(true)}>
            <Shuffle size={13} aria-hidden="true" /> Shuffle leaders
          </button>
        </div>
      ) : (
        <Round data={data} />
      )}

      {data && (
        <GenerateDialog open={shuffling} onClose={() => setShuffling(false)} leaders={data.leaders} replacesDraft={data.round?.status === "DRAFT"} />
      )}
    </div>
  );
}
