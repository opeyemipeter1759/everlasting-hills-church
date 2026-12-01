"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { CheckInChannel, CheckInPerson, NewCheckIn } from "@/lib/api/care-check-ins";
import { CHANNELS } from "./labels";
import { Field, Pill } from "./form-bits";

interface Props {
  person: CheckInPerson;
  saving: boolean;
  onSubmit: (body: NewCheckIn) => void;
}

/** Log an activity: how they were reached and what came out of the conversation. */
export function CheckInForm({ person, saving, onSubmit }: Props) {
  const [channel, setChannel] = useState<CheckInChannel>("CALL");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);

  const noteOk = note.trim().length >= 3;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!noteOk || saving) return;
    onSubmit({
      subjectKind: person.kind,
      subjectId: person.id,
      channel,
      // The API still records these; the simple form leaves them neutral.
      mood: "OKAY",
      topics: [],
      note: note.trim(),
      needsFollowUp: false,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Field label="How did you reach them?">
        <div className="grid grid-cols-3 gap-2">
          {CHANNELS.map(({ value, label, icon: Icon }) => (
            <Pill key={value} active={channel === value} onClick={() => setChannel(value)} className="flex-col py-2.5">
              <Icon size={16} aria-hidden="true" />
              <span className="text-[11px]">{label}</span>
            </Pill>
          ))}
        </div>
      </Field>

      <Field label="Feedback from the conversation" error={tried && !noteOk ? "Write a few words about the conversation" : undefined}>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={4}
          maxLength={4000}
          placeholder={`What did ${person.name.split(" ")[0]} share?`}
          className="w-full resize-y rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-sm leading-relaxed outline-none transition focus:border-[#87102C] focus:ring-2 focus:ring-[#87102C]/15 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
        />
      </Field>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#87102C] text-sm font-semibold text-white shadow-sm transition hover:bg-[#6E0C24] disabled:opacity-60"
      >
        {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
        {saving ? "Saving..." : "Save"}
      </button>
    </form>
  );
}
