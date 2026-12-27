import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { uploadAvatarIfNeeded } from '@/features/profile/profile-service';
import {
  DEFAULT_NOTIFICATION_PREFS,
  blockUserRemote,
  deleteAccountRemote,
  fetchNotificationPrefsRemote,
  saveNotificationPrefsRemote,
  setFollowRemote,
  unblockUserRemote,
  type NotificationPrefsState,
} from '@/features/safety/safety-service';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

import type { AuthMethod } from './auth-service';

const STORAGE_KEY = 'mingo.onboarding.state.v1';

export interface LocalProfileDraft {
  name: string;
  username: string;
  bio: string;
  avatarUri: string | null;
  interests: string[];
  city: string | null;
  cityLat: number | null;
  cityLng: number | null;
  followedIds: string[];
}

export interface PendingOtpState {
  channel: 'email' | 'phone';
  destination: string;
  lastSentAt: number;
}

export interface AuthState {
  hydrated: boolean;
  isAuthenticated: boolean;
  onboardingCompleted: boolean;
  userId: string | null;
  contactLabel: string | null;
  authMethod: AuthMethod | null;
  pendingOtp: PendingOtpState | null;
  draft: LocalProfileDraft;
  blockedIds: string[];
  notificationPrefs: NotificationPrefsState;
}

const EMPTY_DRAFT: LocalProfileDraft = {
  name: '',
  username: '',
  bio: '',
  avatarUri: null,
  interests: [],
  city: null,
  cityLat: null,
  cityLng: null,
  followedIds: [],
};

interface AuthContextValue extends AuthState {
  setPendingOtp: (pending: PendingOtpState | null) => void;
  markSignedIn: (params: {
    userId: string;
    authMethod: AuthMethod;
    contactLabel: string | null;
    name?: string | null;
  }) => Promise<void>;
  updateDraft: (patch: Partial<LocalProfileDraft>) => void;
  completeOnboarding: () => Promise<{ ok: boolean; error?: string }>;
  saveProfileEdits: (patch: {
    name: string;
    username: string;
    bio: string;
    avatarUri: string | null;
    interests: string[];
  }) => Promise<{ ok: boolean; error?: string }>;
  updateCitySelection: (params: {
    city: string;
    cityLat: number | null;
    cityLng: number | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  toggleFollow: (targetUserId: string) => Promise<{ ok: boolean; error?: string }>;
  blockUser: (targetUserId: string) => Promise<{ ok: boolean; error?: string }>;
  unblockUser: (targetUserId: string) => Promise<{ ok: boolean; error?: string }>;
  updateNotificationPrefs: (
    next: NotificationPrefsState
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteAccount: () => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  restartPreviewOnboarding: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    hydrated: false,
    isAuthenticated: false,
    onboardingCompleted: false,
    userId: null,
    contactLabel: null,
    authMethod: null,
    pendingOtp: null,
    draft: EMPTY_DRAFT,
    blockedIds: [],
    notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
  });

  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        if (isSupabaseConfigured && supabase) {
          const {
            data: { session },
          } = await supabase.auth.getSession();

          if (!active) return;

          if (session?.user) {
            const uid = session.user.id;
            const [
              { data: profile },
              { data: followRows },
              { data: blockRows },
              { data: interestRows },
              prefs,
            ] = await Promise.all([
              supabase
                .from('profiles')
                .select(
                  'name, username, bio, avatar_url, city, city_lat, city_lng, onboarding_completed'
                )
                .eq('id', uid)
                .maybeSingle(),
              supabase.from('follows').select('following_id').eq('follower_id', uid),
              supabase.from('blocks').select('blocked_id').eq('blocker_id', uid),
              supabase.from('user_interests').select('interests(slug)').eq('user_id', uid),
              fetchNotificationPrefsRemote(uid),
            ]);

            if (!active) return;

            const provider = session.user.app_metadata?.provider;
            const authMethod: AuthMethod =
              provider === 'apple'
                ? 'apple'
                : provider === 'google'
                  ? 'google'
                  : session.user.phone
                    ? 'phone'
                    : 'email';

            const interests = (interestRows ?? [])
              .map((row) => {
                const item = row.interests as { slug?: string } | { slug?: string }[] | null;
                return Array.isArray(item) ? item[0]?.slug : item?.slug;
              })
              .filter((slug): slug is string => Boolean(slug));

            setState({
              hydrated: true,
              isAuthenticated: true,
              onboardingCompleted: Boolean(profile?.onboarding_completed),
              userId: uid,
              authMethod,
              contactLabel: session.user.email ?? session.user.phone ?? null,
              pendingOtp: null,
              blockedIds: (blockRows ?? []).map((b) => b.blocked_id),
              notificationPrefs: prefs,
              draft: {
                name: profile?.name ?? '',
                username: profile?.username ?? '',
                bio: profile?.bio ?? '',
                avatarUri: profile?.avatar_url ?? null,
                interests,
                city: profile?.city ?? null,
                cityLat: profile?.city_lat ?? null,
                cityLng: profile?.city_lng ?? null,
                followedIds: (followRows ?? []).map((f) => f.following_id),
              },
            });
            return;
          }
        } else {
          const raw = await AsyncStorage.getItem(STORAGE_KEY);
          if (raw && active) {
            const parsed = JSON.parse(raw) as Partial<AuthState>;
            setState((prev) => ({
              ...prev,
              ...parsed,
              draft: { ...EMPTY_DRAFT, ...(parsed.draft ?? {}) },
              blockedIds: Array.isArray(parsed.blockedIds) ? parsed.blockedIds : [],
              notificationPrefs: {
                ...DEFAULT_NOTIFICATION_PREFS,
                ...(parsed.notificationPrefs ?? {}),
              },
              hydrated: true,
            }));
            return;
          }
        }
      } catch {
        // Fall through to unauthenticated state on storage error
      }

      if (active) {
        setState((prev) => ({ ...prev, hydrated: true }));
      }
    }

    hydrate();

    const subscription =
      isSupabaseConfigured && supabase
        ? supabase.auth.onAuthStateChange((event) => {
            if (event === 'SIGNED_OUT') {
              setState({
                hydrated: true,
                isAuthenticated: false,
                onboardingCompleted: false,
                userId: null,
                contactLabel: null,
                authMethod: null,
                pendingOtp: null,
                draft: EMPTY_DRAFT,
                blockedIds: [],
                notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
              });
            }
          }).data.subscription
        : null;

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const persistLocal = (next: AuthState) => {
    if (!isSupabaseConfigured) {
      AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          isAuthenticated: next.isAuthenticated,
          onboardingCompleted: next.onboardingCompleted,
          userId: next.userId,
          contactLabel: next.contactLabel,
          authMethod: next.authMethod,
          draft: next.draft,
          blockedIds: next.blockedIds,
          notificationPrefs: next.notificationPrefs,
        })
      ).catch(() => {});
    }
  };

  const setPendingOtp = (pendingOtp: PendingOtpState | null) => {
    setState((prev) => ({ ...prev, pendingOtp }));
  };

  const markSignedIn: AuthContextValue['markSignedIn'] = async ({
    userId,
    authMethod,
    contactLabel,
    name,
  }) => {
    let alreadyCompleted = false;
    let existingProfile: Partial<LocalProfileDraft> = {};

    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('profiles')
        .select(
          'name, username, bio, avatar_url, city, city_lat, city_lng, onboarding_completed'
        )
        .eq('id', userId)
        .maybeSingle();

      if (data) {
        alreadyCompleted = Boolean(data.onboarding_completed);
        existingProfile = {
          name: data.name ?? '',
          username: data.username ?? '',
          bio: data.bio ?? '',
          avatarUri: data.avatar_url ?? null,
          city: data.city ?? null,
          cityLat: data.city_lat ?? null,
          cityLng: data.city_lng ?? null,
        };
      }
    }

    setState((prev) => {
      const next: AuthState = {
        ...prev,
        isAuthenticated: true,
        onboardingCompleted: alreadyCompleted,
        userId,
        authMethod,
        contactLabel,
        pendingOtp: null,
        draft: {
          ...prev.draft,
          ...existingProfile,
          name: existingProfile.name || name || prev.draft.name,
        },
      };
      persistLocal(next);
      return next;
    });
  };

  const updateDraft = (patch: Partial<LocalProfileDraft>) => {
    setState((prev) => {
      const next: AuthState = {
        ...prev,
        draft: { ...prev.draft, ...patch },
      };
      persistLocal(next);
      return next;
    });
  };

  const syncInterestsRemote = async (uid: string, slugs: string[]) => {
    if (!isSupabaseConfigured || !supabase || slugs.length === 0) return;
    const { data: catalog } = await supabase
      .from('interests')
      .select('id, slug')
      .in('slug', slugs);

    if (catalog && catalog.length > 0) {
      await supabase.from('user_interests').delete().eq('user_id', uid);
      await supabase.from('user_interests').insert(
        catalog.map((item) => ({
          user_id: uid,
          interest_id: item.id,
        }))
      );
    }
  };

  const completeOnboarding: AuthContextValue['completeOnboarding'] = async () => {
    if (isSupabaseConfigured && supabase && state.userId) {
      try {
        const { draft } = state;
        const avatarUrl = await uploadAvatarIfNeeded(state.userId, draft.avatarUri);

        const { error: profileError } = await supabase
          .from('profiles')
          .update({
            name: draft.name.trim(),
            username: draft.username.trim().toLowerCase(),
            bio: draft.bio.trim() || null,
            avatar_url: avatarUrl,
            city: draft.city,
            city_lat: draft.cityLat,
            city_lng: draft.cityLng,
            onboarding_completed: true,
          })
          .eq('id', state.userId);

        if (profileError) {
          return { ok: false, error: profileError.message };
        }

        await syncInterestsRemote(state.userId, draft.interests);

        if (draft.followedIds.length > 0) {
          await supabase.from('follows').upsert(
            draft.followedIds.map((followingId) => ({
              follower_id: state.userId!,
              following_id: followingId,
            })),
            { onConflict: 'follower_id,following_id' }
          );
        }
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to save your profile.',
        };
      }
    }

    setState((prev) => {
      const next: AuthState = { ...prev, onboardingCompleted: true };
      persistLocal(next);
      return next;
    });
    return { ok: true };
  };

  const saveProfileEdits: AuthContextValue['saveProfileEdits'] = async (patch) => {
    let resolvedAvatar = patch.avatarUri;
    if (isSupabaseConfigured && supabase && state.userId) {
      try {
        resolvedAvatar = await uploadAvatarIfNeeded(state.userId, patch.avatarUri);
        const { error } = await supabase
          .from('profiles')
          .update({
            name: patch.name.trim(),
            username: patch.username.trim().toLowerCase(),
            bio: patch.bio.trim() || null,
            avatar_url: resolvedAvatar,
          })
          .eq('id', state.userId);

        if (error) {
          return { ok: false, error: error.message };
        }
        await syncInterestsRemote(state.userId, patch.interests);
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to update profile.',
        };
      }
    }

    setState((prev) => {
      const next: AuthState = {
        ...prev,
        draft: {
          ...prev.draft,
          name: patch.name.trim(),
          username: patch.username.trim().toLowerCase(),
          bio: patch.bio.trim(),
          avatarUri: resolvedAvatar,
          interests: patch.interests,
        },
      };
      persistLocal(next);
      return next;
    });
    return { ok: true };
  };

  const updateCitySelection: AuthContextValue['updateCitySelection'] = async ({
    city,
    cityLat,
    cityLng,
  }) => {
    if (isSupabaseConfigured && supabase && state.userId) {
      const { error } = await supabase
        .from('profiles')
        .update({ city, city_lat: cityLat, city_lng: cityLng })
        .eq('id', state.userId);
      if (error) return { ok: false, error: error.message };
    }

    setState((prev) => {
      const next: AuthState = {
        ...prev,
        draft: { ...prev.draft, city, cityLat, cityLng },
      };
      persistLocal(next);
      return next;
    });
    return { ok: true };
  };

  const toggleFollow: AuthContextValue['toggleFollow'] = async (targetUserId) => {
    if (state.blockedIds.includes(targetUserId)) {
      return { ok: false, error: 'Unblock this user before following them.' };
    }

    const currentlyFollowing = state.draft.followedIds.includes(targetUserId);
    const shouldFollow = !currentlyFollowing;

    if (state.userId) {
      const res = await setFollowRemote({
        followerId: state.userId,
        followingId: targetUserId,
        follow: shouldFollow,
      });
      if (!res.ok) return res;
    }

    setState((prev) => {
      const followedIds = shouldFollow
        ? [...new Set([...prev.draft.followedIds, targetUserId])]
        : prev.draft.followedIds.filter((id) => id !== targetUserId);
      const next: AuthState = {
        ...prev,
        draft: { ...prev.draft, followedIds },
      };
      persistLocal(next);
      return next;
    });

    return { ok: true };
  };

  const blockUser: AuthContextValue['blockUser'] = async (targetUserId) => {
    const res = await blockUserRemote(targetUserId);
    if (!res.ok) return res;

    setState((prev) => {
      const next: AuthState = {
        ...prev,
        blockedIds: [...new Set([...prev.blockedIds, targetUserId])],
        draft: {
          ...prev.draft,
          followedIds: prev.draft.followedIds.filter((id) => id !== targetUserId),
        },
      };
      persistLocal(next);
      return next;
    });

    return { ok: true };
  };

  const unblockUser: AuthContextValue['unblockUser'] = async (targetUserId) => {
    const res = await unblockUserRemote(targetUserId);
    if (!res.ok) return res;

    setState((prev) => {
      const next: AuthState = {
        ...prev,
        blockedIds: prev.blockedIds.filter((id) => id !== targetUserId),
      };
      persistLocal(next);
      return next;
    });

    return { ok: true };
  };

  const updateNotificationPrefs: AuthContextValue['updateNotificationPrefs'] = async (
    prefs
  ) => {
    if (state.userId) {
      const res = await saveNotificationPrefsRemote(state.userId, prefs);
      if (!res.ok) return res;
    }

    setState((prev) => {
      const next: AuthState = { ...prev, notificationPrefs: prefs };
      persistLocal(next);
      return next;
    });
    return { ok: true };
  };

  const clearSessionState = async () => {
    await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    setState({
      hydrated: true,
      isAuthenticated: false,
      onboardingCompleted: false,
      userId: null,
      contactLabel: null,
      authMethod: null,
      pendingOtp: null,
      draft: EMPTY_DRAFT,
      blockedIds: [],
      notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
    });
  };

  const deleteAccount: AuthContextValue['deleteAccount'] = async () => {
    const res = await deleteAccountRemote();
    if (!res.ok) return res;

    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    await clearSessionState();
    return { ok: true };
  };

  const signOut = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    await clearSessionState();
  };

  const restartPreviewOnboarding = async () => {
    await signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        ...state,
        setPendingOtp,
        markSignedIn,
        updateDraft,
        completeOnboarding,
        saveProfileEdits,
        updateCitySelection,
        toggleFollow,
        blockUser,
        unblockUser,
        updateNotificationPrefs,
        deleteAccount,
        signOut,
        restartPreviewOnboarding,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}

export function formatAuthMethodLabel(method: AuthMethod | null): string {
  switch (method) {
    case 'apple':
      return 'Using Sign in with Apple';
    case 'google':
      return 'Using Google Sign-In';
    case 'phone':
      return 'Using Phone verification';
    case 'email':
      return 'Using Email verification';
    default:
      return 'Not signed in';
  }
}
