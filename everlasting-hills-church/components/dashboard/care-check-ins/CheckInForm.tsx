"use client";

import { useState } from "react";
import { Flag, Loader2 } from "lucide-react";
import type { CheckInChannel, CheckInMood, CheckInPerson, CheckInTopic, NewCheckIn } from "@/lib/api/care-check-ins";
import { CHANNELS, MOODS, nowLocalInput, TOPICS } from "./labels";
import { Field, Pill } from "./form-bits";

interface Props {
  person: CheckInPerson;
  saving: boolean;
  onSubmit: (body: NewCheckIn) => void;
}

/** Step two: how they were reached, how they seemed, what was said. */
export function CheckInForm({ person, saving, onSubmit }: Props) {
  const [channel, setChannel] = useState<CheckInChannel>("CALL");
  const [mood, setMood] = useState<CheckInMood | null>(null);
  const [topics, setTopics] = useState<CheckInTopic[]>([]);
  const [note, setNote] = useState("");
  const [needsFollowUp, setNeedsFollowUp] = useState(false);
  const [when, setWhen] = useState(nowLocalInput);
  const [tried, setTried] = useState(false);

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
      needsFollowUp: needsFollowUp || mood === "URGENT",
      contactedAt: when ? new Date(when).toISOString() : undefined,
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

      <Field label="How are they doing?" error={tried && !mood ? "Choose how they seemed" : undefined}>
        <div className="grid grid-cols-2 gap-2">
          {MOODS.map((m) => (
            <button
              key={m.value}
              type="button"
              aria-pressed={mood === m.value}
              onClick={() => setMood(m.value)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition ${m.chip} ${
                mood === m.value ? `ring-2 ring-offset-1 dark:ring-offset-[#1c1c1e] ${m.ring}` : "opacity-70 hover:opacity-100"
              }`}
            >
              <span className="text-lg leading-none" aria-hidden="true">{m.emoji}</span>
              {m.label}
            </button>
          ))}
        </div>
      </Field>

      <Field label="What did you talk about?" hint="Optional. Pick any that apply.">
        <div className="flex flex-wrap gap-1.5">
          {TOPICS.map((t) => (
            <Pill key={t.value} active={topics.includes(t.value)} onClick={() => toggleTopic(t.value)} className="rounded-full px-3 py-1 text-xs">
              {t.label}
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
          placeholder={`What did ${person.name.split(" ")[0]} share? Prayer points, needs, how you can help…`}
          className="w-full resize-y rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-sm leading-relaxed outline-none transition focus:border-[#87102C] focus:ring-2 focus:ring-[#87102C]/15 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
        />
        <span className="mt-1 block text-right text-[11px] text-gray-400">{note.length}/4000</span>
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="When did you speak?">
          <input
            type="datetime-local"
            value={when}
            max={nowLocalInput()}
            onChange={(e) => setWhen(e.target.value)}
            className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-[#87102C] dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:[color-scheme:dark]"
          />
        </Field>
        <label className={`flex cursor-pointer items-start gap-2.5 self-end rounded-xl border px-3 py-2.5 transition ${needsFollowUp || mood === "URGENT" ? "border-[#87102C]/40 bg-[#87102C]/[0.05]" : "border-gray-200 dark:border-white/10"}`}>
          <input type="checkbox" checked={needsFollowUp || mood === "URGENT"} disabled={mood === "URGENT"} onChange={(e) => setNeedsFollowUp(e.target.checked)} className="mt-0.5 accent-[#87102C]" />
          <span className="text-xs leading-snug text-gray-700 dark:text-white/75">
            <span className="flex items-center gap-1 font-semibold text-gray-900 dark:text-white"><Flag size={12} aria-hidden="true" /> Needs a follow-up</span>
            Flag for the team to get back to them.
          </span>
        </label>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#87102C] text-sm font-semibold text-white shadow-sm transition hover:bg-[#6E0C24] disabled:opacity-60"
      >
        {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
        {saving ? "Saving…" : "Save check-in"}
      </button>
    </form>
  );
}
