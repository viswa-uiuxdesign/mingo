import { z } from 'zod';

import {
  ONBOARDING_MIN_INTERESTS,
  OTP_LENGTH,
  PLAN_CATEGORIES,
  REPORT_REASONS,
  TRAVEL_TYPES,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from './constants.ts';

const planCategoryIds = PLAN_CATEGORIES.map((c) => c.id) as [
  (typeof PLAN_CATEGORIES)[number]['id'],
  ...(typeof PLAN_CATEGORIES)[number]['id'][],
];

const travelTypeIds = TRAVEL_TYPES.map((t) => t.id) as [
  (typeof TRAVEL_TYPES)[number]['id'],
  ...(typeof TRAVEL_TYPES)[number]['id'][],
];

const reportReasonIds = REPORT_REASONS.map((r) => r.id) as [
  (typeof REPORT_REASONS)[number]['id'],
  ...(typeof REPORT_REASONS)[number]['id'][],
];

export const otpCodeSchema = z
  .string()
  .trim()
  .regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), `Enter the ${OTP_LENGTH}-digit code.`);

export const emailSchema = z.email('Enter a valid email address.');

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, 'Enter phone number with country code (e.g. +919876543210).');

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(USERNAME_MIN_LENGTH, `Username must be at least ${USERNAME_MIN_LENGTH} characters.`)
  .max(USERNAME_MAX_LENGTH, `Username must be at most ${USERNAME_MAX_LENGTH} characters.`)
  .regex(
    /^[a-z0-9_]+$/,
    'Username can only contain lowercase letters, numbers, and underscores.'
  );

export const profileSetupSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(60),
  username: usernameSchema,
  bio: z.string().trim().max(240).optional().nullable(),
  avatar_url: z.url().optional().nullable(),
});

export const interestsSelectionSchema = z
  .array(z.string().min(1))
  .min(
    ONBOARDING_MIN_INTERESTS,
    `Pick at least ${ONBOARDING_MIN_INTERESTS} interests to continue.`
  );

export const citySelectionSchema = z.object({
  city: z.string().trim().min(2, 'Choose a city.').max(100),
  city_lat: z.number().min(-90).max(90).optional().nullable(),
  city_lng: z.number().min(-180).max(180).optional().nullable(),
});

const basePlanSchema = z.object({
  title: z.string().trim().min(3, 'Add a short title.').max(80),
  description: z.string().trim().max(1000).optional().nullable(),
  category: z.enum(planCategoryIds),
  cover_url: z.url().optional().nullable(),
  meeting_point_name: z.string().trim().min(2, 'Add a public meeting point.').max(140),
  meeting_point_address: z.string().trim().max(240).optional().nullable(),
  meeting_point_city: z.string().trim().min(2, 'Add a city.').max(100),
  meeting_point_lat: z.number().min(-90).max(90).optional().nullable(),
  meeting_point_lng: z.number().min(-180).max(180).optional().nullable(),
  instructions: z.string().trim().max(500).optional().nullable(),
  start_at: z.iso.datetime({ offset: true }),
  end_at: z.iso.datetime({ offset: true }),
  visibility: z.enum(['public', 'private']),
  approval_mode: z.enum(['auto', 'host']),
  capacity: z.number().int().min(2, 'Allow at least 2 participants.').max(500),
  group_id: z.uuid().optional().nullable(),
});

export const createHangoutSchema = basePlanSchema.refine(
  (data) => new Date(data.end_at).getTime() > new Date(data.start_at).getTime(),
  { message: 'End time must be after start time.', path: ['end_at'] }
);

export const tripDestinationSchema = z.object({
  position: z.number().int().min(0),
  name: z.string().trim().min(2).max(140),
  city: z.string().trim().max(100).optional().nullable(),
  lat: z.number().min(-90).max(90).optional().nullable(),
  lng: z.number().min(-180).max(180).optional().nullable(),
});

export const tripItineraryItemSchema = z.object({
  day_number: z.number().int().min(1).max(60),
  start_time: z.string().trim().max(16).optional().nullable(),
  activity: z.string().trim().min(2).max(160),
  place_name: z.string().trim().max(140).optional().nullable(),
  notes: z.string().trim().max(400).optional().nullable(),
  position: z.number().int().min(0).default(0),
});

export const createTripSchema = basePlanSchema
  .extend({
    travel_type: z.enum(travelTypeIds),
    destinations: z.array(tripDestinationSchema).min(1, 'Add at least one destination.'),
    itinerary: z.array(tripItineraryItemSchema).default([]),
  })
  .refine(
    (data) => new Date(data.end_at).getTime() > new Date(data.start_at).getTime(),
    { message: 'End date must be after start date.', path: ['end_at'] }
  );

export const createPostSchema = z
  .object({
    caption: z.string().trim().max(1000).optional().nullable(),
    media_urls: z.array(z.url()).max(10).default([]),
    city: z.string().trim().max(100).optional().nullable(),
    place_label: z.string().trim().max(140).optional().nullable(),
  })
  .refine(
    (data) => (data.caption?.trim().length ?? 0) > 0 || data.media_urls.length > 0,
    { message: 'Add text or at least one photo.' }
  );

export const createMessageSchema = z
  .object({
    group_id: z.uuid(),
    plan_id: z.uuid().optional().nullable(),
    type: z.enum(['text', 'image']),
    body: z.string().trim().max(2000).optional().nullable(),
    media_url: z.url().optional().nullable(),
  })
  .refine(
    (data) =>
      data.type === 'image'
        ? Boolean(data.media_url)
        : Boolean(data.body && data.body.trim().length > 0),
    { message: 'Message cannot be empty.' }
  );

export const createReportSchema = z.object({
  target_type: z.enum(['user', 'post', 'plan', 'message']),
  target_id: z.uuid(),
  reason: z.enum(reportReasonIds),
  details: z.string().trim().max(500).optional().nullable(),
});
