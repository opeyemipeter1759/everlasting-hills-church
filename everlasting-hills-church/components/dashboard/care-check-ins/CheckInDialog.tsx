"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/ui/overlay/Modal";
import { MemberAvatar } from "@/components/ui/display/MemberAvatar";
import { useLogCheckIn, type CheckInPerson } from "@/lib/api/care-check-ins";
import { CheckInForm } from "./CheckInForm";
import { KindBadge } from "./PersonPicker";
import { PersonPicker } from "./PersonPicker";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Skip the search: the check-in is about this person. */
  person?: CheckInPerson | null;
  /** Post somewhere other than /care-check-ins (Check-ups feedback). */
  endpoint?: string;
}

/** Log a check-in: find the person, then record the conversation. */
export function CheckInDialog({ open, onClose, person: fixed = null, endpoint }: Props) {
  const [person, setPerson] = useState<CheckInPerson | null>(fixed);
  const log = useLogCheckIn(endpoint);

  // A fresh start each time it opens.
  useEffect(() => {
    if (open) {
      setPerson(fixed);
      log.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, fixed?.kind, fixed?.id]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="lg"
      title={person ? "Log activity" : "Who did you check in on?"}
      description={person ? "It goes on their Follow Up thread under your name." : "Members and first-timers, anyone in the church."}
    >
      {person ? (
        <div className="space-y-5">
          <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-[#87102C]/[0.06] to-transparent p-3 dark:from-[#87102C]/20">
            <MemberAvatar name={person.name} photoUrl={person.photoUrl} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 truncate text-sm font-bold text-gray-900 dark:text-white">
                {person.name} <KindBadge kind={person.kind} label={person.label} />
              </p>
              <p className="truncate text-xs text-gray-500 dark:text-white/50">
                {[person.phone, person.groups.join(", ")].filter(Boolean).join(" · ") || "No phone or unit on record"}
              </p>
            </div>
            {!fixed && (
              <button type="button" onClick={() => setPerson(null)} className="shrink-0 text-xs font-semibold text-[#87102C] hover:underline dark:text-[#FFB3C1]">
                Change
              </button>
            )}
          </div>
          <CheckInForm person={person} saving={log.isPending} onSubmit={(body) => log.mutate(body, { onSuccess: onClose })} />
        </div>
      ) : (
        <PersonPicker onPick={setPerson} />
      )}
    </Modal>
  );
}
