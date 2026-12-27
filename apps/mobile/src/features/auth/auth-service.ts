import * as AppleAuthentication from 'expo-apple-authentication';
import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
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
    const redirectTo = AuthSession.makeRedirectUri({ scheme: 'mingo', path: 'auth/callback' });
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

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success' || !result.url) {
      return { ok: false, error: 'Google Sign-In was cancelled.' };
    }

    const parsed = new URL(result.url);
    const code = parsed.searchParams.get('code');
    if (!code) {
      return { ok: false, error: 'Missing authorization code from Google.' };
    }

    const sessionRes = await supabase.auth.exchangeCodeForSession(code);
    if (sessionRes.error || !sessionRes.data.user) {
      return {
        ok: false,
        error: sessionRes.error?.message ?? 'Could not complete Google Sign-In.',
      };
    }

    return {
      ok: true,
      data: {
        userId: sessionRes.data.user.id,
        email: sessionRes.data.user.email,
        name:
          (sessionRes.data.user.user_metadata?.full_name as string | undefined) ??
          (sessionRes.data.user.user_metadata?.name as string | undefined) ??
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
