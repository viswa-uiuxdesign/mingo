export const APP_NAME = 'MinGo';
export const APP_TAGLINE = 'Discover. Connect. Plan.';

export const ONBOARDING_MIN_INTERESTS = 3;
export const OTP_LENGTH = 6;
export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 24;
export const MIN_TOUCH_TARGET_PT = 44;

export const PLAN_CATEGORIES = [
  { id: 'coffee', label: 'Coffee & Cafes' },
  { id: 'food', label: 'Food & Dining' },
  { id: 'outdoors', label: 'Outdoors & Hikes' },
  { id: 'music', label: 'Music & Nightlife' },
  { id: 'sports', label: 'Sports & Fitness' },
  { id: 'arts', label: 'Arts & Culture' },
  { id: 'learning', label: 'Workshops & Talks' },
  { id: 'wellness', label: 'Wellness' },
  { id: 'weekend', label: 'Weekend Getaways' },
  { id: 'adventure', label: 'Adventure' },
  { id: 'photography', label: 'Photography' },
  { id: 'gaming', label: 'Games & Hangouts' },
] as const;

export type PlanCategoryId = (typeof PLAN_CATEGORIES)[number]['id'];

export const TRAVEL_TYPES = [
  { id: 'road_trip', label: 'Road Trip' },
  { id: 'backpacking', label: 'Backpacking' },
  { id: 'relaxing', label: 'Relaxed Getaway' },
  { id: 'adventure', label: 'Adventure' },
  { id: 'cultural', label: 'Culture & Heritage' },
  { id: 'mixed', label: 'Mixed' },
] as const;

export type TravelType = (typeof TRAVEL_TYPES)[number]['id'];

export const REPORT_REASONS = [
  { id: 'spam', label: 'Spam or scam' },
  { id: 'harassment', label: 'Harassment or bullying' },
  { id: 'hate_speech', label: 'Hate speech or discrimination' },
  { id: 'inappropriate', label: 'Inappropriate or unsafe content' },
  { id: 'impersonation', label: 'Fake profile or impersonation' },
  { id: 'unsafe_meetup', label: 'Unsafe meeting point or activity' },
  { id: 'other', label: 'Other' },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]['id'];

export const EXPLORE_FEEDS = ['for_you', 'following', 'nearby'] as const;
export type ExploreFeed = (typeof EXPLORE_FEEDS)[number];

export const SEARCH_TABS = [
  'all',
  'people',
  'places',
  'posts',
  'hangouts',
  'trips',
] as const;
export type SearchTab = (typeof SEARCH_TABS)[number];

export const MY_PLANS_TABS = [
  'upcoming',
  'created',
  'joined',
  'requests',
  'past',
] as const;
export type MyPlansTab = (typeof MY_PLANS_TABS)[number];

export const NOTIFICATION_CATEGORIES = [
  'all',
  'social',
  'plans',
  'invites',
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const REPORT_SLA_WARNING_HOURS = 24;
export const REPORT_SLA_OVERDUE_HOURS = 48;

export const ANALYTICS_WINDOWS = [7, 30, 90] as const;
export type AnalyticsWindow = (typeof ANALYTICS_WINDOWS)[number];

