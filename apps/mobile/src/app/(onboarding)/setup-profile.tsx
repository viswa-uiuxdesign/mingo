import { profileSetupSchema, usernameSchema } from '@mingo/shared';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, Avatar, Banner, PillButton, StepProgress, TextField } from '@/components/ui';
import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { checkUsernameAvailability } from '@/features/auth/auth-service';
import { useTheme } from '@/hooks/use-theme';

export default function OnboardingProfileScreen() {
  const theme = useTheme();
  const { draft, userId, contactLabel, authMethod, updateDraft } = useAuth();

  const [name, setName] = useState(draft.name);
  const [username, setUsername] = useState(draft.username);
  const [bio, setBio] = useState(draft.bio);
  const [avatarUri, setAvatarUri] = useState<string | null>(draft.avatarUri);

  const [nameError, setNameError] = useState<string | null>(null);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);

  // Live username validation per Apple HIG Text Fields guidance
  useEffect(() => {
    const trimmed = username.trim().toLowerCase();
    if (!trimmed) {
      setUsernameError(null);
      setUsernameAvailable(null);
      return;
    }

    const parsed = usernameSchema.safeParse(trimmed);
    if (!parsed.success) {
      setUsernameError(parsed.error.issues[0]?.message ?? 'Invalid username.');
      setUsernameAvailable(false);
      return;
    }

    setUsernameError(null);
    let cancelled = false;
    setCheckingUsername(true);

    const timer = setTimeout(async () => {
      const available = await checkUsernameAvailability(trimmed, userId);
      if (cancelled) return;
      setCheckingUsername(false);
      setUsernameAvailable(available);
      if (!available) {
        setUsernameError('That username is already taken.');
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, userId]);

  const handlePickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.75,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setAvatarUri(result.assets[0].uri);
    }
  };

  const handleContinue = () => {
    setNameError(null);
    const parsed = profileSetupSchema.safeParse({
      name: name.trim(),
      username: username.trim().toLowerCase(),
      bio: bio.trim() || null,
      avatar_url: avatarUri?.startsWith('http') ? avatarUri : null,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'name') setNameError(issue.message);
        if (issue.path[0] === 'username') setUsernameError(issue.message);
      }
      return;
    }

    if (usernameAvailable === false) {
      setUsernameError('That username is already taken.');
      return;
    }

    updateDraft({
      name: parsed.data.name,
      username: parsed.data.username,
      bio: parsed.data.bio ?? '',
      avatarUri,
    });
    router.push('/(onboarding)/interests');
  };

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <StepProgress current={1} total={4} />

          <View style={styles.header}>
            <ThemedText variant="largeTitle" accessibilityRole="header">
              Set up your profile
            </ThemedText>
            <ThemedText variant="subhead" color="textSecondary">
              Choose how people see you on MinGo. Photo and bio are optional.
            </ThemedText>
          </View>

          {contactLabel ? (
            <Banner
              tone="success"
              icon="checkmark.shield.fill"
              message={`${authMethod === 'apple' ? 'Apple email: ' : 'Signed in as '}${contactLabel}`}
            />
          ) : null}

          <View style={styles.avatarRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={avatarUri ? 'Change profile photo' : 'Add profile photo'}
              onPress={handlePickPhoto}
              style={[
                styles.avatarPicker,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}>
              {avatarUri ? (
                <Avatar uri={avatarUri} size={72} />
              ) : (
                <AppIcon name="camera.fill" size={24} tintColor={theme.textSecondary} />
              )}
            </Pressable>
            <View style={styles.avatarCopy}>
              <ThemedText variant="headline">Profile photo</ThemedText>
              <ThemedText variant="footnote" color="textSecondary">
                Optional · Tap to pick from your library
              </ThemedText>
              {avatarUri ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove photo"
                  onPress={() => setAvatarUri(null)}
                  style={styles.removePhoto}>
                  <ThemedText variant="footnote" color="danger">
                    Remove photo
                  </ThemedText>
                </Pressable>
              ) : null}
            </View>
          </View>

          <TextField
            label="Name"
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (nameError) setNameError(null);
            }}
            onClear={() => setName('')}
            placeholder="Your full name"
            textContentType="name"
            autoComplete="name"
            error={nameError}
          />

          <TextField
            label="Username"
            leadingPrefix="@"
            value={username}
            onChangeText={(text) => setUsername(text.replace(/\s+/g, '').toLowerCase())}
            onClear={() => setUsername('')}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="your_handle"
            error={usernameError}
            helperText={
              checkingUsername
                ? 'Checking availability…'
                : usernameAvailable
                  ? 'Username is available.'
                  : '3–24 lowercase letters, numbers, or underscores.'
            }
          />

          <TextField
            label="Bio (optional)"
            value={bio}
            onChangeText={setBio}
            placeholder="What do you love doing on weekends?"
            multiline
            maxLength={240}
            helperText={`${bio.length}/240`}
          />
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.separator }]}>
          <PillButton label="Continue" fullWidth onPress={handleContinue} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.six,
    gap: Spacing.four,
  },
  header: {
    gap: Spacing.two,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
  },
  avatarPicker: {
    width: 72,
    height: 72,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarCopy: {
    flex: 1,
    gap: 2,
  },
  removePhoto: {
    minHeight: TouchTarget.min - 12,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  footer: {
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
