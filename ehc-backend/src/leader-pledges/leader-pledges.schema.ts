import { z } from 'zod';
import { MONTH_RE } from './pledge-months';

/**
 * Inputs for leaders' pledges. Amounts arrive in whole naira and are stored in
 * kobo. The website keeps a copy of the pledge form's rules in
 * lib/api/leader-pledges.ts; a test there checks they agree.
 */

const naira = (what: string) =>
  z.coerce
    .number({ error: `Enter ${what} in naira` })
    .int(`Enter ${what} in whole naira`)
    .min(1, `Enter ${what} of at least ₦1`)
    .max(100_000_000_000, 'That amount is too large');

const month = z.string().regex(MONTH_RE, 'Use a month like 2027-01');
const note = z
  .string()
  .trim()
  .max(500, 'Keep the note under 500 characters')
  .optional()
  .nullable()
  .transform((v) => v || null);
const dueDay = z.coerce
  .number({ error: 'Choose the day of the month you will give' })
  .int()
  .min(1, 'Choose a day from 1 to 31')
  .max(31, 'Choose a day from 1 to 31');

/** A leader's pledge. */
export const createPledgeSchema = z.object({
  campaignId: z.string().trim().min(1),
  monthlyAmount: naira('the monthly amount'),
  dueDay,
  /** Left out: this month, or next month when the due day has passed. */
  startMonth: month.optional(),
  note,
});
export type CreatePledge = z.infer<typeof createPledgeSchema>;

/** A change to the pledge, applied from the next unpaid month. */
export const updatePledgeSchema = z.object({ monthlyAmount: naira('the monthly amount').optional(), dueDay: dueDay.optional(), note });
export type UpdatePledge = z.infer<typeof updatePledgeSchema>;

export const payPledgeSchema = z.object({
  provider: z.enum(['paystack', 'flutterwave', 'opay']).optional(),
  month: month.optional(),
  /** Naira to give. Left out, it is what is left for the month. */
  amount: naira('the amount to give').optional(),
});

export const campaignSchema = z
  .object({
    title: z.string().trim().min(3, 'Give the campaign a title').max(120),
    description: z.string().trim().max(2000).optional().nullable().transform((v) => v || null),
    /** Optional: leave out for a campaign without a monthly target. */
    targetMonthly: naira('the monthly target').optional().nullable(),
    minPledge: z.coerce.number().int().min(0).max(100_000_000_000).default(0),
    startMonth: month,
    endMonth: month.optional().nullable().transform((v) => v || null),
  })
  .refine((v) => !v.endMonth || v.endMonth >= v.startMonth, { message: 'The end month must be after the start', path: ['endMonth'] });
export type CampaignInput = z.infer<typeof campaignSchema>;

export const manualPaymentSchema = z.object({
  pledgeId: z.string().trim().min(1),
  periodMonth: month,
  amount: naira('the amount received'),
  method: z.enum(['TRANSFER', 'CASH', 'OTHER']),
  reference: z.string().trim().max(120).optional().nullable().transform((v) => v || null),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2027-01-05'),
  note,
});
export type ManualPayment = z.infer<typeof manualPaymentSchema>;

/**
 * A transfer or cash gift a leader records against their own pledge. The
 * month it counts towards is worked out on the server (see monthToCredit).
 */
export const ownPaymentSchema = manualPaymentSchema.omit({ pledgeId: true, periodMonth: true });
export type OwnPayment = z.infer<typeof ownPaymentSchema>;

export const monthQuerySchema = z.object({ month: month.optional(), campaignId: z.string().trim().min(1).optional() });

/** The member to count as a leader for pledging. */
export const addLeaderSchema = z.object({ profileId: z.string().trim().min(1, 'Choose a member') });

export const settingsSchema = z.object({
  eligibleRoles: z
    .array(z.enum(['SUPER_ADMIN', 'PASTOR', 'ADMIN', 'ADMIN_HEAD', 'HOD', 'HEAD_USHER', 'FINANCE_HEAD', 'UNIT_LEAD', 'FIRST_TIMER_CONTACT', 'MARRIAGE_MINISTRY']))
    .min(1, 'Choose at least one role'),
});
