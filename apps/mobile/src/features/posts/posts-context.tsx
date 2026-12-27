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
  buildInitialPreviewPosts,
  uploadPostMediaIfNeeded,
  type PostRecord,
} from './posts-service';

const POSTS_KEY = 'mingo.posts.preview.v1';
const SEARCHES_KEY = 'mingo.searches.recent.v1';

interface ActionResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}

interface PostsContextValue {
  posts: PostRecord[];
  recentSearches: string[];
  createPost: (params: {
    caption: string;
    mediaUri: string | null;
    mediaPreset?: 'cafe' | 'hills';
    city: string;
    placeLabel: string;
  }) => Promise<ActionResult<PostRecord>>;
  deletePost: (postId: string) => Promise<ActionResult>;
  toggleLikePost: (postId: string) => Promise<void>;
  toggleSavePost: (postId: string) => Promise<void>;
  addRecentSearch: (query: string) => Promise<void>;
  removeRecentSearch: (query: string) => void;
  clearRecentSearches: () => Promise<void>;
  refreshPosts: () => Promise<void>;
}

const PostsContext = createContext<PostsContextValue | null>(null);

export function PostsProvider({ children }: { children: ReactNode }) {
  const { userId, draft: profileDraft } = useAuth();
  const effectiveUserId = userId ?? 'preview-user';

  const [posts, setPosts] = useState<PostRecord[]>(() =>
    isSupabaseConfigured ? [] : buildInitialPreviewPosts()
  );
  const [recentSearches, setRecentSearches] = useState<string[]>([
    'Coffee in Indiranagar',
    'Coorg weekend drive',
    'Aanya Rao',
  ]);

  const loadPostsAndSearches = useCallback(async () => {
    if (isSupabaseConfigured && supabase && userId) {
      const [{ data: postRows }, { data: searchRows }] = await Promise.all([
        supabase
          .from('posts')
          .select(
            'id, author_id, caption, media_urls, city, place_label, created_at, author:profiles(name, username)'
          )
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(40),
        supabase
          .from('recent_searches')
          .select('query')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(10),
      ]);

      if (postRows) {
        setPosts(
          postRows.map((row): PostRecord => {
            const aRel = row.author as
              | { name?: string; username?: string }
              | { name?: string; username?: string }[]
              | null;
            const author = Array.isArray(aRel) ? aRel[0] : aRel;
            const urls = Array.isArray(row.media_urls) ? (row.media_urls as string[]) : [];
            return {
              id: row.id,
              authorId: row.author_id,
              authorName: author?.name || author?.username || 'MinGo member',
              authorUsername: author?.username || 'member',
              caption: row.caption,
              mediaUrl: urls[0] ?? null,
              city: row.city,
              placeLabel: row.place_label,
              likesCount: 0,
              likedByMe: false,
              savedByMe: false,
              createdAt: row.created_at,
            };
          })
        );
      }
      if (searchRows) {
        setRecentSearches(searchRows.map((r) => r.query));
      }
      return;
    }

    try {
      const [pRaw, sRaw] = await Promise.all([
        AsyncStorage.getItem(POSTS_KEY),
        AsyncStorage.getItem(SEARCHES_KEY),
      ]);
      if (pRaw) setPosts(JSON.parse(pRaw));
      if (sRaw) setRecentSearches(JSON.parse(sRaw));
    } catch {
      // Ignore preview read issues
    }
  }, [userId]);

  useEffect(() => {
    void loadPostsAndSearches();
  }, [loadPostsAndSearches]);

  const persistPosts = useCallback((next: PostRecord[]) => {
    if (!isSupabaseConfigured) {
      AsyncStorage.setItem(POSTS_KEY, JSON.stringify(next)).catch(() => {});
    }
  }, []);

  const persistSearches = useCallback((next: string[]) => {
    if (!isSupabaseConfigured) {
      AsyncStorage.setItem(SEARCHES_KEY, JSON.stringify(next)).catch(() => {});
    }
  }, []);

  const createPost = useCallback(
    async (params: {
      caption: string;
      mediaUri: string | null;
      mediaPreset?: 'cafe' | 'hills';
      city: string;
      placeLabel: string;
    }): Promise<ActionResult<PostRecord>> => {
      const caption = params.caption.trim();
      const hasMedia = Boolean(params.mediaUri || params.mediaPreset);
      if (!caption && !hasMedia) {
        return { ok: false, error: 'Add a caption or a photo to share your post.' };
      }

      if (!isSupabaseConfigured || !supabase || !userId) {
        const created: PostRecord = {
          id: `post-${Date.now()}`,
          authorId: effectiveUserId,
          authorName: profileDraft.name.trim() || 'MinGo member',
          authorUsername: profileDraft.username || 'member',
          caption: caption || null,
          mediaUrl: params.mediaUri,
          mediaPreset: params.mediaUri ? undefined : params.mediaPreset,
          city: params.city.trim() || profileDraft.city || null,
          placeLabel: params.placeLabel.trim() || null,
          likesCount: 0,
          likedByMe: false,
          savedByMe: false,
          createdAt: new Date().toISOString(),
        };
        setPosts((prev) => {
          const next = [created, ...prev];
          persistPosts(next);
          return next;
        });
        return { ok: true, data: created };
      }

      try {
        const uploadedUrl = await uploadPostMediaIfNeeded(userId, params.mediaUri);
        const { data, error } = await supabase
          .from('posts')
          .insert({
            author_id: userId,
            caption: caption || null,
            media_urls: uploadedUrl ? [uploadedUrl] : [],
            city: params.city.trim() || null,
            place_label: params.placeLabel.trim() || null,
            status: 'active',
          })
          .select('id, created_at')
          .single();

        if (error || !data) {
          return { ok: false, error: error?.message ?? 'Could not publish post.' };
        }

        const created: PostRecord = {
          id: data.id,
          authorId: userId,
          authorName: profileDraft.name.trim() || 'MinGo member',
          authorUsername: profileDraft.username || 'member',
          caption: caption || null,
          mediaUrl: uploadedUrl,
          city: params.city.trim() || null,
          placeLabel: params.placeLabel.trim() || null,
          likesCount: 0,
          likedByMe: false,
          savedByMe: false,
          createdAt: data.created_at,
        };
        setPosts((prev) => [created, ...prev]);
        return { ok: true, data: created };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Could not publish post.',
        };
      }
    },
    [userId, effectiveUserId, profileDraft.name, profileDraft.username, profileDraft.city, persistPosts]
  );

  const deletePost = useCallback(
    async (postId: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase || !userId) {
        setPosts((prev) => {
          const next = prev.filter((p) => p.id !== postId);
          persistPosts(next);
          return next;
        });
        return { ok: true };
      }
      const { error } = await supabase
        .from('posts')
        .update({ status: 'deleted' })
        .eq('id', postId);
      if (error) return { ok: false, error: error.message };
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      return { ok: true };
    },
    [userId, persistPosts]
  );

  const toggleLikePost = useCallback(
    async (postId: string) => {
      let nextLiked = false;
      setPosts((prev) => {
        const next = prev.map((p) => {
          if (p.id !== postId) return p;
          nextLiked = !p.likedByMe;
          return {
            ...p,
            likedByMe: nextLiked,
            likesCount: Math.max(0, p.likesCount + (nextLiked ? 1 : -1)),
          };
        });
        persistPosts(next);
        return next;
      });
      if (isSupabaseConfigured && supabase && userId) {
        if (nextLiked) {
          await supabase.from('post_likes').upsert({ user_id: userId, post_id: postId });
        } else {
          await supabase
            .from('post_likes')
            .delete()
            .eq('user_id', userId)
            .eq('post_id', postId);
        }
      }
    },
    [userId, persistPosts]
  );

  const toggleSavePost = useCallback(
    async (postId: string) => {
      let nextSaved = false;
      setPosts((prev) => {
        const next = prev.map((p) => {
          if (p.id !== postId) return p;
          nextSaved = !p.savedByMe;
          return { ...p, savedByMe: nextSaved };
        });
        persistPosts(next);
        return next;
      });
      if (isSupabaseConfigured && supabase && userId) {
        if (nextSaved) {
          await supabase.from('post_saves').upsert({ user_id: userId, post_id: postId });
        } else {
          await supabase
            .from('post_saves')
            .delete()
            .eq('user_id', userId)
            .eq('post_id', postId);
        }
      }
    },
    [userId, persistPosts]
  );

  const addRecentSearch = useCallback(
    async (query: string) => {
      const clean = query.trim();
      if (clean.length < 2) return;
      setRecentSearches((prev) => {
        const next = [clean, ...prev.filter((q) => q.toLowerCase() !== clean.toLowerCase())].slice(0, 10);
        persistSearches(next);
        return next;
      });
      if (isSupabaseConfigured && supabase && userId) {
        await supabase.rpc('record_recent_search', { p_query: clean });
      }
    },
    [userId, persistSearches]
  );

  const removeRecentSearch = useCallback(
    (query: string) => {
      setRecentSearches((prev) => {
        const next = prev.filter((q) => q !== query);
        persistSearches(next);
        return next;
      });
    },
    [persistSearches]
  );

  const clearRecentSearches = useCallback(async () => {
    setRecentSearches([]);
    persistSearches([]);
    if (isSupabaseConfigured && supabase && userId) {
      await supabase.rpc('clear_recent_searches');
    }
  }, [userId, persistSearches]);

  return (
    <PostsContext.Provider
      value={{
        posts,
        recentSearches,
        createPost,
        deletePost,
        toggleLikePost,
        toggleSavePost,
        addRecentSearch,
        removeRecentSearch,
        clearRecentSearches,
        refreshPosts: loadPostsAndSearches,
      }}>
      {children}
    </PostsContext.Provider>
  );
}

export function usePosts() {
  const ctx = useContext(PostsContext);
  if (!ctx) {
    throw new Error('usePosts must be used within PostsProvider');
  }
  return ctx;
}
