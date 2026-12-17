import { z } from 'zod';

const isoDateTime = z.iso.datetime({ offset: true });

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};

export const myEntriesQuery = z.object({
  ...pagination,
  from: isoDateTime.optional(),
  to: isoDateTime.optional(),
});

export const listEntriesQuery = z.object({
  ...pagination,
  userId: z.uuid().optional(),
  status: z.enum(['pending', 'approved', 'corrected']).optional(),
  from: isoDateTime.optional(),
  to: isoDateTime.optional(),
});

export const correctEntryBody = z
  .object({
    clockIn: isoDateTime.optional(),
    clockOut: isoDateTime.optional(),
    note: z.string().trim().min(1, 'A correction note is required').max(500),
  })
  .refine((b) => b.clockIn !== undefined || b.clockOut !== undefined, {
    message: 'Provide clockIn and/or clockOut to correct',
  });

export const idParams = z.object({ id: z.uuid() });
