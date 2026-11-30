import { z } from 'zod';

export const SUBJECT_KINDS = ['MEMBER', 'VISITOR'] as const;
export const CHANNELS = ['CALL', 'WHATSAPP', 'SMS', 'VISIT', 'IN_PERSON', 'OTHER'] as const;
export const MOODS = ['GOOD', 'OKAY', 'STRUGGLING', 'URGENT'] as const;
export const TOPICS = ['PRAYER', 'WELFARE', 'ATTENDANCE', 'SPIRITUAL_GROWTH', 'FAMILY', 'HEALTH', 'WORK', 'SERVING', 'OTHER'] as const;

export type SubjectKind = (typeof SUBJECT_KINDS)[number];

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-11-18');
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined);

/** A new check-in. contactedAt defaults to now and may not be in the future. */
export const createCheckInSchema = z.object({
  subjectKind: z.enum(SUBJECT_KINDS),
  subjectId: z.string().trim().min(1).max(80),
  channel: z.enum(CHANNELS),
  mood: z.enum(MOODS),
  topics: z.array(z.enum(TOPICS)).max(TOPICS.length).default([]),
  note: z.string().trim().min(3, 'Write a few words about the conversation').max(4000),
  needsFollowUp: z.boolean().default(false),
  contactedAt: z.coerce
    .date()
    .optional()
    .refine((d) => !d || d.getTime() <= Date.now() + 5 * 60_000, 'The conversation cannot be in the future'),
});
export type CreateCheckIn = z.infer<typeof createCheckInSchema>;

/** The people picker: everyone in the church, members and first-timers. */
export const peopleQuerySchema = z.object({
  search: optionalText(80),
  kind: z.enum(SUBJECT_KINDS).optional(),
  take: z.coerce.number().int().min(1).max(50).default(20),
});
export type PeopleQuery = z.infer<typeof peopleQuerySchema>;

/** The Audit page's filters. Dates are Lagos days, both ends included. */
export const feedQuerySchema = z.object({
  search: optionalText(120),
  author: optionalText(80),
  mood: z.enum(MOODS).optional(),
  channel: z.enum(CHANNELS).optional(),
  kind: z.enum(SUBJECT_KINDS).optional(),
  needsFollowUp: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  mine: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  from: day.optional(),
  to: day.optional(),
  cursor: optionalText(120),
  take: z.coerce.number().int().min(1).max(100).default(30),
});
export type FeedQuery = z.infer<typeof feedQuerySchema>;
