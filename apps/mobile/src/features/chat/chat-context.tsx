import { createMessageSchema } from '@mingo/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import { useAuth } from '@/features/auth/auth-context';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

import {
  buildInitialPreviewGroups,
  buildInitialPreviewMessages,
  buildInitialPreviewNotifications,
  uploadChatMediaIfNeeded,
  type AppNotificationItem,
  type ChatGroupSummary,
  type ChatMessageItem,
} from './chat-service';

const GROUPS_KEY = 'mingo.chat.groups.v1';
const MESSAGES_KEY = 'mingo.chat.messages.v1';
const NOTIFS_KEY = 'mingo.notifications.v1';

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface ChatContextValue {
  groups: ChatGroupSummary[];
  messagesByGroup: Record<string, ChatMessageItem[]>;
  notifications: AppNotificationItem[];
  unreadCount: number;
  ensureGroup: (params: {
    groupId: string;
    name: string;
    originPlanId: string | null;
    hostId: string;
    hostName: string;
    hostUsername: string;
  }) => ChatGroupSummary;
  getMessages: (groupId: string) => ChatMessageItem[];
  sendTextMessage: (groupId: string, body: string) => Promise<ActionResult>;
  sendImageMessage: (groupId: string, localUri: string) => Promise<ActionResult>;
  postPlanCardMessage: (groupId: string, planId: string, planTitle: string) => void;
  deleteMessage: (groupId: string, messageId: string) => Promise<ActionResult>;
  toggleGroupMute: (groupId: string) => Promise<ActionResult>;
  removeMember: (groupId: string, targetUserId: string) => Promise<ActionResult>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  subscribeToGroup: (groupId: string) => () => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const { userId, draft: profileDraft } = useAuth();
  const effectiveUserId = userId ?? 'preview-user';
  const effectiveName = profileDraft.name.trim() || 'You';
  const effectiveUsername = profileDraft.username || 'member';

  const [groups, setGroups] = useState<ChatGroupSummary[]>(() =>
    isSupabaseConfigured ? [] : buildInitialPreviewGroups()
  );
  const [messagesByGroup, setMessagesByGroup] = useState<Record<string, ChatMessageItem[]>>(() =>
    isSupabaseConfigured ? {} : buildInitialPreviewMessages()
  );
  const [notifications, setNotifications] = useState<AppNotificationItem[]>(() =>
    isSupabaseConfigured ? [] : buildInitialPreviewNotifications()
  );

  const loadChatAndNotifications = useCallback(async () => {
    if (isSupabaseConfigured && supabase && userId) {
      const [{ data: groupRows }, { data: notifRows }] = await Promise.all([
        supabase
          .from('group_members')
          .select(
            `group_id, role, muted_until,
             group:chat_groups(id, name, origin_plan_id, status)`
          )
          .eq('user_id', userId)
          .is('left_at', null),
        supabase
          .from('notifications')
          .select('id, category, type, actor_id, target_type, target_id, title, body, read_at, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(50),
      ]);

      if (groupRows) {
        const nowIso = new Date().toISOString();
        setGroups(
          groupRows
            .map((r): ChatGroupSummary | null => {
              const gRel = r.group as
                | { id: string; name: string; origin_plan_id: string | null; status: 'active' | 'archived' }
                | { id: string; name: string; origin_plan_id: string | null; status: 'active' | 'archived' }[]
                | null;
              const g = Array.isArray(gRel) ? gRel[0] : gRel;
              if (!g) return null;
              return {
                id: g.id,
                name: g.name,
                originPlanId: g.origin_plan_id,
                status: g.status,
                muted: Boolean(r.muted_until && r.muted_until > nowIso),
                members: [],
              };
            })
            .filter((x): x is ChatGroupSummary => x !== null)
        );
      }

      if (notifRows) {
        setNotifications(
          notifRows.map((n) => ({
            id: n.id,
            category: n.category as 'social' | 'plans' | 'invites',
            type: n.type as AppNotificationItem['type'],
            actorId: n.actor_id,
            targetType: n.target_type as AppNotificationItem['targetType'],
            targetId: n.target_id,
            title: n.title,
            body: n.body,
            readAt: n.read_at,
            createdAt: n.created_at,
          }))
        );
      }
      return;
    }

    try {
      const [gRaw, mRaw, nRaw] = await Promise.all([
        AsyncStorage.getItem(GROUPS_KEY),
        AsyncStorage.getItem(MESSAGES_KEY),
        AsyncStorage.getItem(NOTIFS_KEY),
      ]);
      if (gRaw) setGroups(JSON.parse(gRaw));
      if (mRaw) setMessagesByGroup(JSON.parse(mRaw));
      if (nRaw) setNotifications(JSON.parse(nRaw));
    } catch {
      // Ignore storage read issues in preview mode
    }
  }, [userId]);

  useEffect(() => {
    void loadChatAndNotifications();
  }, [loadChatAndNotifications]);

  const persistMessages = useCallback((next: Record<string, ChatMessageItem[]>) => {
    if (!isSupabaseConfigured) {
      AsyncStorage.setItem(MESSAGES_KEY, JSON.stringify(next)).catch(() => {});
    }
  }, []);

  const persistGroups = useCallback((next: ChatGroupSummary[]) => {
    if (!isSupabaseConfigured) {
      AsyncStorage.setItem(GROUPS_KEY, JSON.stringify(next)).catch(() => {});
    }
  }, []);

  const persistNotifs = useCallback((next: AppNotificationItem[]) => {
    if (!isSupabaseConfigured) {
      AsyncStorage.setItem(NOTIFS_KEY, JSON.stringify(next)).catch(() => {});
    }
  }, []);

  const ensureGroup = useCallback(
    (params: {
      groupId: string;
      name: string;
      originPlanId: string | null;
      hostId: string;
      hostName: string;
      hostUsername: string;
    }): ChatGroupSummary => {
      const existing = groups.find((g) => g.id === params.groupId);
      if (existing) return existing;

      const created: ChatGroupSummary = {
        id: params.groupId,
        name: params.name,
        originPlanId: params.originPlanId,
        status: 'active',
        muted: false,
        members: [
          {
            userId: params.hostId,
            name: params.hostName,
            username: params.hostUsername,
            role: 'host',
          },
          ...(params.hostId !== effectiveUserId
            ? [
                {
                  userId: effectiveUserId,
                  name: effectiveName,
                  username: effectiveUsername,
                  role: 'member' as const,
                },
              ]
            : []),
        ],
      };

      setGroups((prev) => {
        if (prev.some((g) => g.id === created.id)) return prev;
        const next = [created, ...prev];
        persistGroups(next);
        return next;
      });
      return created;
    },
    [groups, effectiveUserId, effectiveName, effectiveUsername, persistGroups]
  );

  const getMessages = useCallback(
    (groupId: string) => messagesByGroup[groupId] ?? [],
    [messagesByGroup]
  );

  const subscribeToGroup = useCallback(
    (groupId: string) => {
      if (!isSupabaseConfigured || !supabase) return () => {};
      const client = supabase;

      // Load initial history
      client
        .from('messages')
        .select('id, group_id, plan_id, sender_id, type, body, media_url, created_at, sender:profiles(name)')
        .eq('group_id', groupId)
        .order('created_at', { ascending: true })
        .limit(100)
        .then(({ data }) => {
          if (!data) return;
          const mapped: ChatMessageItem[] = data.map((row) => {
            const sRel = row.sender as { name?: string } | { name?: string }[] | null;
            const sObj = Array.isArray(sRel) ? sRel[0] : sRel;
            return {
              id: row.id,
              groupId: row.group_id,
              planId: row.plan_id,
              senderId: row.sender_id,
              senderName: row.type === 'system' ? 'System' : sObj?.name || 'Member',
              type: row.type as ChatMessageItem['type'],
              body: row.body,
              mediaUrl: row.media_url,
              createdAt: row.created_at,
            };
          });
          setMessagesByGroup((prev) => ({ ...prev, [groupId]: mapped }));
        });

      const channel = client
        .channel(`group:${groupId}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'messages', filter: `group_id=eq.${groupId}` },
          (payload) => {
            const row = payload.new as Record<string, unknown>;
            const incoming: ChatMessageItem = {
              id: String(row.id),
              groupId: String(row.group_id),
              planId: row.plan_id ? String(row.plan_id) : null,
              senderId: row.sender_id ? String(row.sender_id) : null,
              senderName: row.sender_id === userId ? effectiveName : 'Member',
              type: String(row.type ?? 'text') as ChatMessageItem['type'],
              body: row.body ? String(row.body) : null,
              mediaUrl: row.media_url ? String(row.media_url) : null,
              createdAt: String(row.created_at ?? new Date().toISOString()),
            };
            setMessagesByGroup((prev) => {
              const cur = prev[groupId] ?? [];
              if (cur.some((m) => m.id === incoming.id)) return prev;
              return { ...prev, [groupId]: [...cur, incoming] };
            });
          }
        )
        .subscribe();

      return () => {
        client.removeChannel(channel);
      };
    },
    [userId, effectiveName]
  );

  const sendTextMessage = useCallback(
    async (groupId: string, body: string): Promise<ActionResult> => {
      const trimmed = body.trim();
      if (!trimmed) return { ok: false, error: 'Message cannot be empty.' };

      if (!isSupabaseConfigured || !supabase || !userId) {
        const msg: ChatMessageItem = {
          id: `msg-${Date.now()}`,
          groupId,
          planId: null,
          senderId: effectiveUserId,
          senderName: effectiveName,
          type: 'text',
          body: trimmed,
          mediaUrl: null,
          createdAt: new Date().toISOString(),
        };
        setMessagesByGroup((prev) => {
          const next = { ...prev, [groupId]: [...(prev[groupId] ?? []), msg] };
          persistMessages(next);
          return next;
        });
        return { ok: true };
      }

      const parsed = createMessageSchema.safeParse({
        group_id: groupId,
        type: 'text',
        body: trimmed,
      });
      if (!parsed.success) {
        return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid message.' };
      }

      const { error } = await supabase.from('messages').insert({
        group_id: groupId,
        sender_id: userId,
        type: 'text',
        body: trimmed,
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    },
    [userId, effectiveUserId, effectiveName, persistMessages]
  );

  const sendImageMessage = useCallback(
    async (groupId: string, localUri: string): Promise<ActionResult> => {
      try {
        const mediaUrl = await uploadChatMediaIfNeeded(groupId, localUri);

        if (!isSupabaseConfigured || !supabase || !userId) {
          const msg: ChatMessageItem = {
            id: `msg-img-${Date.now()}`,
            groupId,
            planId: null,
            senderId: effectiveUserId,
            senderName: effectiveName,
            type: 'image',
            body: null,
            mediaUrl,
            createdAt: new Date().toISOString(),
          };
          setMessagesByGroup((prev) => {
            const next = { ...prev, [groupId]: [...(prev[groupId] ?? []), msg] };
            persistMessages(next);
            return next;
          });
          return { ok: true };
        }

        const { error } = await supabase.from('messages').insert({
          group_id: groupId,
          sender_id: userId,
          type: 'image',
          media_url: mediaUrl,
        });
        if (error) return { ok: false, error: error.message };
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to send image.',
        };
      }
    },
    [userId, effectiveUserId, effectiveName, persistMessages]
  );

  const postPlanCardMessage = useCallback(
    (groupId: string, planId: string, planTitle: string) => {
      if (isSupabaseConfigured) return; // handled atomically by publish_plan RPC in Postgres
      const msg: ChatMessageItem = {
        id: `msg-plan-${Date.now()}`,
        groupId,
        planId,
        senderId: effectiveUserId,
        senderName: effectiveName,
        type: 'plan_card',
        body: planTitle,
        mediaUrl: null,
        createdAt: new Date().toISOString(),
      };
      setMessagesByGroup((prev) => {
        const next = { ...prev, [groupId]: [...(prev[groupId] ?? []), msg] };
        persistMessages(next);
        return next;
      });
    },
    [effectiveUserId, effectiveName, persistMessages]
  );

  const deleteMessage = useCallback(
    async (groupId: string, messageId: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase || !userId) {
        setMessagesByGroup((prev) => {
          const next = {
            ...prev,
            [groupId]: (prev[groupId] ?? []).filter((m) => m.id !== messageId),
          };
          persistMessages(next);
          return next;
        });
        return { ok: true };
      }

      const { error } = await supabase.from('messages').delete().eq('id', messageId);
      if (error) return { ok: false, error: error.message };
      setMessagesByGroup((prev) => ({
        ...prev,
        [groupId]: (prev[groupId] ?? []).filter((m) => m.id !== messageId),
      }));
      return { ok: true };
    },
    [userId, persistMessages]
  );

  const toggleGroupMute = useCallback(
    async (groupId: string): Promise<ActionResult> => {
      const target = groups.find((g) => g.id === groupId);
      const nextMuted = !(target?.muted ?? false);

      if (!isSupabaseConfigured || !supabase || !userId) {
        setGroups((prev) => {
          const next = prev.map((g) =>
            g.id === groupId ? { ...g, muted: nextMuted } : g
          );
          persistGroups(next);
          return next;
        });
        return { ok: true };
      }

      const { error } = await supabase.rpc('set_group_mute', {
        p_group_id: groupId,
        p_muted: nextMuted,
      });
      if (error) return { ok: false, error: error.message };
      setGroups((prev) =>
        prev.map((g) => (g.id === groupId ? { ...g, muted: nextMuted } : g))
      );
      return { ok: true };
    },
    [groups, userId, persistGroups]
  );

  const removeMember = useCallback(
    async (groupId: string, targetUserId: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase || !userId) {
        const targetMember = groups
          .find((g) => g.id === groupId)
          ?.members.find((m) => m.userId === targetUserId);
        setGroups((prev) => {
          const next = prev.map((g) =>
            g.id === groupId
              ? { ...g, members: g.members.filter((m) => m.userId !== targetUserId) }
              : g
          );
          persistGroups(next);
          return next;
        });
        const sys: ChatMessageItem = {
          id: `sys-${Date.now()}`,
          groupId,
          planId: null,
          senderId: null,
          senderName: 'System',
          type: 'system',
          body: `${targetMember?.name ?? 'A member'} was removed from the group.`,
          mediaUrl: null,
          createdAt: new Date().toISOString(),
        };
        setMessagesByGroup((prev) => {
          const next = { ...prev, [groupId]: [...(prev[groupId] ?? []), sys] };
          persistMessages(next);
          return next;
        });
        return { ok: true };
      }

      const { error } = await supabase.rpc('remove_group_member', {
        p_group_id: groupId,
        p_user_id: targetUserId,
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    },
    [groups, userId, persistGroups, persistMessages]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      const now = new Date().toISOString();
      setNotifications((prev) => {
        const next = prev.map((n) => (n.id === id && !n.readAt ? { ...n, readAt: now } : n));
        persistNotifs(next);
        return next;
      });
      if (isSupabaseConfigured && supabase && userId) {
        await supabase.rpc('mark_notifications_read', { p_notification_id: id });
      }
    },
    [userId, persistNotifs]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const now = new Date().toISOString();
    setNotifications((prev) => {
      const next = prev.map((n) => (n.readAt ? n : { ...n, readAt: now }));
      persistNotifs(next);
      return next;
    });
    if (isSupabaseConfigured && supabase && userId) {
      await supabase.rpc('mark_notifications_read', { p_notification_id: null });
    }
  }, [userId, persistNotifs]);

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  return (
    <ChatContext.Provider
      value={{
        groups,
        messagesByGroup,
        notifications,
        unreadCount,
        ensureGroup,
        getMessages,
        sendTextMessage,
        sendImageMessage,
        postPlanCardMessage,
        deleteMessage,
        toggleGroupMute,
        removeMember,
        markNotificationRead,
        markAllNotificationsRead,
        refreshNotifications: loadChatAndNotifications,
        subscribeToGroup,
      }}>
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error('useChat must be used within ChatProvider');
  }
  return ctx;
}
