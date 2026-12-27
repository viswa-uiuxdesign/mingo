'use client';

import {
  canPerformAdminAction,
  moderationActionSchema,
  type AdminAction,
  type AnalyticsWindow,
  type PostStatus,
  type ReportStatus,
  type ReportTargetType,
  type UserRole,
} from '@mingo/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  buildDemoAnalytics,
  buildDemoAuditLogs,
  buildDemoMessageContext,
  buildDemoPlans,
  buildDemoPosts,
  buildDemoReports,
  buildDemoUsers,
  type AdminAnalyticsSummary,
  type AdminAuditLogRecord,
  type AdminMessageContextRow,
  type AdminPlanRecord,
  type AdminPostRecord,
  type AdminReportRecord,
  type AdminUserRecord,
} from './demo-data';
import { isSupabaseConfigured, supabase } from './supabase';

export type ThemePreference = 'light' | 'dark' | 'system';

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface StaffSession {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'moderator';
  mfaEnabled: boolean;
}

interface AdminContextValue {
  hydrated: boolean;
  isDemoMode: boolean;
  session: StaffSession | null;
  authError: string | null;
  themePref: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  setThemePref: (pref: ThemePreference) => void;
  toast: string | null;
  dismissToast: () => void;
  showToast: (msg: string) => void;
  // Auth
  sendEmailOtp: (email: string) => Promise<ActionResult>;
  verifyEmailOtp: (email: string, code: string) => Promise<ActionResult>;
  signInWithGoogle: () => Promise<ActionResult>;
  enterDemoMode: (role?: 'admin' | 'moderator') => void;
  switchDemoRole: (role: 'admin' | 'moderator') => void;
  toggleDemoMfa: () => void;
  signOut: () => Promise<void>;
  // Data
  users: AdminUserRecord[];
  plans: AdminPlanRecord[];
  posts: AdminPostRecord[];
  reports: AdminReportRecord[];
  auditLogs: AdminAuditLogRecord[];
  openReportCount: number;
  getAnalytics: (windowDays: AnalyticsWindow) => Promise<AdminAnalyticsSummary>;
  getMessageContext: (reportId: string, messageId: string) => Promise<AdminMessageContextRow[]>;
  // Mutations (all RBAC-checked via @mingo/shared)
  canAct: (action: AdminAction) => boolean;
  resolveReportTarget: (
    targetType: ReportTargetType,
    targetId: string,
    status: ReportStatus,
    note: string
  ) => Promise<ActionResult>;
  setPostStatus: (postId: string, status: PostStatus, reason: string) => Promise<ActionResult>;
  cancelPlan: (planId: string, reason: string) => Promise<ActionResult>;
  warnUser: (userId: string, reason: string) => Promise<ActionResult>;
  setUserStatus: (userId: string, status: 'active' | 'suspended', reason: string) => Promise<ActionResult>;
  resetDemoData: () => void;
}

const DEMO_STORE_KEY = 'mingo.admin.demo.state.v2';
const DEMO_SESSION_KEY = 'mingo.admin.demo.session.v1';
const THEME_KEY = 'mingo.admin.theme.v1';

interface PersistedDemoState {
  users: AdminUserRecord[];
  plans: AdminPlanRecord[];
  posts: AdminPostRecord[];
  reports: AdminReportRecord[];
  auditLogs: AdminAuditLogRecord[];
}

function makeFreshDemoState(): PersistedDemoState {
  return {
    users: buildDemoUsers(),
    plans: buildDemoPlans(),
    posts: buildDemoPosts(),
    reports: buildDemoReports(),
    auditLogs: buildDemoAuditLogs(),
  };
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const isDemoMode = !isSupabaseConfigured;
  const [hydrated, setHydrated] = useState(false);
  const [session, setSession] = useState<StaffSession | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [themePref, setThemePrefState] = useState<ThemePreference>('light');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [toast, setToast] = useState<string | null>(null);

  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [plans, setPlans] = useState<AdminPlanRecord[]>([]);
  const [posts, setPosts] = useState<AdminPostRecord[]>([]);
  const [reports, setReports] = useState<AdminReportRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>([]);
  const [demoMsgContext] = useState<Record<string, AdminMessageContextRow[]>>(() =>
    buildDemoMessageContext()
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Theme resolution & persistence
  useEffect(() => {
    const stored = (window.localStorage.getItem(THEME_KEY) as ThemePreference | null) ?? 'light';
    setThemePrefState(stored);
  }, []);

  useEffect(() => {
    const apply = () => {
      const dark =
        themePref === 'dark' ||
        (themePref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      const next = dark ? 'dark' : 'light';
      setResolvedTheme(next);
      document.documentElement.setAttribute('data-theme', next);
    };
    apply();
    if (themePref === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [themePref]);

  const setThemePref = useCallback((pref: ThemePreference) => {
    setThemePrefState(pref);
    window.localStorage.setItem(THEME_KEY, pref);
  }, []);

  const persistDemo = useCallback((next: PersistedDemoState) => {
    window.localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(next));
  }, []);

  const loadLiveData = useCallback(async () => {
    if (!supabase) return;
    const [uRes, pRes, postRes, rRes, aRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, name, username, city, role, status, onboarding_completed, created_at, updated_at')
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('plans')
        .select('id, type, title, category, host_id, meeting_point_city, visibility, status, capacity, start_at, end_at, created_at, host:profiles(name, username)')
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('posts')
        .select('id, author_id, city, place_label, caption, status, created_at, author:profiles(name, username)')
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('reports')
        .select('id, reporter_id, target_type, target_id, reason, details, status, resolution_note, reviewed_by, created_at, resolved_at, reporter:profiles!reports_reporter_id_fkey(name)')
        .order('created_at', { ascending: false })
        .limit(300),
      supabase
        .from('admin_audit_logs')
        .select('id, actor_role, action, target_type, target_id, reason, metadata, created_at, actor:profiles(name)')
        .order('created_at', { ascending: false })
        .limit(200),
    ]);

    if (uRes.data) {
      setUsers(
        uRes.data.map((u) => ({
          id: u.id,
          name: u.name || u.username || 'Member',
          username: u.username || 'member',
          city: u.city || 'Unspecified',
          role: u.role as UserRole,
          status: u.status,
          onboardingCompleted: Boolean(u.onboarding_completed),
          hostedPlansCount: 0,
          postsCount: 0,
          reportsAgainstCount: 0,
          warningsCount: 0,
          createdAt: u.created_at,
          lastActiveAt: u.updated_at,
        }))
      );
    }

    if (pRes.data) {
      setPlans(
        pRes.data.map((p) => {
          const hRel = p.host as { name?: string; username?: string } | { name?: string; username?: string }[] | null;
          const host = Array.isArray(hRel) ? hRel[0] : hRel;
          return {
            id: p.id,
            type: p.type,
            title: p.title,
            category: p.category,
            hostId: p.host_id,
            hostName: host?.name || 'Host',
            hostUsername: host?.username || 'host',
            city: p.meeting_point_city || 'Unspecified',
            visibility: p.visibility,
            status: p.status,
            capacity: p.capacity,
            confirmedCount: 1,
            startAt: p.start_at,
            endAt: p.end_at,
            createdAt: p.created_at,
            participants: [],
          };
        })
      );
    }

    if (postRes.data) {
      setPosts(
        postRes.data.map((p, idx) => {
          const aRel = p.author as { name?: string; username?: string } | { name?: string; username?: string }[] | null;
          const author = Array.isArray(aRel) ? aRel[0] : aRel;
          const tones: AdminPostRecord['accentTone'][] = ['rose', 'amber', 'forest', 'slate'];
          return {
            id: p.id,
            authorId: p.author_id,
            authorName: author?.name || 'Member',
            authorUsername: author?.username || 'member',
            city: p.city || 'Unspecified',
            placeLabel: p.place_label || '',
            caption: p.caption || '',
            status: p.status,
            likesCount: 0,
            reportsCount: 0,
            createdAt: p.created_at,
            accentTone: tones[idx % tones.length],
          };
        })
      );
    }

    if (rRes.data) {
      setReports(
        rRes.data.map((r) => {
          const repRel = r.reporter as { name?: string } | { name?: string }[] | null;
          const reporter = Array.isArray(repRel) ? repRel[0] : repRel;
          return {
            id: r.id,
            reporterId: r.reporter_id || 'deleted',
            reporterName: reporter?.name || 'Deleted member',
            targetType: r.target_type,
            targetId: r.target_id,
            reason: r.reason,
            details: r.details,
            status: r.status,
            resolutionNote: r.resolution_note,
            reviewedBy: r.reviewed_by,
            createdAt: r.created_at,
            resolvedAt: r.resolved_at,
          };
        })
      );
    }

    if (aRes.data) {
      setAuditLogs(
        aRes.data.map((a) => {
          const actRel = a.actor as { name?: string } | { name?: string }[] | null;
          const actor = Array.isArray(actRel) ? actRel[0] : actRel;
          const meta = (a.metadata ?? {}) as { cancelled_plans?: number };
          return {
            id: a.id,
            actorName: actor?.name || 'Staff',
            actorRole: a.actor_role,
            action: a.action,
            targetType: a.target_type,
            targetId: a.target_id,
            reason: a.reason,
            createdAt: a.created_at,
            cancelledPlans: meta.cancelled_plans,
          };
        })
      );
    }
  }, []);

  // Hydrate demo or live Supabase session
  useEffect(() => {
    let active = true;
    async function hydrate() {
      if (isDemoMode) {
        const rawState = window.localStorage.getItem(DEMO_STORE_KEY);
        const state: PersistedDemoState = rawState ? JSON.parse(rawState) : makeFreshDemoState();
        if (!rawState) persistDemo(state);
        if (!active) return;
        setUsers(state.users);
        setPlans(state.plans);
        setPosts(state.posts);
        setReports(state.reports);
        setAuditLogs(state.auditLogs);

        const rawSess = window.localStorage.getItem(DEMO_SESSION_KEY);
        if (rawSess) {
          setSession(JSON.parse(rawSess));
        } else {
          // Default straight into demo admin session so user can explore immediately
          const demoSess: StaffSession = {
            id: 'u-admin',
            name: 'Anika Kulkarni',
            email: 'anika@mingo.app',
            role: 'admin',
            mfaEnabled: true,
          };
          setSession(demoSess);
          window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(demoSess));
        }
        setHydrated(true);
        return;
      }

      if (supabase) {
        const { data } = await supabase.auth.getSession();
        const user = data.session?.user;
        if (user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('id, name, role, status')
            .eq('id', user.id)
            .single();
          if (!active) return;
          if (profile && profile.status === 'active' && (profile.role === 'admin' || profile.role === 'moderator')) {
            setSession({
              id: profile.id,
              name: profile.name || user.email || 'Staff',
              email: user.email || '',
              role: profile.role,
              mfaEnabled: false,
            });
            await loadLiveData();
          } else {
            await supabase.auth.signOut();
            setAuthError('Access denied. This portal is restricted to active MinGo Admin or Moderator accounts.');
          }
        }
      }
      if (active) setHydrated(true);
    }
    hydrate();
    return () => {
      active = false;
    };
  }, [isDemoMode, loadLiveData, persistDemo]);

  const sendEmailOtp = useCallback(async (email: string): Promise<ActionResult> => {
    const clean = email.trim().toLowerCase();
    if (!clean.includes('@')) return { ok: false, error: 'Enter a valid staff email address.' };
    if (isDemoMode) {
      showToast(`Demo OTP sent to ${clean} (use 123456)`);
      return { ok: true };
    }
    if (!supabase) return { ok: false, error: 'Supabase not configured.' };
    const { error } = await supabase.auth.signInWithOtp({ email: clean });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, [isDemoMode, showToast]);

  const verifyEmailOtp = useCallback(async (email: string, code: string): Promise<ActionResult> => {
    if (!/^\d{6}$/.test(code.trim())) return { ok: false, error: 'Enter the 6-digit code.' };
    if (isDemoMode) {
      const demoSess: StaffSession = {
        id: 'u-admin',
        name: 'Anika Kulkarni',
        email: email.trim().toLowerCase() || 'anika@mingo.app',
        role: 'admin',
        mfaEnabled: true,
      };
      setSession(demoSess);
      setAuthError(null);
      window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(demoSess));
      return { ok: true };
    }
    if (!supabase) return { ok: false, error: 'Supabase not configured.' };
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: 'email',
    });
    if (error || !data.user) return { ok: false, error: error?.message ?? 'Invalid code.' };

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, name, role, status')
      .eq('id', data.user.id)
      .single();

    if (!profile || profile.status !== 'active' || (profile.role !== 'admin' && profile.role !== 'moderator')) {
      await supabase.auth.signOut();
      return {
        ok: false,
        error: 'Access denied. Only active Admin or Moderator accounts can sign in.',
      };
    }

    setSession({
      id: profile.id,
      name: profile.name || data.user.email || 'Staff',
      email: data.user.email || '',
      role: profile.role,
      mfaEnabled: false,
    });
    setAuthError(null);
    await loadLiveData();
    return { ok: true };
  }, [isDemoMode, loadLiveData]);

  const signInWithGoogle = useCallback(async (): Promise<ActionResult> => {
    if (isDemoMode) {
      const demoSess: StaffSession = {
        id: 'u-admin',
        name: 'Anika Kulkarni',
        email: 'anika@mingo.app',
        role: 'admin',
        mfaEnabled: true,
      };
      setSession(demoSess);
      window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(demoSess));
      showToast('Signed in to demo Admin mode');
      return { ok: true };
    }
    if (!supabase) return { ok: false, error: 'Supabase not configured.' };
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, [isDemoMode, showToast]);

  const enterDemoMode = useCallback((role: 'admin' | 'moderator' = 'admin') => {
    const sess: StaffSession =
      role === 'admin'
        ? { id: 'u-admin', name: 'Anika Kulkarni', email: 'anika@mingo.app', role: 'admin', mfaEnabled: true }
        : { id: 'u-dev', name: 'Devika Menon', email: 'devika@mingo.app', role: 'moderator', mfaEnabled: false };
    setSession(sess);
    setAuthError(null);
    window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(sess));
  }, []);

  const switchDemoRole = useCallback(
    (role: 'admin' | 'moderator') => {
      if (!isDemoMode) return;
      enterDemoMode(role);
      showToast(`Previewing as ${role === 'admin' ? 'Admin (full access)' : 'Moderator (limited)'}`);
    },
    [isDemoMode, enterDemoMode, showToast]
  );

  const toggleDemoMfa = useCallback(() => {
    if (!isDemoMode || !session) return;
    const next = { ...session, mfaEnabled: !session.mfaEnabled };
    setSession(next);
    window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(next));
    showToast(next.mfaEnabled ? 'Demo TOTP 2FA enabled' : 'Demo TOTP 2FA disabled');
  }, [isDemoMode, session, showToast]);

  const signOut = useCallback(async () => {
    if (isDemoMode) {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
      setSession(null);
      return;
    }
    if (supabase) await supabase.auth.signOut();
    setSession(null);
  }, [isDemoMode]);

  const canAct = useCallback(
    (action: AdminAction) => {
      if (!session) return false;
      return canPerformAdminAction(session.role, action);
    },
    [session]
  );

  const getAnalytics = useCallback(
    async (windowDays: AnalyticsWindow): Promise<AdminAnalyticsSummary> => {
      if (!isDemoMode && supabase) {
        const { data, error } = await supabase.rpc('admin_get_analytics_summary', {
          p_days: windowDays,
        });
        if (!error && data) return data as AdminAnalyticsSummary;
      }
      return buildDemoAnalytics(windowDays, users, plans, reports);
    },
    [isDemoMode, users, plans, reports]
  );

  const getMessageContext = useCallback(
    async (reportId: string, messageId: string): Promise<AdminMessageContextRow[]> => {
      if (!isDemoMode && supabase) {
        const { data } = await supabase.rpc('get_reported_message_context', {
          p_report_id: reportId,
        });
        if (Array.isArray(data)) {
          return data.map((row) => ({
            id: row.id,
            groupId: row.group_id,
            senderName: row.sender_name,
            senderUsername: row.sender_username,
            type: row.type,
            body: row.body || '',
            createdAt: row.created_at,
            isReported: Boolean(row.is_reported),
          }));
        }
        return [];
      }
      return demoMsgContext[messageId] ?? [];
    },
    [isDemoMode, demoMsgContext]
  );

  const appendDemoAudit = useCallback(
    (
      action: string,
      targetType: ReportTargetType,
      targetId: string,
      reason: string,
      cancelledPlans?: number
    ): AdminAuditLogRecord => ({
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorName: session?.name ?? 'Staff',
      actorRole: session?.role ?? 'moderator',
      action,
      targetType,
      targetId,
      reason,
      createdAt: new Date().toISOString(),
      cancelledPlans,
    }),
    [session]
  );

  const resolveReportTarget = useCallback(
    async (
      targetType: ReportTargetType,
      targetId: string,
      status: ReportStatus,
      note: string
    ): Promise<ActionResult> => {
      const parsed = moderationActionSchema.safeParse({ reason: note });
      if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid note.' };
      if (!canAct('resolve_report')) return { ok: false, error: 'Staff authorization required.' };

      const cleanNote = parsed.data.reason;
      if (!isDemoMode && supabase) {
        const { error } = await supabase.rpc('admin_resolve_report_target', {
          p_target_type: targetType,
          p_target_id: targetId,
          p_status: status,
          p_note: cleanNote,
        });
        if (error) return { ok: false, error: error.message };
        await loadLiveData();
        showToast('Report group updated');
        return { ok: true };
      }

      const now = new Date().toISOString();
      const nextReports = reports.map((r) =>
        r.targetType === targetType && r.targetId === targetId && (r.status === 'open' || r.status === 'in_review')
          ? {
              ...r,
              status,
              resolutionNote: cleanNote,
              reviewedBy: session?.id ?? 'u-admin',
              resolvedAt: status === 'actioned' || status === 'dismissed' ? now : null,
            }
          : r
      );
      const nextLogs = [appendDemoAudit(`resolve_reports_${status}`, targetType, targetId, cleanNote), ...auditLogs];
      setReports(nextReports);
      setAuditLogs(nextLogs);
      persistDemo({ users, plans, posts, reports: nextReports, auditLogs: nextLogs });
      showToast(`Reports marked ${status.replace('_', ' ')}`);
      return { ok: true };
    },
    [canAct, isDemoMode, loadLiveData, reports, auditLogs, users, plans, posts, session, appendDemoAudit, persistDemo, showToast]
  );

  const setPostStatus = useCallback(
    async (postId: string, status: PostStatus, reason: string): Promise<ActionResult> => {
      const parsed = moderationActionSchema.safeParse({ reason });
      if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid reason.' };
      const action: AdminAction = status === 'hidden' ? 'hide_post' : status === 'deleted' ? 'delete_post' : 'restore_post';
      if (!canAct(action)) return { ok: false, error: 'Insufficient role permissions.' };

      const clean = parsed.data.reason;
      if (!isDemoMode && supabase) {
        const { error } = await supabase.rpc('admin_set_post_status', {
          p_post_id: postId,
          p_status: status,
          p_reason: clean,
        });
        if (error) return { ok: false, error: error.message };
        await loadLiveData();
        showToast(`Post marked ${status}`);
        return { ok: true };
      }

      const nextPosts = posts.map((p) => (p.id === postId ? { ...p, status } : p));
      const nextReports =
        status === 'hidden' || status === 'deleted'
          ? reports.map((r) =>
              r.targetType === 'post' && r.targetId === postId && (r.status === 'open' || r.status === 'in_review')
                ? { ...r, status: 'actioned' as ReportStatus, resolutionNote: clean, resolvedAt: new Date().toISOString() }
                : r
            )
          : reports;
      const nextLogs = [appendDemoAudit(`post_${status}`, 'post', postId, clean), ...auditLogs];
      setPosts(nextPosts);
      setReports(nextReports);
      setAuditLogs(nextLogs);
      persistDemo({ users, plans, posts: nextPosts, reports: nextReports, auditLogs: nextLogs });
      showToast(`Post ${status} — author notified`);
      return { ok: true };
    },
    [canAct, isDemoMode, loadLiveData, posts, reports, auditLogs, users, plans, appendDemoAudit, persistDemo, showToast]
  );

  const cancelPlan = useCallback(
    async (planId: string, reason: string): Promise<ActionResult> => {
      const parsed = moderationActionSchema.safeParse({ reason });
      if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid reason.' };
      if (!canAct('cancel_plan')) return { ok: false, error: 'Insufficient role permissions.' };

      const clean = parsed.data.reason;
      if (!isDemoMode && supabase) {
        const { error } = await supabase.rpc('admin_cancel_plan', {
          p_plan_id: planId,
          p_reason: clean,
        });
        if (error) return { ok: false, error: error.message };
        await loadLiveData();
        showToast('Plan cancelled — participants notified');
        return { ok: true };
      }

      const nextPlans = plans.map((p) => (p.id === planId ? { ...p, status: 'cancelled' as const } : p));
      const nextReports = reports.map((r) =>
        r.targetType === 'plan' && r.targetId === planId && (r.status === 'open' || r.status === 'in_review')
          ? { ...r, status: 'actioned' as ReportStatus, resolutionNote: clean, resolvedAt: new Date().toISOString() }
          : r
      );
      const nextLogs = [appendDemoAudit('plan_cancelled', 'plan', planId, clean), ...auditLogs];
      setPlans(nextPlans);
      setReports(nextReports);
      setAuditLogs(nextLogs);
      persistDemo({ users, plans: nextPlans, posts, reports: nextReports, auditLogs: nextLogs });
      showToast('Plan cancelled — host & participants notified');
      return { ok: true };
    },
    [canAct, isDemoMode, loadLiveData, plans, reports, auditLogs, users, posts, appendDemoAudit, persistDemo, showToast]
  );

  const warnUser = useCallback(
    async (userId: string, reason: string): Promise<ActionResult> => {
      const parsed = moderationActionSchema.safeParse({ reason });
      if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid reason.' };
      if (!canAct('warn_user')) return { ok: false, error: 'Insufficient role permissions.' };

      const clean = parsed.data.reason;
      if (!isDemoMode && supabase) {
        const { error } = await supabase.rpc('admin_warn_user', {
          p_user_id: userId,
          p_reason: clean,
        });
        if (error) return { ok: false, error: error.message };
        await loadLiveData();
        showToast('Warning sent to user');
        return { ok: true };
      }

      const nextUsers = users.map((u) => (u.id === userId ? { ...u, warningsCount: u.warningsCount + 1 } : u));
      const nextLogs = [appendDemoAudit('user_warned', 'user', userId, clean), ...auditLogs];
      setUsers(nextUsers);
      setAuditLogs(nextLogs);
      persistDemo({ users: nextUsers, plans, posts, reports, auditLogs: nextLogs });
      showToast('Warning sent & logged');
      return { ok: true };
    },
    [canAct, isDemoMode, loadLiveData, users, plans, posts, reports, auditLogs, appendDemoAudit, persistDemo, showToast]
  );

  const setUserStatus = useCallback(
    async (userId: string, status: 'active' | 'suspended', reason: string): Promise<ActionResult> => {
      const parsed = moderationActionSchema.safeParse({ reason });
      if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid reason.' };
      const action: AdminAction = status === 'suspended' ? 'suspend_user' : 'reinstate_user';
      if (!canAct(action)) {
        return { ok: false, error: 'Only Admins can suspend or reinstate accounts.' };
      }

      const clean = parsed.data.reason;
      if (!isDemoMode && supabase) {
        const { error } = await supabase.rpc('admin_set_user_status', {
          p_user_id: userId,
          p_status: status,
          p_reason: clean,
        });
        if (error) return { ok: false, error: error.message };
        await loadLiveData();
        showToast(status === 'suspended' ? 'Account suspended' : 'Account reinstated');
        return { ok: true };
      }

      let cancelledCount = 0;
      const nowIso = new Date().toISOString();
      const nextPlans =
        status === 'suspended'
          ? plans.map((p) => {
              if (p.hostId === userId && p.status === 'published' && p.endAt > nowIso) {
                cancelledCount += 1;
                return { ...p, status: 'cancelled' as const };
              }
              return p;
            })
          : plans;

      const nextUsers = users.map((u) => (u.id === userId ? { ...u, status } : u));
      const nextLogs = [
        appendDemoAudit(`user_${status}`, 'user', userId, clean, cancelledCount || undefined),
        ...auditLogs,
      ];
      setUsers(nextUsers);
      setPlans(nextPlans);
      setAuditLogs(nextLogs);
      persistDemo({ users: nextUsers, plans: nextPlans, posts, reports, auditLogs: nextLogs });
      showToast(
        status === 'suspended'
          ? `Account suspended (${cancelledCount} upcoming plan${cancelledCount === 1 ? '' : 's'} cancelled)`
          : 'Account reinstated'
      );
      return { ok: true };
    },
    [canAct, isDemoMode, loadLiveData, plans, users, posts, reports, auditLogs, appendDemoAudit, persistDemo, showToast]
  );

  const resetDemoData = useCallback(() => {
    if (!isDemoMode) return;
    const fresh = makeFreshDemoState();
    setUsers(fresh.users);
    setPlans(fresh.plans);
    setPosts(fresh.posts);
    setReports(fresh.reports);
    setAuditLogs(fresh.auditLogs);
    persistDemo(fresh);
    showToast('Demo data reset');
  }, [isDemoMode, persistDemo, showToast]);

  const openReportCount = useMemo(
    () => reports.filter((r) => r.status === 'open' || r.status === 'in_review').length,
    [reports]
  );

  return (
    <AdminContext.Provider
      value={{
        hydrated,
        isDemoMode,
        session,
        authError,
        themePref,
        resolvedTheme,
        setThemePref,
        toast,
        dismissToast: () => setToast(null),
        showToast,
        sendEmailOtp,
        verifyEmailOtp,
        signInWithGoogle,
        enterDemoMode,
        switchDemoRole,
        toggleDemoMfa,
        signOut,
        users,
        plans,
        posts,
        reports,
        auditLogs,
        openReportCount,
        getAnalytics,
        getMessageContext,
        canAct,
        resolveReportTarget,
        setPostStatus,
        cancelPlan,
        warnUser,
        setUserStatus,
        resetDemoData,
      }}>
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used within AdminProvider');
  return ctx;
}
