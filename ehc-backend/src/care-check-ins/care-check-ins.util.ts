import { Role } from '@prisma/client';
import type { AuthUser } from '../auth/types/auth-user';

/**
 * Every role that can log a check-in: anyone above a plain member. Passed to
 * @Roles, which admits a user holding any one of them (church-wide roles
 * clear UNIT_LEAD by level; the lateral roles are each named).
 */
export const CHECK_IN_ROLES: readonly Role[] = [
  Role.UNIT_LEAD,
  Role.HOD,
  Role.HEAD_USHER,
  Role.FINANCE_HEAD,
  Role.FIRST_TIMER_CONTACT,
  Role.MARRIAGE_MINISTRY,
];

const NOT_LEADERS = new Set<Role>([Role.MEMBER, Role.VISITOR]);

/** Whether this person holds any role beyond member or visitor. */
export function isLeader(actor: Pick<AuthUser, 'effectiveRoles'> | null | undefined): boolean {
  return (actor?.effectiveRoles ?? []).some((r) => !NOT_LEADERS.has(r));
}

const CHANNEL_LABEL: Record<string, string> = {
  CALL: '📞 Phone call',
  WHATSAPP: '💬 WhatsApp',
  SMS: '✉️ Text message',
  VISIT: '🏠 Home visit',
  IN_PERSON: '🤝 In person',
  OTHER: '📋 Conversation',
};

const MOOD_LABEL: Record<string, string> = {
  GOOD: 'Doing well',
  OKAY: 'Doing okay',
  STRUGGLING: 'Struggling',
  URGENT: 'Needs urgent care',
};

const TOPIC_LABEL: Record<string, string> = {
  PRAYER: 'Prayer',
  WELFARE: 'Welfare',
  ATTENDANCE: 'Attendance',
  SPIRITUAL_GROWTH: 'Spiritual growth',
  FAMILY: 'Family',
  HEALTH: 'Health',
  WORK: 'Work & finances',
  SERVING: 'Serving',
  OTHER: 'Other',
};

export const topicLabel = (t: string) => TOPIC_LABEL[t] ?? t;

/**
 * The check-in as it reads on the person's Follow Up thread: a heading line
 * (what kind of check-in, how they seemed), the topics, then the note. The
 * thread already shows who wrote it, so the author is not repeated here.
 */
export function threadBody(c: { channel: string; mood: string; topics: string[]; note: string; needsFollowUp: boolean }): string {
  const head = [`🩺 Check-in · ${CHANNEL_LABEL[c.channel] ?? c.channel}`, MOOD_LABEL[c.mood] ?? c.mood].join(' · ');
  const lines = [head];
  if (c.topics.length) lines.push(`Talked about: ${c.topics.map(topicLabel).join(', ')}`);
  lines.push(c.note.trim());
  if (c.needsFollowUp) lines.push('⚑ Needs a follow-up');
  return lines.join('\n');
}

export const fullName = (p: { firstName: string | null; lastName: string | null } | null | undefined) =>
  p ? [p.firstName, p.lastName].filter(Boolean).join(' ').trim() || 'Unnamed' : 'Unknown';

const LAGOS_OFFSET = '+01:00';
export const dayStart = (day: string) => new Date(`${day}T00:00:00${LAGOS_OFFSET}`);
