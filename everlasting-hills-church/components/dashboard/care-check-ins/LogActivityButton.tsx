"use client";

import { useState } from "react";
import { MessageSquarePlus } from "lucide-react";
import type { CheckInPerson } from "@/lib/api/care-check-ins";
import { CheckInDialog } from "./CheckInDialog";

/** A row action that opens the simple Log activity modal for one first-timer. */
export function LogActivityButton({ visitorId, name, phone }: { visitorId: string; name: string; phone?: string | null }) {
  const [open, setOpen] = useState(false);
  const [person] = useState<CheckInPerson>(() => ({
    kind: "VISITOR",
    id: visitorId,
    name,
    photoUrl: null,
    phone: phone ?? null,
    email: null,
    groups: [],
    label: "First-timer",
    lastCheckInAt: null,
    checkInCount: 0,
  }));

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#87102C] px-2.5 text-xs font-semibold text-white hover:bg-[#6E0C24]"
      >
        <MessageSquarePlus size={14} aria-hidden="true" /> Log activity
      </button>
      <CheckInDialog open={open} onClose={() => setOpen(false)} person={person} />
    </>
  );
}
