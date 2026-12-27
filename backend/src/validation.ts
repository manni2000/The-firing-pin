import { z } from "zod";
export const oid = z.string().regex(/^[a-f0-9]{24}$/i);
export const dateSchema = z.iso.date();
export const reviewSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/).refine(v => v.replace(/\D/g, "").length >= 7),
  email: z.email().max(254),
  experience: z.string().trim().min(10).max(2000),
  rating: z.number().int().min(1).max(5),
});
export const activitySchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  description: z.string().max(1000),
  basePrice: z.number().int().min(1).max(1000000),
  weekendPrice: z.number().int().min(1).nullable().optional(),
  originalPrice: z.number().int().min(1).max(1000000).nullable().optional(),
  durationMinutes: z.number().int().min(1).max(240),
  shotCount: z.number().int().min(1).nullable().optional(),
  minAge: z.number().int().min(0).max(99),
  maxParticipants: z.number().int().min(1).max(100),
  equipmentCapacity: z.number().int().min(1).max(100),
  category: z.string().max(50),
  isActive: z.boolean(),
  sortOrder: z.number().int(),
});
export const holdSchema = z.object({
  slotId: oid,
  participantCount: z.number().int().min(1).max(20),
  activities: z
    .array(
      z.object({ activityId: oid, quantity: z.number().int().min(1).max(20) }),
    )
    .min(1)
    .max(20),
  guestDetails: z.object({
    fullName: z.string().trim().min(2).max(100),
    email: z.email().optional(),
    phone: z.string().regex(/^(\+91)?[6-9]\d{9}$/),
  }),
  instructions: z.string().max(1000).default(""),
  acceptTerms: z.literal(true),
  marketingConsent: z.boolean().default(false),
  requestKey: z.uuid(),
});
export const onlineHoldSchema = holdSchema.extend({
  confirmsMinimumAge: z.boolean().optional(),
});
export const settingsSchema = z
  .object({
    openHour: z.number().int().min(0).max(23),
    closeHour: z.number().int().min(1).max(24),
    duration: z.number().int().min(15).max(240),
    buffer: z.number().int().min(0).max(120),
    capacity: z.number().int().min(1).max(100),
    bookingLimit: z.number().int().min(0).max(100).optional(),
    horizon: z.number().int().min(1).max(365),
    cutoffMinutes: z.number().int().min(0).max(1440),
    holdMinutes: z.number().int().min(1).max(30),
    bookingEnabled: z.boolean().optional(),
    bookingComingSoon: z.boolean().optional(),
    closedWeekdays: z.array(z.number().int().min(0).max(6)),
    blockedDates: z.array(dateSchema),
    taxRate: z.number().min(0).max(100),
    serviceCharge: z.number().int().min(0),
  })
  .refine(
    (v) => v.closeHour > v.openHour,
    "Closing hour must follow opening hour",
  );
