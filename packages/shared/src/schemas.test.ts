import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createHangoutSchema,
  createReportSchema,
  createTripSchema,
  interestsSelectionSchema,
  otpCodeSchema,
  resolveJoinButtonState,
  usernameSchema,
} from './index.ts';

test('OTP code enforces exactly 6 digits', () => {
  assert.equal(otpCodeSchema.safeParse('123456').success, true);
  assert.equal(otpCodeSchema.safeParse('12345').success, false);
  assert.equal(otpCodeSchema.safeParse('12ab56').success, false);
});

test('username normalizes lowercase and validates format', () => {
  const parsed = usernameSchema.parse('MinGo_User1');
  assert.equal(parsed, 'mingo_user1');
  assert.equal(usernameSchema.safeParse('ab').success, false);
  assert.equal(usernameSchema.safeParse('bad user').success, false);
});

test('onboarding requires at least 3 interests', () => {
  assert.equal(interestsSelectionSchema.safeParse(['coffee', 'hikes']).success, false);
  assert.equal(
    interestsSelectionSchema.safeParse(['coffee', 'hikes', 'music']).success,
    true
  );
});

test('hangout rejects end time before start time and excludes budget field', () => {
  const invalid = createHangoutSchema.safeParse({
    title: 'Sunset Walk',
    category: 'outdoors',
    meeting_point_name: 'Cubbon Park Gate',
    meeting_point_city: 'Bengaluru',
    start_at: '2026-12-30T18:00:00+05:30',
    end_at: '2026-12-30T17:00:00+05:30',
    visibility: 'public',
    approval_mode: 'auto',
    capacity: 8,
  });
  assert.equal(invalid.success, false);

  const valid = createHangoutSchema.safeParse({
    title: 'Sunset Walk',
    category: 'outdoors',
    meeting_point_name: 'Cubbon Park Gate',
    meeting_point_city: 'Bengaluru',
    start_at: '2026-12-30T17:00:00+05:30',
    end_at: '2026-12-30T19:00:00+05:30',
    visibility: 'public',
    approval_mode: 'auto',
    capacity: 8,
    group_id: '550e8400-e29b-41d4-a716-446655440000',
  });
  assert.equal(valid.success, true);
  assert.equal('budget' in (valid.data as Record<string, unknown>), false);
});

test('trip requires at least one destination', () => {
  const missingDest = createTripSchema.safeParse({
    title: 'Coorg Weekend',
    category: 'weekend',
    meeting_point_name: 'MG Road Metro',
    meeting_point_city: 'Bengaluru',
    start_at: '2027-01-10T06:00:00+05:30',
    end_at: '2027-01-12T20:00:00+05:30',
    visibility: 'public',
    approval_mode: 'host',
    capacity: 6,
    travel_type: 'road_trip',
    destinations: [],
  });
  assert.equal(missingDest.success, false);
});

test('report schema accepts valid target and reason', () => {
  const parsed = createReportSchema.safeParse({
    target_type: 'plan',
    target_id: '550e8400-e29b-41d4-a716-446655440000',
    reason: 'unsafe_meetup',
    details: 'Location is not a public place.',
  });
  assert.equal(parsed.success, true);
});

test('resolveJoinButtonState covers every PRD table state', () => {
  assert.equal(
    resolveJoinButtonState({
      participationStatus: null,
      approvalMode: 'auto',
      confirmedCount: 2,
      capacity: 5,
    }).label,
    'Join'
  );
  assert.equal(
    resolveJoinButtonState({
      participationStatus: null,
      approvalMode: 'host',
      confirmedCount: 2,
      capacity: 5,
    }).label,
    'Request to join'
  );
  assert.equal(
    resolveJoinButtonState({
      participationStatus: 'pending',
      approvalMode: 'host',
      confirmedCount: 2,
      capacity: 5,
    }).label,
    'Pending'
  );
  assert.equal(
    resolveJoinButtonState({
      participationStatus: 'confirmed',
      approvalMode: 'host',
      confirmedCount: 5,
      capacity: 5,
    }).label,
    'View plan'
  );
  assert.equal(
    resolveJoinButtonState({
      participationStatus: 'rejected',
      approvalMode: 'host',
      confirmedCount: 2,
      capacity: 5,
    }).label,
    'Rejected'
  );
  assert.equal(
    resolveJoinButtonState({
      participationStatus: null,
      approvalMode: 'auto',
      confirmedCount: 5,
      capacity: 5,
    }).label,
    'Full'
  );
  assert.equal(
    resolveJoinButtonState({
      participationStatus: 'invited',
      approvalMode: 'host',
      confirmedCount: 5,
      capacity: 5,
    }).label,
    'Respond to invite'
  );
});
