import { z } from 'zod';

const naira = z.coerce
  .number({ error: 'Enter the amount in naira' })
  .int('Enter the amount in whole naira')
  .min(1, 'Enter an amount of at least ₦1')
  .max(10_000_000_000, 'That amount is too large');

const note = z
  .string()
  .trim()
  .max(500, 'Keep the note under 500 characters')
  .optional()
  .transform((v) => v || null);

/** A leader's regular pledge: what they will give every month, and on which day. */
export const savePledgeSchema = z.object({
  amount: naira,
  dayOfMonth: z.coerce
    .number({ error: 'Choose the day of the month you will pay' })
    .int()
    .min(1, 'Choose a day from 1 to 31')
    .max(31, 'Choose a day from 1 to 31'),
  note,
});
export type SavePledge = z.infer<typeof savePledgeSchema>;

/** A different amount for one month: "God has blessed me to give more in February." */
export const saveMonthSchema = z.object({ amount: naira, note });
export type SaveMonth = z.infer<typeof saveMonthSchema>;

export const monthParamSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use a month like 2027-02'),
});
