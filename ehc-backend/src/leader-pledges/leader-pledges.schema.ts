import { z } from 'zod';

/** What a leader commits to the building project: an amount, and optionally a note and a date. */
export const savePledgeSchema = z.object({
  amount: z.coerce
    .number({ error: 'Enter the amount in naira' })
    .int('Enter the amount in whole naira')
    .min(1, 'Enter an amount of at least ₦1')
    .max(10_000_000_000, 'That amount is too large'),
  note: z
    .string()
    .trim()
    .max(500, 'Keep the note under 500 characters')
    .optional()
    .transform((v) => v || null),
  // An empty date from the form means "no date", not a malformed one.
  completeBy: z.preprocess(
    (v) => v || null,
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2027-06-30').nullable(),
  ),
});
export type SavePledge = z.infer<typeof savePledgeSchema>;
