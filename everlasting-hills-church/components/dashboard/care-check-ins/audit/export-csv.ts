import { datedFilename } from "@/lib/export-date";
import type { CheckIn } from "@/lib/api/care-check-ins";
import { channelOf, moodOf, topicLabel } from "../labels";

const cell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
// A leading =, +, - or @ would run as a formula in Excel or Sheets.
const safe = (v: string) => cell(/^[=+\-@]/.test(v) ? `'${v}` : v);

/** The check-ins on screen as a CSV file, for a report or a meeting. */
export function checkInsCsv(items: CheckIn[]): string {
  const head = ["Date", "Person", "Type", "Units / team", "Mood", "Channel", "Topics", "Needs follow-up", "Feedback", "Logged by"];
  const rows = items.map((c) => [
    new Date(c.contactedAt).toLocaleString("en-GB"),
    c.person?.name ?? "",
    c.person?.label ?? c.subject.kind,
    c.person?.groups.join("; ") ?? "",
    moodOf(c.mood).label,
    channelOf(c.channel).label,
    c.topics.map(topicLabel).join("; "),
    c.needsFollowUp ? "Yes" : "No",
    c.note,
    c.author.name,
  ]);
  return [head, ...rows].map((r) => r.map(safe).join(",")).join("\r\n");
}

export function downloadCheckInsCsv(items: CheckIn[]) {
  const blob = new Blob([`﻿${checkInsCsv(items)}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = datedFilename("check-ins", "csv");
  a.click();
  URL.revokeObjectURL(url);
}
