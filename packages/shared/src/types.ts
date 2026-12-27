import type { PlanCategoryId, ReportReason, TravelType } from './constants.ts';

export type UserRole = 'member' | 'moderator' | 'admin';
export type AccountStatus = 'active' | 'suspended' | 'deleted';

export type PlanType = 'hangout' | 'trip';
export type PlanVisibility = 'public' | 'private';
export type PlanApprovalMode = 'auto' | 'host';
export type PlanStatus = 'draft' | 'published' | 'cancelled' | 'completed';

export type ParticipationStatus =
  | 'invited'
  | 'pending'
  | 'confirmed'
  | 'rejected'
  | 'left'
  | 'removed';

export type GroupStatus = 'active' | 'archived';
export type GroupMemberRole = 'host' | 'member';
export type MessageType = 'text' | 'image' | 'system' | 'plan_card';

export type PostStatus = 'active' | 'hidden' | 'deleted';

export type NotificationType =
  | 'new_follower'
  | 'join_request'
  | 'join_approved'
  | 'join_rejected'
  | 'plan_invite'
  | 'plan_updated'
  | 'plan_cancelled'
  | 'new_plan_in_group'
  | 'participant_removed'
  | 'post_like';

export type ReportTargetType = 'user' | 'post' | 'plan' | 'message';
export type ReportStatus = 'open' | 'in_review' | 'actioned' | 'dismissed';

export interface Profile {
  id: string;
  name: string;
  username: string;
  avatar_url: string | null;
  bio: string | null;
  city: string | null;
  city_lat: number | null;
  city_lng: number | null;
  onboarding_completed: boolean;
  role: UserRole;
  status: AccountStatus;
  created_at: string;
  updated_at: string;
}

export interface Interest {
  id: string;
  slug: string;
  label: string;
  icon_name: string | null;
  sort_order: number;
}

export interface ChatGroup {
  id: string;
  name: string;
  cover_url: string | null;
  created_by: string | null;
  origin_plan_id: string | null;
  status: GroupStatus;
  created_at: string;
  updated_at: string;
}

export interface GroupMember {
  group_id: string;
  user_id: string;
  role: GroupMemberRole;
  muted_until: string | null;
  joined_at: string;
  left_at: string | null;
}

/**
 * Note: Budget and ID-verification fields are intentionally excluded from MVP
 * per owner decisions. A plan optionally links to a persistent `group_id` so
 * group chats remain open after a plan ends and can spawn future plans.
 */
export interface Plan {
  id: string;
  group_id: string | null;
  type: PlanType;
  host_id: string;
  title: string;
  description: string | null;
  category: PlanCategoryId;
  cover_url: string | null;
  meeting_point_name: string;
  meeting_point_address: string | null;
  meeting_point_city: string;
  meeting_point_lat: number | null;
  meeting_point_lng: number | null;
  instructions: string | null;
  travel_type: TravelType | null;
  start_at: string;
  end_at: string;
  visibility: PlanVisibility;
  approval_mode: PlanApprovalMode;
  capacity: number;
  status: PlanStatus;
  created_at: string;
  updated_at: string;
}

export interface TripDestination {
  id: string;
  plan_id: string;
  position: number;
  name: string;
  city: string | null;
  lat: number | null;
  lng: number | null;
  created_at: string;
}

export interface TripItineraryItem {
  id: string;
  plan_id: string;
  day_number: number;
  start_time: string | null;
  activity: string;
  place_name: string | null;
  notes: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface PlanParticipant {
  plan_id: string;
  user_id: string;
  status: ParticipationStatus;
  updated_at: string;
  created_at: string;
}

export interface Post {
  id: string;
  author_id: string;
  caption: string | null;
  media_urls: string[];
  city: string | null;
  place_label: string | null;
  status: PostStatus;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  group_id: string;
  plan_id: string | null;
  sender_id: string | null;
  type: MessageType;
  body: string | null;
  media_url: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  category: 'social' | 'plans' | 'invites';
  type: NotificationType;
  actor_id: string | null;
  target_type: 'user' | 'post' | 'plan' | 'group' | null;
  target_id: string | null;
  title: string;
  body: string | null;
  read_at: string | null;
  created_at: string;
}

export interface NotificationPreferences {
  user_id: string;
  social_enabled: boolean;
  plans_enabled: boolean;
  invites_enabled: boolean;
  chat_enabled: boolean;
  updated_at: string;
}

export interface Report {
  id: string;
  reporter_id: string | null;
  target_type: ReportTargetType;
  target_id: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  reviewed_by: string | null;
  resolution_note: string | null;
  created_at: string;
  resolved_at: string | null;
}

export type JoinButtonState =
  | { kind: 'join'; label: 'Join' }
  | { kind: 'request'; label: 'Request to join' }
  | { kind: 'pending'; label: 'Pending' }
  | { kind: 'view_plan'; label: 'View plan' }
  | { kind: 'rejected'; label: 'Rejected' }
  | { kind: 'full'; label: 'Full' }
  | { kind: 'invited'; label: 'Respond to invite' };

export function resolveJoinButtonState(params: {
  participationStatus: ParticipationStatus | null;
  approvalMode: PlanApprovalMode;
  confirmedCount: number;
  capacity: number;
}): JoinButtonState {
  const { participationStatus, approvalMode, confirmedCount, capacity } = params;

  if (participationStatus === 'confirmed') {
    return { kind: 'view_plan', label: 'View plan' };
  }
  if (participationStatus === 'pending') {
    return { kind: 'pending', label: 'Pending' };
  }
  if (participationStatus === 'rejected') {
    return { kind: 'rejected', label: 'Rejected' };
  }
  if (participationStatus === 'invited') {
    return { kind: 'invited', label: 'Respond to invite' };
  }
  if (confirmedCount >= capacity) {
    return { kind: 'full', label: 'Full' };
  }
  if (approvalMode === 'auto') {
    return { kind: 'join', label: 'Join' };
  }
  return { kind: 'request', label: 'Request to join' };
}
