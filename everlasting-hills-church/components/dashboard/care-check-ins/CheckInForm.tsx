"use client";

import { useState } from "react";
import { Flag, Loader2 } from "lucide-react";
import type { CheckInChannel, CheckInMood, CheckInPerson, CheckInTopic, NewCheckIn } from "@/lib/api/care-check-ins";
import { CHANNELS, MOODS, nowLocalInput, TOPICS } from "./labels";
import { Field, Pill } from "./form-bits";
import { btnGhost, btnPrimary, field, hairline } from "./ui";

interface Props {
  person: CheckInPerson;
  saving: boolean;
  onSubmit: (body: NewCheckIn) => void;
  onCancel: () => void;
}

/** Step two: how they were reached, how they seemed, what was said. */
export function CheckInForm({ person, saving, onSubmit, onCancel }: Props) {
  const [channel, setChannel] = useState<CheckInChannel>("CALL");
  const [mood, setMood] = useState<CheckInMood | null>(null);
  const [topics, setTopics] = useState<CheckInTopic[]>([]);
  const [note, setNote] = useState("");
  const [flag, setFlag] = useState(false);
  const [when, setWhen] = useState(nowLocalInput);
  const [tried, setTried] = useState(false);

  const urgent = mood === "URGENT";
  const noteOk = note.trim().length >= 3;
  const toggleTopic = (t: CheckInTopic) => setTopics((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!mood || !noteOk || saving) return;
    onSubmit({
      subjectKind: person.kind,
      subjectId: person.id,
      channel,
      mood,
      topics,
      note: note.trim(),
      needsFollowUp: flag || urgent,
      contactedAt: when ? new Date(when).toISOString() : undefined,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <Field label="Reached by">
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {CHANNELS.map(({ value, label, icon: Icon }) => (
            <Pill key={value} active={channel === value} onClick={() => setChannel(value)} className="h-[58px] flex-col gap-1">
              <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
              <span className="text-[11px]">{label}</span>
            </Pill>
          ))}
        </div>
      </Field>

      <Field label="Wellbeing" error={tried && !mood ? "Choose how they seemed" : undefined}>
        <div className="grid grid-cols-1 gap-1.5 xs:grid-cols-2">
          {MOODS.map((m) => {
            const on = mood === m.value;
            return (
              <button
                key={m.value}
                type="button"
                aria-pressed={on}
                onClick={() => setMood(m.value)}
                className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                  on ? "border-transparent bg-white shadow-[0_0_0_2px_#87102C] dark:bg-white/[0.05]" : `bg-white hover:bg-gray-50 dark:bg-white/[0.02] dark:hover:bg-white/[0.05] ${hairline}`
                }`}
              >
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${m.dot}`} aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-gray-950 dark:text-white">{m.label}</span>
                  <span className="block text-[11px] text-gray-500 dark:text-white/45">{m.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="Topics" hint="Optional">
        <div className="flex flex-wrap gap-1.5">
          {TOPICS.map((t) => (
            <Pill key={t.value} active={topics.includes(t.value)} onClick={() => toggleTopic(t.value)} className="h-8 rounded-full px-3 text-xs">
              {t.label}
            </Pill>
          ))}
        </div>
      </Field>

      <Field label="Feedback" hint={`${note.length}/4000`} error={tried && !noteOk ? "Write a few words about the conversation" : undefined}>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={4}
          maxLength={4000}
          placeholder={`What did ${person.name.split(" ")[0]} share? Prayer points, needs, next steps…`}
          className={`${field} h-auto resize-y py-2.5 leading-relaxed`}
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Spoke on">
          <input type="datetime-local" value={when} max={nowLocalInput()} onChange={(e) => setWhen(e.target.value)} className={field} />
        </Field>
        <label className={`flex cursor-pointer items-center gap-3 self-end rounded-xl border px-3 py-2 transition ${flag || urgent ? "border-[#87102C]/30 bg-[#87102C]/[0.04]" : hairline}`}>
          <input type="checkbox" checked={flag || urgent} disabled={urgent} onChange={(e) => setFlag(e.target.checked)} className="h-4 w-4 accent-[#87102C]" />
          <span className="min-w-0 text-xs leading-snug">
            <span className="flex items-center gap-1 font-medium text-gray-950 dark:text-white"><Flag size={11} aria-hidden="true" /> Needs a follow-up</span>
            <span className="text-gray-500 dark:text-white/45">{urgent ? "Always flagged when urgent" : "Flag for the team"}</span>
          </span>
        </label>
      </div>

      <div className={`sticky -bottom-5 z-10 -mx-6 -mb-5 flex items-center justify-end gap-2 rounded-b-2xl border-t bg-gray-50/95 px-6 py-3.5 backdrop-blur dark:bg-[#1c1c1e]/95 ${hairline}`}>
        <button type="button" onClick={onCancel} className={btnGhost}>Cancel</button>
        <button type="submit" disabled={saving} className={btnPrimary}>
          {saving && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
          {saving ? "Saving…" : "Save check-in"}
        </button>
      </div>
    </form>
  );
}
