import { z } from 'zod';
import { parseDateString } from './dates.js';

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_MEMBER_PHOTO_BYTES = 500 * 1024; // 500 KB (compressed member photo)
export const MAX_RAW_UPLOAD_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB raw input before client compression
export const MEMBER_PHOTO_KEY_REGEX = /^members\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/i;

export const paymentMethodSchema = z.enum(['cash', 'upi', 'other']);
export const durationUnitSchema = z.enum(['days', 'months']);
export const adminRoleSchema = z.enum(['super_admin', 'admin']);

export const calendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.')
  .refine((val) => {
    try {
      parseDateString(val);
      return true;
    } catch {
      return false;
    }
  }, 'Please enter a valid calendar date.');

export const memberPhotoPresignSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp'], {
    errorMap: () => ({ message: 'Only JPEG, PNG, and WebP images are allowed.' }),
  }),
  fileSize: z
    .number()
    .int()
    .positive('File size must be greater than zero.')
    .max(MAX_MEMBER_PHOTO_BYTES, 'Compressed member photograph must not exceed 500 KB.'),
});

export const membershipPlanSchema = z.object({
  name: z.string().trim().min(2, 'Plan name is required.').max(100),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(1000),
  price: z.coerce.number().positive('Price must be greater than zero.').max(1000000),
  durationValue: z.coerce.number().int().positive('Duration must be at least 1.').max(1200),
  durationUnit: durationUnitSchema,
  isActive: z.boolean().default(true),
});

export const approveMembershipSchema = z.object({
  planId: z.string().uuid('Please select a valid membership plan.'),
  paymentMethod: paymentMethodSchema,
  startDate: calendarDateSchema.optional(),
  paymentConfirmed: z.literal(true, {
    errorMap: () => ({ message: 'Confirm that in-person payment has been received before approving.' }),
  }),
});

export const adminCreateMemberSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120, 'Full name must be at most 120 characters.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.')
    .max(254, 'Email address is too long.'),
  countryCode: z.string().trim().min(2).max(5),
  mobileNumber: z.string().trim().min(6).max(20),
  profileImageKey: z
    .string()
    .trim()
    .regex(MEMBER_PHOTO_KEY_REGEX, 'Invalid uploaded photograph reference.')
    .nullable()
    .optional(),
  planId: z.string().uuid('Please select a valid membership plan.'),
  paymentMethod: paymentMethodSchema,
  startDate: calendarDateSchema.optional(),
  paymentConfirmed: z.literal(true, {
    errorMap: () => ({ message: 'Confirm that in-person payment has been received before creating member.' }),
  }),
});
