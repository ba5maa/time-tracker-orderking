import { z } from 'zod';

const isoDateTime = z.iso.datetime({ offset: true });

export const myShiftsQuery = z.object({
  from: isoDateTime.optional(),
  to: isoDateTime.optional(),
});

export const listShiftsQuery = z.object({
  userId: z.uuid().optional(),
  /** Any date inside the week; the week is Monday 00:00 UTC to the next Monday. */
  weekStart: z.iso.date().optional(),
  /** Exact range on planned_start; takes precedence over weekStart. Lets clients use their local week. */
  from: isoDateTime.optional(),
  to: isoDateTime.optional(),
});

export const createShiftBody = z
  .object({
    userId: z.uuid(),
    plannedStart: isoDateTime,
    plannedEnd: isoDateTime,
    location: z.string().trim().max(200).default(''),
  })
  .refine((b) => new Date(b.plannedEnd) > new Date(b.plannedStart), {
    message: 'plannedEnd must be after plannedStart',
    path: ['plannedEnd'],
  });

export const updateShiftBody = z
  .object({
    plannedStart: isoDateTime.optional(),
    plannedEnd: isoDateTime.optional(),
    location: z.string().trim().max(200).optional(),
    status: z.enum(['scheduled', 'cancelled']).optional(),
  })
  .refine((b) => Object.values(b).some((v) => v !== undefined), {
    message: 'Provide at least one field to update',
  });

export const idParams = z.object({ id: z.uuid() });
