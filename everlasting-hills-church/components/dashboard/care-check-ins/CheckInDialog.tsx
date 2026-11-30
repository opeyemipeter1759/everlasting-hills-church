"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import Modal from "@/components/ui/overlay/Modal";
import { useLogCheckIn, type CheckInPerson } from "@/lib/api/care-check-ins";
import { KindLabel, MoodAvatar } from "./bits";
import { CheckInForm } from "./CheckInForm";
import { whenText } from "./labels";
import { PersonPicker } from "./PersonPicker";
import { hairline, meta } from "./ui";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Skip the search: the check-in is about this person. */
  person?: CheckInPerson | null;
}

/** Log a check-in: find the person, then record the conversation. */
export function CheckInDialog({ open, onClose, person: fixed = null }: Props) {
  const [person, setPerson] = useState<CheckInPerson | null>(fixed);
  const log = useLogCheckIn();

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
      title="Log a check-in"
      description="Recorded on their Follow Up thread under your name."
    >
      {!fixed && <Steps step={person ? 2 : 1} />}
      {person ? (
        <div className="space-y-6">
          <div className={`flex items-center gap-3 rounded-xl border bg-gray-50/70 p-3 dark:bg-white/[0.03] ${hairline}`}>
            <MoodAvatar name={person.name} photoUrl={person.photoUrl} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold text-gray-950 dark:text-white">{person.name}</span>
                <KindLabel person={person} />
              </p>
              <p className={`${meta} mt-0.5 truncate`}>
                {[person.groups.join(", ") || null, person.lastCheckInAt ? `Last check-in ${whenText(person.lastCheckInAt)}` : "First check-in"]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            {!fixed && (
              <button type="button" onClick={() => setPerson(null)} className="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-white dark:text-white/60 dark:hover:bg-white/[0.06]">
                Change
              </button>
            )}
          </div>
          <CheckInForm person={person} saving={log.isPending} onCancel={onClose} onSubmit={(body) => log.mutate(body, { onSuccess: onClose })} />
        </div>
      ) : (
        <PersonPicker onPick={setPerson} />
      )}
    </Modal>
  );
}

const STEPS = ["Choose person", "Log conversation"];

function Steps({ step }: { step: 1 | 2 }) {
  return (
    <ol className="mb-5 flex items-center gap-2" aria-label={`Step ${step} of 2`}>
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const current = n === step;
        return (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition ${
                done || current ? "bg-[#87102C] text-white" : "bg-gray-100 text-gray-400 dark:bg-white/[0.06] dark:text-white/35"
              }`}
            >
              {done ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : n}
            </span>
            <span className={`truncate text-xs font-medium ${current ? "text-gray-900 dark:text-white" : "text-gray-400 dark:text-white/35"}`}>{label}</span>
            {n < STEPS.length && <span className={`h-px flex-1 ${done ? "bg-[#87102C]/40" : "bg-gray-200 dark:bg-white/10"}`} aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}
