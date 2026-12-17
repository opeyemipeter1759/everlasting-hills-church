import * as XLSX from 'xlsx';
import type { CheckUpAssignmentView } from './check-ups.service';

const GROUP: Record<string, string> = { MEMBER: 'Member', WORKER: 'Worker', VISITOR: 'First-timer' };
const GENDER: Record<string, string> = { MALE: 'Male', FEMALE: 'Female' };
const MOOD: Record<string, string> = { GOOD: 'Doing well', OKAY: 'Doing okay', STRUGGLING: 'Struggling', URGENT: 'Needs urgent care' };

const lagosDay = (iso: string | null) => (iso ? new Date(Date.parse(iso) + 3_600_000).toISOString().slice(0, 10) : '');

function sheet(rows: (string | number)[][]) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = rows[0].map((_, ci) => ({ wch: Math.min(60, Math.max(...rows.map((r) => String(r[ci] ?? '').length)) + 2) }));
  return ws;
}

/**
 * A round as a workbook: everyone with their leader and the feedback so far,
 * then one line per leader. Cells are written as text, never formulas.
 */
export function checkUpsWorkbook(items: CheckUpAssignmentView[]): Buffer {
  // By leader, people without one last; then by name.
  const sorted = [...items].sort(
    (a, b) =>
      Number(!a.leader) - Number(!b.leader) ||
      (a.leader?.name ?? '').localeCompare(b.leader?.name ?? '') ||
      (a.person?.name ?? '').localeCompare(b.person?.name ?? ''),
  );
  const people = [
    ['Leader', 'Person', 'Group', 'Gender', 'Phone', 'Email', 'Units / team', 'Feedback', 'Check-ins', 'Last check-in', 'How they are', 'Needs follow-up', 'Latest note'],
    ...sorted.map((i) => [
      i.leader?.name ?? 'Not assigned',
      i.person?.name ?? 'Removed',
      GROUP[i.category] ?? i.category,
      GENDER[i.gender ?? ''] ?? 'Not on record',
      i.person?.phone ?? '',
      i.person?.email ?? '',
      i.person?.groups.join('; ') ?? '',
      i.feedback.count ? 'Sent' : 'Waiting',
      i.feedback.count,
      lagosDay(i.feedback.lastAt),
      i.feedback.lastMood ? (MOOD[i.feedback.lastMood] ?? i.feedback.lastMood) : '',
      i.feedback.count ? (i.feedback.needsFollowUp ? 'Yes' : 'No') : '',
      i.feedback.lastNote ?? '',
    ]),
  ];

  const byLeader = new Map<string, { name: string; total: number; done: number }>();
  for (const i of items) {
    if (!i.leader) continue;
    const row = byLeader.get(i.leader.id) ?? { name: i.leader.name, total: 0, done: 0 };
    row.total += 1;
    if (i.feedback.count) row.done += 1;
    byLeader.set(i.leader.id, row);
  }
  const leaders = [
    ['Leader', 'People', 'Feedback sent', 'Waiting'],
    ...[...byLeader.values()].sort((a, b) => a.name.localeCompare(b.name)).map((l) => [l.name, l.total, l.done, l.total - l.done]),
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet(people), 'Check-ups');
  XLSX.utils.book_append_sheet(wb, sheet(leaders), 'By leader');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
