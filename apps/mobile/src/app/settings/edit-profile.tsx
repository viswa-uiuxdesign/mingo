import {
  ONBOARDING_MIN_INTERESTS,
  PLAN_CATEGORIES,
  interestsSelectionSchema,
  profileSetupSchema,
  usernameSchema,
} from '@mingo/shared';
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
import { AppIcon, Avatar, Banner, FilterChip, PillButton, TextField } from '@/components/ui';
import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { checkUsernameAvailability } from '@/features/auth/auth-service';
import { useTheme } from '@/hooks/use-theme';

export default function EditProfileScreen() {
  const theme = useTheme();
  const { draft, userId, saveProfileEdits } = useAuth();

  const [name, setName] = useState(draft.name);
  const [username, setUsername] = useState(draft.username);
  const [bio, setBio] = useState(draft.bio);
  const [avatarUri, setAvatarUri] = useState<string | null>(draft.avatarUri);
  const [interests, setInterests] = useState<string[]>(draft.interests);

  const [nameError, setNameError] = useState<string | null>(null);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [interestError, setInterestError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const trimmed = username.trim().toLowerCase();
    if (!trimmed || trimmed === draft.username.toLowerCase()) {
      setUsernameError(null);
      setUsernameAvailable(trimmed ? true : null);
      return;
    }

    const parsed = usernameSchema.safeParse(trimmed);
    if (!parsed.success) {
      setUsernameError(parsed.error.issues[0]?.message ?? 'Invalid username.');
      setUsernameAvailable(false);
      return;
    }

    let cancelled = false;
    setUsernameError(null);
    setCheckingUsername(true);
    const timer = setTimeout(async () => {
      const available = await checkUsernameAvailability(trimmed, userId);
      if (cancelled) return;
      setCheckingUsername(false);
      setUsernameAvailable(available);
      if (!available) setUsernameError('That username is already taken.');
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, draft.username, userId]);

  const handlePickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;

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

  const toggleInterest = (id: string) => {
    setInterestError(null);
    setInterests((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    setNameError(null);
    setInterestError(null);
    setSaveError(null);

    const parsedProfile = profileSetupSchema.safeParse({
      name: name.trim(),
      username: username.trim().toLowerCase(),
      bio: bio.trim() || null,
      avatar_url: avatarUri?.startsWith('http') ? avatarUri : null,
    });

    if (!parsedProfile.success) {
      for (const issue of parsedProfile.error.issues) {
        if (issue.path[0] === 'name') setNameError(issue.message);
        if (issue.path[0] === 'username') setUsernameError(issue.message);
      }
      return;
    }

    if (usernameAvailable === false) {
      setUsernameError('That username is already taken.');
      return;
    }

    const parsedInterests = interestsSelectionSchema.safeParse(interests);
    if (!parsedInterests.success) {
      setInterestError(
        parsedInterests.error.issues[0]?.message ??
          `Pick at least ${ONBOARDING_MIN_INTERESTS} interests.`
      );
      return;
    }

    setSaving(true);
    const res = await saveProfileEdits({
      name: parsedProfile.data.name,
      username: parsedProfile.data.username,
      bio: parsedProfile.data.bio ?? '',
      avatarUri,
      interests: parsedInterests.data,
    });
    setSaving(false);

    if (!res.ok) {
      setSaveError(res.error ?? 'Could not save changes.');
      return;
    }

    router.back();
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
          <View style={styles.avatarRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change profile photo"
              onPress={handlePickPhoto}
              style={[
                styles.avatarPicker,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}>
              {avatarUri ? (
                <Avatar uri={avatarUri} size={76} />
              ) : (
                <AppIcon name="camera.fill" size={26} tintColor={theme.textSecondary} />
              )}
            </Pressable>
            <View style={styles.flex}>
              <ThemedText variant="headline">Profile photo</ThemedText>
              <ThemedText variant="footnote" color="textSecondary">
                Tap to update your photo
              </ThemedText>
              {avatarUri ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setAvatarUri(null)}
                  style={styles.removeBtn}>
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
            error={usernameError}
            helperText={
              checkingUsername
                ? 'Checking availability…'
                : usernameAvailable && username.trim().toLowerCase() !== draft.username.toLowerCase()
                  ? 'Username is available.'
                  : '3–24 lowercase letters, numbers, or underscores.'
            }
          />

          <TextField
            label="Bio"
            value={bio}
            onChangeText={setBio}
            placeholder="Tell people what plans you love"
            multiline
            maxLength={240}
            helperText={`${bio.length}/240`}
          />

          <View style={styles.section}>
            <ThemedText variant="subhead" style={styles.sectionLabel}>
              Interests ({interests.length} selected · {ONBOARDING_MIN_INTERESTS} min)
            </ThemedText>
            <View style={styles.chipGrid}>
              {PLAN_CATEGORIES.map((category) => (
                <FilterChip
                  key={category.id}
                  label={category.label}
                  selected={interests.includes(category.id)}
                  onPress={() => toggleInterest(category.id)}
                />
              ))}
            </View>
            {interestError ? <Banner tone="error" message={interestError} /> : null}
          </View>

          {saveError ? <Banner tone="error" message={saveError} /> : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.separator }]}>
          <PillButton label="Save changes" fullWidth loading={saving} onPress={handleSave} />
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
    padding: Spacing.six,
    gap: Spacing.four,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
  },
  avatarPicker: {
    width: 76,
    height: 76,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  removeBtn: {
    minHeight: TouchTarget.min - 14,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  section: {
    gap: Spacing.two,
  },
  sectionLabel: {
    fontWeight: '600',
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  footer: {
    paddingHorizontal: Spacing.six,
    paddingVertical: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
