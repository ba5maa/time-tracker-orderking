import { z } from 'zod';

const MAX_RANGE_DAYS = 366;
const DAY_MS = 86_400_000;

export const reportQuery = z
  .object({
    from: z.iso.date(),
    to: z.iso.date(),
    groupBy: z.enum(['day', 'week', 'month']).default('day'),
    userId: z.uuid().optional(),
  })
  .refine((q) => q.to >= q.from, { message: 'to must be on or after from', path: ['to'] })
  .refine(
    (q) => (Date.parse(q.to) - Date.parse(q.from)) / DAY_MS <= MAX_RANGE_DAYS,
    { message: `Range cannot exceed ${MAX_RANGE_DAYS} days`, path: ['to'] },
  );

export type ReportQuery = z.infer<typeof reportQuery>;
