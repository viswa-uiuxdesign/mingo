import type {
  AccountStatus,
  AnalyticsWindow,
  PlanStatus,
  PlanType,
  PlanVisibility,
  PostStatus,
  ReportStatus,
  ReportTargetType,
  UserRole,
} from '@mingo/shared';

export interface AdminUserRecord {
  id: string;
  name: string;
  username: string;
  city: string;
  role: UserRole;
  status: AccountStatus;
  onboardingCompleted: boolean;
  hostedPlansCount: number;
  postsCount: number;
  reportsAgainstCount: number;
  warningsCount: number;
  createdAt: string;
  lastActiveAt: string;
  avatarBg?: string;
}

export interface AdminPlanParticipant {
  userId: string;
  name: string;
  username: string;
  status: 'confirmed' | 'pending' | 'invited';
}

export interface AdminPlanRecord {
  id: string;
  type: PlanType;
  title: string;
  category: string;
  hostId: string;
  hostName: string;
  hostUsername: string;
  city: string;
  visibility: PlanVisibility;
  status: PlanStatus;
  capacity: number;
  confirmedCount: number;
  startAt: string;
  endAt: string;
  createdAt: string;
  participants: AdminPlanParticipant[];
  imageUrl?: string;
}

export interface AdminPostRecord {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  city: string;
  placeLabel: string;
  caption: string;
  status: PostStatus;
  likesCount: number;
  reportsCount: number;
  createdAt: string;
  accentTone: 'rose' | 'forest' | 'amber' | 'slate';
  imageUrl?: string;
}

export interface AdminMessageContextRow {
  id: string;
  groupId: string;
  senderName: string;
  senderUsername: string;
  type: 'text' | 'image' | 'system' | 'plan_card';
  body: string;
  createdAt: string;
  isReported: boolean;
}

export interface AdminReportRecord {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  resolutionNote: string | null;
  reviewedBy: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface AdminAuditLogRecord {
  id: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  createdAt: string;
  cancelledPlans?: number;
}

export interface AdminAnalyticsSeriesPoint {
  date: string;
  signups: number;
  plans: number;
}

export interface AdminCityMetric {
  city: string;
  users: number;
  plans: number;
}

export interface AdminAnalyticsSummary {
  windowDays: AnalyticsWindow;
  totalUsers: number;
  activeUsers: number;
  onboardingRate: number;
  plansCreated: number;
  joinRate: number;
  openReports: number;
  reportsPer100Plans: number;
  series: AdminAnalyticsSeriesPoint[];
  topCities: AdminCityMetric[];
}

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const daysFromNow = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

export function buildDemoUsers(): AdminUserRecord[] {
  return [
    {
      id: 'u-aarav',
      name: 'Aarav Sharma',
      username: 'aarav_blr',
      city: 'Bengaluru',
      role: 'member',
      status: 'active',
      onboardingCompleted: true,
      hostedPlansCount: 6,
      postsCount: 9,
      reportsAgainstCount: 0,
      warningsCount: 0,
      createdAt: daysAgo(46),
      lastActiveAt: hoursAgo(2),
    },
    {
      id: 'u-aanya',
      name: 'Aanya Rao',
      username: 'aanyarao',
      city: 'Bengaluru',
      role: 'member',
      status: 'active',
      onboardingCompleted: true,
      hostedPlansCount: 4,
      postsCount: 14,
      reportsAgainstCount: 0,
      warningsCount: 0,
      createdAt: daysAgo(62),
      lastActiveAt: hoursAgo(5),
    },
    {
      id: 'u-rohan',
      name: 'Rohan Mehta',
      username: 'rohan_rides',
      city: 'Mumbai',
      role: 'member',
      status: 'active',
      onboardingCompleted: true,
      hostedPlansCount: 3,
      postsCount: 4,
      reportsAgainstCount: 2,
      warningsCount: 1,
      createdAt: daysAgo(29),
      lastActiveAt: hoursAgo(1),
    },
    {
      id: 'u-meera',
      name: 'Meera Nair',
      username: 'meera_trails',
      city: 'Kochi',
      role: 'member',
      status: 'active',
      onboardingCompleted: true,
      hostedPlansCount: 5,
      postsCount: 11,
      reportsAgainstCount: 0,
      warningsCount: 0,
      createdAt: daysAgo(71),
      lastActiveAt: hoursAgo(9),
    },
    {
      id: 'u-vikram',
      name: 'Vikram Verma',
      username: 'vik_deals99',
      city: 'Delhi',
      role: 'member',
      status: 'active',
      onboardingCompleted: true,
      hostedPlansCount: 2,
      postsCount: 6,
      reportsAgainstCount: 3,
      warningsCount: 1,
      createdAt: daysAgo(12),
      lastActiveAt: hoursAgo(3),
    },
    {
      id: 'u-priya',
      name: 'Priya Iyer',
      username: 'priya_pune',
      city: 'Pune',
      role: 'member',
      status: 'suspended',
      onboardingCompleted: true,
      hostedPlansCount: 1,
      postsCount: 2,
      reportsAgainstCount: 4,
      warningsCount: 2,
      createdAt: daysAgo(35),
      lastActiveAt: daysAgo(3),
    },
    {
      id: 'u-kabir',
      name: 'Kabir Das',
      username: 'kabir_hyd',
      city: 'Hyderabad',
      role: 'member',
      status: 'active',
      onboardingCompleted: false,
      hostedPlansCount: 0,
      postsCount: 0,
      reportsAgainstCount: 0,
      warningsCount: 0,
      createdAt: daysAgo(4),
      lastActiveAt: daysAgo(1),
    },
    {
      id: 'u-dev',
      name: 'Devika Menon',
      username: 'devika_mod',
      city: 'Bengaluru',
      role: 'moderator',
      status: 'active',
      onboardingCompleted: true,
      hostedPlansCount: 1,
      postsCount: 3,
      reportsAgainstCount: 0,
      warningsCount: 0,
      createdAt: daysAgo(110),
      lastActiveAt: hoursAgo(1),
    },
    {
      id: 'u-admin',
      name: 'Anika Kulkarni',
      username: 'anika_admin',
      city: 'Bengaluru',
      role: 'admin',
      status: 'active',
      onboardingCompleted: true,
      hostedPlansCount: 0,
      postsCount: 1,
      reportsAgainstCount: 0,
      warningsCount: 0,
      createdAt: daysAgo(150),
      lastActiveAt: hoursAgo(0.2),
    },
  ];
}

export function buildDemoPlans(): AdminPlanRecord[] {
  return [
    {
      id: 'p-coffee',
      imageUrl: '/demo/hangout_cafe.jpg',
      type: 'hangout',
      title: 'Sunday Specialty Coffee Walk',
      category: 'coffee',
      hostId: 'u-aanya',
      hostName: 'Aanya Rao',
      hostUsername: 'aanyarao',
      city: 'Bengaluru',
      visibility: 'public',
      status: 'published',
      capacity: 10,
      confirmedCount: 7,
      startAt: daysFromNow(2),
      endAt: daysFromNow(2),
      createdAt: daysAgo(5),
      participants: [
        { userId: 'u-aanya', name: 'Aanya Rao', username: 'aanyarao', status: 'confirmed' },
        { userId: 'u-aarav', name: 'Aarav Sharma', username: 'aarav_blr', status: 'confirmed' },
        { userId: 'u-meera', name: 'Meera Nair', username: 'meera_trails', status: 'confirmed' },
        { userId: 'u-rohan', name: 'Rohan Mehta', username: 'rohan_rides', status: 'pending' },
      ],
    },
    {
      id: 'p-coorg',
      imageUrl: '/demo/trip_hills.jpg',
      type: 'trip',
      title: 'Coorg Coffee Estates Weekend Drive',
      category: 'weekend',
      hostId: 'u-aarav',
      hostName: 'Aarav Sharma',
      hostUsername: 'aarav_blr',
      city: 'Bengaluru',
      visibility: 'public',
      status: 'published',
      capacity: 8,
      confirmedCount: 6,
      startAt: daysFromNow(6),
      endAt: daysFromNow(8),
      createdAt: daysAgo(9),
      participants: [
        { userId: 'u-aarav', name: 'Aarav Sharma', username: 'aarav_blr', status: 'confirmed' },
        { userId: 'u-aanya', name: 'Aanya Rao', username: 'aanyarao', status: 'confirmed' },
        { userId: 'u-meera', name: 'Meera Nair', username: 'meera_trails', status: 'confirmed' },
      ],
    },
    {
      id: 'p-warehouse',
      imageUrl: '/demo/rooftop_music.jpg',
      type: 'hangout',
      title: 'Late-Night Warehouse Meetup (Unverified Location)',
      category: 'music',
      hostId: 'u-vikram',
      hostName: 'Vikram Verma',
      hostUsername: 'vik_deals99',
      city: 'Delhi',
      visibility: 'public',
      status: 'published',
      capacity: 40,
      confirmedCount: 12,
      startAt: daysFromNow(3),
      endAt: daysFromNow(3),
      createdAt: daysAgo(3),
      participants: [
        { userId: 'u-vikram', name: 'Vikram Verma', username: 'vik_deals99', status: 'confirmed' },
        { userId: 'u-rohan', name: 'Rohan Mehta', username: 'rohan_rides', status: 'confirmed' },
      ],
    },
    {
      id: 'p-marine',
      imageUrl: '/demo/marine_run.jpg',
      type: 'hangout',
      title: 'Marine Drive Sunset Run',
      category: 'sports',
      hostId: 'u-rohan',
      hostName: 'Rohan Mehta',
      hostUsername: 'rohan_rides',
      city: 'Mumbai',
      visibility: 'private',
      status: 'published',
      capacity: 12,
      confirmedCount: 5,
      startAt: daysFromNow(4),
      endAt: daysFromNow(4),
      createdAt: daysAgo(7),
      participants: [
        { userId: 'u-rohan', name: 'Rohan Mehta', username: 'rohan_rides', status: 'confirmed' },
        { userId: 'u-aarav', name: 'Aarav Sharma', username: 'aarav_blr', status: 'invited' },
      ],
    },
    {
      id: 'p-munnar',
      imageUrl: '/demo/trip_hills.jpg',
      type: 'trip',
      title: 'Munnar Tea Hills Photo Retreat',
      category: 'photography',
      hostId: 'u-meera',
      hostName: 'Meera Nair',
      hostUsername: 'meera_trails',
      city: 'Kochi',
      visibility: 'public',
      status: 'completed',
      capacity: 6,
      confirmedCount: 6,
      startAt: daysAgo(14),
      endAt: daysAgo(12),
      createdAt: daysAgo(30),
      participants: [
        { userId: 'u-meera', name: 'Meera Nair', username: 'meera_trails', status: 'confirmed' },
      ],
    },
  ];
}

export function buildDemoPosts(): AdminPostRecord[] {
  return [
    {
      id: 'post-promo',
      imageUrl: '/demo/rooftop_music.jpg',
      authorId: 'u-vikram',
      authorName: 'Vikram Verma',
      authorUsername: 'vik_deals99',
      city: 'Delhi',
      placeLabel: 'Connaught Place',
      caption: 'DM me on external chat for guaranteed crypto returns and VIP passes! Limited seats!!',
      status: 'active',
      likesCount: 2,
      reportsCount: 3,
      createdAt: hoursAgo(53),
      accentTone: 'rose',
    },
    {
      id: 'post-latte',
      imageUrl: '/demo/hangout_cafe.jpg',
      authorId: 'u-aanya',
      authorName: 'Aanya Rao',
      authorUsername: 'aanyarao',
      city: 'Bengaluru',
      placeLabel: 'Araku Coffee, Indiranagar',
      caption: 'Slow Sunday pour-overs and four new friends from the coffee walk. Doing this again next weekend!',
      status: 'active',
      likesCount: 48,
      reportsCount: 0,
      createdAt: hoursAgo(18),
      accentTone: 'amber',
    },
    {
      id: 'post-coorg',
      imageUrl: '/demo/trip_hills.jpg',
      authorId: 'u-meera',
      authorName: 'Meera Nair',
      authorUsername: 'meera_trails',
      city: 'Kochi',
      placeLabel: 'Eravikulam Viewpoint',
      caption: 'Golden hour mist over the hills after our 6 AM sunrise trek.',
      status: 'active',
      likesCount: 73,
      reportsCount: 0,
      createdAt: daysAgo(2),
      accentTone: 'forest',
    },
    {
      id: 'post-hidden',
      imageUrl: '/demo/marine_run.jpg',
      authorId: 'u-priya',
      authorName: 'Priya Iyer',
      authorUsername: 'priya_pune',
      city: 'Pune',
      placeLabel: 'Koregaon Park',
      caption: 'Unsolicited referral spam link removed after community reports.',
      status: 'hidden',
      likesCount: 1,
      reportsCount: 2,
      createdAt: daysAgo(6),
      accentTone: 'slate',
    },
  ];
}

export function buildDemoReports(): AdminReportRecord[] {
  return [
    {
      id: 'rep-1',
      reporterId: 'u-aanya',
      reporterName: 'Aanya Rao',
      targetType: 'post',
      targetId: 'post-promo',
      reason: 'spam',
      details: 'Off-platform crypto scam link posted in Community feed.',
      status: 'open',
      resolutionNote: null,
      reviewedBy: null,
      createdAt: hoursAgo(53),
      resolvedAt: null,
    },
    {
      id: 'rep-2',
      reporterId: 'u-aarav',
      reporterName: 'Aarav Sharma',
      targetType: 'post',
      targetId: 'post-promo',
      reason: 'spam',
      details: 'Same user spamming VIP promo posts.',
      status: 'open',
      resolutionNote: null,
      reviewedBy: null,
      createdAt: hoursAgo(31),
      resolvedAt: null,
    },
    {
      id: 'rep-3',
      reporterId: 'u-meera',
      reporterName: 'Meera Nair',
      targetType: 'post',
      targetId: 'post-promo',
      reason: 'inappropriate',
      details: 'Looks like a financial scam.',
      status: 'open',
      resolutionNote: null,
      reviewedBy: null,
      createdAt: hoursAgo(12),
      resolvedAt: null,
    },
    {
      id: 'rep-4',
      reporterId: 'u-aarav',
      reporterName: 'Aarav Sharma',
      targetType: 'message',
      targetId: 'msg-flagged-1',
      reason: 'harassment',
      details: 'Aggressive personal insult directed at another member in the Marine Drive group chat.',
      status: 'open',
      resolutionNote: null,
      reviewedBy: null,
      createdAt: hoursAgo(29),
      resolvedAt: null,
    },
    {
      id: 'rep-5',
      reporterId: 'u-meera',
      reporterName: 'Meera Nair',
      targetType: 'plan',
      targetId: 'p-warehouse',
      reason: 'unsafe_meetup',
      details: 'Private industrial warehouse address with no public meeting point or lights.',
      status: 'in_review',
      resolutionNote: null,
      reviewedBy: 'u-dev',
      createdAt: hoursAgo(16),
      resolvedAt: null,
    },
    {
      id: 'rep-6',
      reporterId: 'u-aanya',
      reporterName: 'Aanya Rao',
      targetType: 'user',
      targetId: 'u-vikram',
      reason: 'impersonation',
      details: 'Multiple accounts posting identical promo content.',
      status: 'open',
      resolutionNote: null,
      reviewedBy: null,
      createdAt: hoursAgo(8),
      resolvedAt: null,
    },
    {
      id: 'rep-7',
      reporterId: 'u-rohan',
      reporterName: 'Rohan Mehta',
      targetType: 'post',
      targetId: 'post-hidden',
      reason: 'spam',
      details: 'Referral spam.',
      status: 'actioned',
      resolutionNote: 'Post hidden and author warned.',
      reviewedBy: 'u-dev',
      createdAt: daysAgo(6),
      resolvedAt: daysAgo(5),
    },
  ];
}

export function buildDemoMessageContext(): Record<string, AdminMessageContextRow[]> {
  return {
    'msg-flagged-1': [
      { id: 'm-1', groupId: 'g-marine', senderName: 'Aarav Sharma', senderUsername: 'aarav_blr', type: 'text', body: 'Should we meet near the NCPA steps around 5:30 PM?', createdAt: hoursAgo(30.5), isReported: false },
      { id: 'm-2', groupId: 'g-marine', senderName: 'Meera Nair', senderUsername: 'meera_trails', type: 'text', body: 'Sounds good! I might be 10 mins late because of traffic.', createdAt: hoursAgo(30.2), isReported: false },
      { id: 'm-3', groupId: 'g-marine', senderName: 'Aanya Rao', senderUsername: 'aanyarao', type: 'text', body: 'No worries, we can grab water while waiting.', createdAt: hoursAgo(29.8), isReported: false },
      { id: 'm-4', groupId: 'g-marine', senderName: 'Rohan Mehta', senderUsername: 'rohan_rides', type: 'text', body: 'If you keep showing up late just stop coming — nobody cares to wait for you.', createdAt: hoursAgo(29.1), isReported: true },
      { id: 'm-5', groupId: 'g-marine', senderName: 'Aarav Sharma', senderUsername: 'aarav_blr', type: 'text', body: 'Hey, keep it respectful in the group chat please.', createdAt: hoursAgo(29.0), isReported: false },
      { id: 'm-6', groupId: 'g-marine', senderName: 'Meera Nair', senderUsername: 'meera_trails', type: 'text', body: 'Going to sit this one out, thanks.', createdAt: hoursAgo(28.8), isReported: false },
    ],
  };
}

export function buildDemoAuditLogs(): AdminAuditLogRecord[] {
  return [
    {
      id: 'aud-1',
      actorName: 'Anika Kulkarni',
      actorRole: 'admin',
      action: 'user_suspended',
      targetType: 'user',
      targetId: 'u-priya',
      reason: 'Repeated spam reports after two formal warnings.',
      createdAt: daysAgo(3),
      cancelledPlans: 1,
    },
    {
      id: 'aud-2',
      actorName: 'Devika Menon',
      actorRole: 'moderator',
      action: 'post_hidden',
      targetType: 'post',
      targetId: 'post-hidden',
      reason: 'Unsolicited referral spam link violating community guidelines.',
      createdAt: daysAgo(5),
    },
    {
      id: 'aud-3',
      actorName: 'Devika Menon',
      actorRole: 'moderator',
      action: 'user_warned',
      targetType: 'user',
      targetId: 'u-vikram',
      reason: 'First warning for promotional spam in public feeds.',
      createdAt: daysAgo(6),
    },
  ];
}

export function buildDemoAnalytics(
  windowDays: AnalyticsWindow,
  users: AdminUserRecord[],
  plans: AdminPlanRecord[],
  reports: AdminReportRecord[]
): AdminAnalyticsSummary {
  const series: AdminAnalyticsSeriesPoint[] = [];
  for (let i = windowDays - 1; i >= 0; i--) {
    const dt = new Date(Date.now() - i * 86_400_000);
    const label = dt.toISOString().slice(5, 10);
    // Deterministic editorial curve scaled by window
    const wave = Math.sin((windowDays - i) * 0.45) * 4 + Math.cos(i * 0.25) * 2;
    const signups = Math.max(4, Math.round(14 + wave + (windowDays - i) * 0.14));
    const plansCount = Math.max(1, Math.round(4 + wave * 0.35 + (windowDays - i) * 0.05));
    series.push({ date: label, signups, plans: plansCount });
  }

  const openReports = reports.filter((r) => r.status === 'open' || r.status === 'in_review').length;
  const totalPlansWindow = series.reduce((acc, s) => acc + s.plans, 0);
  const reportsPer100 =
    totalPlansWindow === 0 ? 0 : Number(((reports.length * 100) / totalPlansWindow).toFixed(1));

  const cityMap = new Map<string, { users: number; plans: number }>();
  const baseCities: AdminCityMetric[] = [
    { city: 'Bengaluru', users: 412, plans: 84 },
    { city: 'Mumbai', users: 289, plans: 52 },
    { city: 'Delhi', users: 234, plans: 41 },
    { city: 'Kochi', users: 168, plans: 33 },
    { city: 'Pune', users: 141, plans: 27 },
    { city: 'Hyderabad', users: 129, plans: 22 },
  ];
  for (const c of baseCities) cityMap.set(c.city, { users: c.users, plans: c.plans });
  for (const u of users) {
    const cur = cityMap.get(u.city) ?? { users: 0, plans: 0 };
    cur.users += 1;
    cityMap.set(u.city, cur);
  }
  for (const p of plans) {
    const cur = cityMap.get(p.city) ?? { users: 0, plans: 0 };
    cur.plans += 1;
    cityMap.set(p.city, cur);
  }

  const topCities = [...cityMap.entries()]
    .map(([city, v]) => ({ city, users: v.users, plans: v.plans }))
    .sort((a, b) => b.users - a.users);

  const onboarded = users.filter((u) => u.onboardingCompleted).length;
  const onboardingRate = users.length ? Number(((onboarded * 100) / users.length).toFixed(1)) : 0;

  return {
    windowDays,
    totalUsers: 1364 + users.length,
    activeUsers: Math.round((windowDays / 90) * 690 + users.filter((u) => u.status === 'active').length * 18),
    onboardingRate,
    plansCreated: totalPlansWindow,
    joinRate: 78.4,
    openReports,
    reportsPer100Plans: reportsPer100,
    series,
    topCities,
  };
}
