import * as AppleAuthentication from 'expo-apple-authentication';
import * as AuthSession from 'expo-auth-session';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { isSupabaseConfigured, supabase } from '@/lib/supabase';

WebBrowser.maybeCompleteAuthSession();

export type AuthMethod = 'email' | 'phone' | 'google' | 'apple';

export interface AuthActionResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}

export async function sendOtpCode(
  channel: 'email' | 'phone',
  destination: string
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true };
  }

  try {
    const response =
      channel === 'email'
        ? await supabase.auth.signInWithOtp({
            email: destination,
            options: { shouldCreateUser: true },
          })
        : await supabase.auth.signInWithOtp({
            phone: destination,
            options: { shouldCreateUser: true },
          });

    if (response.error) {
      return { ok: false, error: response.error.message };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to send code. Check your connection.',
    };
  }
}

export async function verifyOtpCode(
  channel: 'email' | 'phone',
  destination: string,
  token: string
): Promise<AuthActionResult<{ userId: string; email?: string | null; phone?: string | null }>> {
  if (!isSupabaseConfigured || !supabase) {
    if (token === '000000') {
      return {
        ok: false,
        error: 'That code is incorrect. Please check and try again.',
      };
    }
    return {
      ok: true,
      data: {
        userId: 'preview-user',
        email: channel === 'email' ? destination : null,
        phone: channel === 'phone' ? destination : null,
      },
    };
  }

  try {
    const response =
      channel === 'email'
        ? await supabase.auth.verifyOtp({
            email: destination,
            token,
            type: 'email',
          })
        : await supabase.auth.verifyOtp({
            phone: destination,
            token,
            type: 'sms',
          });

    if (response.error || !response.data.user) {
      return {
        ok: false,
        error: response.error?.message ?? 'Incorrect or expired code.',
      };
    }

    return {
      ok: true,
      data: {
        userId: response.data.user.id,
        email: response.data.user.email,
        phone: response.data.user.phone,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to verify code. Please try again.',
    };
  }
}

function extractAuthParams(rawUrl: string): {
  code: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  error: string | null;
} {
  const parsed = new URL(rawUrl);
  const hashRaw = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash;
  const hashParams = new URLSearchParams(hashRaw);

  return {
    code: parsed.searchParams.get('code') ?? hashParams.get('code'),
    accessToken: hashParams.get('access_token'),
    refreshToken: hashParams.get('refresh_token'),
    error:
      parsed.searchParams.get('error_description') ??
      hashParams.get('error_description') ??
      parsed.searchParams.get('error') ??
      hashParams.get('error'),
  };
}

export async function completeOAuthFromUrl(
  rawUrl: string
): Promise<AuthActionResult<{ userId: string; email?: string | null; name?: string | null }>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  try {
    const params = extractAuthParams(rawUrl);
    if (params.error) {
      return { ok: false, error: params.error };
    }

    let user = null;

    if (params.code) {
      const sessionRes = await supabase.auth.exchangeCodeForSession(params.code);
      if (sessionRes.error || !sessionRes.data.user) {
        // Fallback in case the callback route already exchanged the single-use code.
        const existing = await supabase.auth.getSession();
        if (existing.data.session?.user) {
          user = existing.data.session.user;
        } else {
          return {
            ok: false,
            error: sessionRes.error?.message ?? 'Could not complete Google Sign-In.',
          };
        }
      } else {
        user = sessionRes.data.user;
      }
    } else if (params.accessToken && params.refreshToken) {
      const sessionRes = await supabase.auth.setSession({
        access_token: params.accessToken,
        refresh_token: params.refreshToken,
      });
      if (sessionRes.error || !sessionRes.data.user) {
        return {
          ok: false,
          error: sessionRes.error?.message ?? 'Could not restore Google session.',
        };
      }
      user = sessionRes.data.user;
    } else {
      return { ok: false, error: 'Missing authorization code from Google.' };
    }

    return {
      ok: true,
      data: {
        userId: user.id,
        email: user.email,
        name:
          (user.user_metadata?.full_name as string | undefined) ??
          (user.user_metadata?.name as string | undefined) ??
          null,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Google Sign-In failed.',
    };
  }
}

function getOAuthRedirectUri(): string {
  if (Platform.OS === 'web') {
    return AuthSession.makeRedirectUri({ path: 'auth/callback' });
  }

  const linkingUri = typeof Constants.linkingUri === 'string' ? Constants.linkingUri : '';
  const linkingMatch = linkingUri.match(/^(exps?):\/\/([^/?#]+)/);
  if (linkingMatch) {
    return `${linkingMatch[1]}://${linkingMatch[2]}/--/auth/callback`;
  }

  const isExpoGo =
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.appOwnership === 'expo' ||
    Boolean(Constants.expoGoConfig?.developer);

  if (isExpoGo) {
    const rawHost = Constants.expoConfig?.hostUri ?? '';
    const hostWithoutScheme = rawHost.replace(/^[a-zA-Z0-9+.-]+:\/\//, '').replace(/\/+$/, '');
    if (hostWithoutScheme) {
      return `exp://${hostWithoutScheme}/--/auth/callback`;
    }
    return AuthSession.makeRedirectUri({ path: 'auth/callback' });
  }

  return AuthSession.makeRedirectUri({ scheme: 'mingo', path: 'auth/callback' });
}

export async function signInWithGoogle(): Promise<
  AuthActionResult<{ userId: string; email?: string | null; name?: string | null }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: true,
      data: {
        userId: 'preview-google-user',
        email: 'preview@example.com',
        name: '',
      },
    };
  }

  try {
    const redirectTo = getOAuthRedirectUri();
    if (__DEV__) {
      console.log('[MinGo Auth] env:', {
        executionEnvironment: Constants.executionEnvironment,
        linkingUri: Constants.linkingUri,
        hostUri: Constants.expoConfig?.hostUri,
        redirectTo,
      });
    }

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });

    if (error || !data.url) {
      return { ok: false, error: error?.message ?? 'Could not start Google Sign-In.' };
    }

    // Race WebBrowser.openAuthSessionAsync against Linking URL events so Expo Go
    // cannot hang indefinitely if the OS delivers the redirect through Linking instead.
    const callbackUrl = await new Promise<string | null>((resolve) => {
      let settled = false;
      const linkingSub = Linking.addEventListener('url', ({ url }) => {
        if (
          url &&
          (url.includes('auth/callback') || url.includes('code=') || url.includes('access_token='))
        ) {
          if (__DEV__) {
            console.log('[MinGo Auth] caught callback via Linking');
          }
          if (Platform.OS !== 'web') {
            WebBrowser.dismissBrowser().catch(() => {});
          }
          finish(url);
        }
      });

      const finish = (url: string | null) => {
        if (settled) return;
        settled = true;
        linkingSub.remove();
        resolve(url);
      };

      WebBrowser.openAuthSessionAsync(data.url, redirectTo)
        .then((result) => {
          if (__DEV__) {
            console.log('[MinGo Auth] openAuthSessionAsync result:', result.type);
          }
          if (result.type === 'success' && result.url) {
            finish(result.url);
          } else {
            finish(null);
          }
        })
        .catch(() => finish(null));
    });

    if (!callbackUrl) {
      // One last check in case auth/callback route completed the session while dismissing.
      const existing = await supabase.auth.getSession();
      if (existing.data.session?.user) {
        const user = existing.data.session.user;
        return {
          ok: true,
          data: {
            userId: user.id,
            email: user.email,
            name:
              (user.user_metadata?.full_name as string | undefined) ??
              (user.user_metadata?.name as string | undefined) ??
              null,
          },
        };
      }
      return { ok: false, error: 'Google Sign-In was cancelled.' };
    }

    return await completeOAuthFromUrl(callbackUrl);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Google Sign-In failed.',
    };
  }
}

export async function signInWithApple(): Promise<
  AuthActionResult<{ userId: string; email?: string | null; name?: string | null }>
> {
  if (Platform.OS !== 'ios') {
    return { ok: false, error: 'Sign in with Apple is only available on iOS.' };
  }

  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: true,
      data: {
        userId: 'preview-apple-user',
        email: 'private-relay@privaterelay.appleid.com',
        name: '',
      },
    };
  }

  try {
    const rawNonce = Crypto.randomUUID();
    const hashedNonce = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      rawNonce
    );

    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });

    if (!credential.identityToken) {
      return { ok: false, error: 'Apple did not return an identity token.' };
    }

    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
      nonce: rawNonce,
    });

    if (error || !data.user) {
      return { ok: false, error: error?.message ?? 'Could not complete Sign in with Apple.' };
    }

    const fullName = [credential.fullName?.givenName, credential.fullName?.familyName]
      .filter(Boolean)
      .join(' ')
      .trim();

    return {
      ok: true,
      data: {
        userId: data.user.id,
        email: credential.email ?? data.user.email,
        name: fullName || (data.user.user_metadata?.full_name as string | undefined) || null,
      },
    };
  } catch (err) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: string }).code === 'ERR_REQUEST_CANCELED'
    ) {
      return { ok: false, error: 'Sign in with Apple was cancelled.' };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Sign in with Apple failed.',
    };
  }
}

export async function checkUsernameAvailability(
  username: string,
  excludeUserId?: string | null
): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) {
    return username !== 'taken' && username !== 'mingo';
  }

  let query = supabase
    .from('profiles')
    .select('id')
    .eq('username', username.toLowerCase())
    .limit(1);

  if (excludeUserId) {
    query = query.neq('id', excludeUserId);
  }

  const { data, error } = await query;
  if (error) return true; // Defer final enforcement to unique DB constraint
  return !data || data.length === 0;
}
