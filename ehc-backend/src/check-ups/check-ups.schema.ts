import { z } from 'zod';
import { MONTH_RE, lagosMonth } from '../leader-pledges/pledge-months';
import { CATEGORIES } from './check-ups.util';

/** A new shuffle: which groups to include, how far back first-timers go, and leaders to leave out this time. */
export const generateSchema = z.object({
  /** The month the round is for, "YYYY-MM". Defaults to this month. */
  month: z.string().trim().regex(MONTH_RE, 'Pick a month').default(() => lagosMonth()),
  groups: z.array(z.enum(CATEGORIES)).min(1, 'Pick at least one group to check up on'),
  visitorDays: z.coerce.number().int().min(7).max(730).default(90),
  excludeLeaderIds: z.array(z.string().trim().min(1).max(80)).max(2000).default([]),
});
export type GenerateRound = z.infer<typeof generateSchema>;

/** Move a person to another leader, or back to unassigned (null). */
export const setLeaderSchema = z.object({
  leaderId: z.string().trim().min(1).max(80).nullable(),
});

/** Add a member as a check-up leader by name. */
export const addLeaderSchema = z.object({
  memberId: z.string().trim().min(1).max(80),
});
