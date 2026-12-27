import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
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
import { AppIcon, Banner, PillButton, TextField } from '@/components/ui';
import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { usePosts } from '@/features/posts/posts-context';
import { useTheme } from '@/hooks/use-theme';

/**
 * Create Post screen (EXP-1):
 * - Photo-first Airbnb aesthetic (optional gallery photo or preview preset)
 * - Caption up to 1000 characters
 * - Optional public place label & city
 */
export default function CreatePostScreen() {
  const theme = useTheme();
  const { draft: profileDraft } = useAuth();
  const { createPost } = usePosts();

  const [caption, setCaption] = useState('');
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [mediaPreset, setMediaPreset] = useState<'cafe' | 'hills' | undefined>('cafe');
  const [placeLabel, setPlaceLabel] = useState('');
  const [city, setCity] = useState(profileDraft.city ?? 'Bengaluru');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canPost = caption.trim().length > 0 || Boolean(mediaUri || mediaPreset);

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.82,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      setMediaUri(result.assets[0].uri);
      setMediaPreset(undefined);
      setError(null);
    }
  };

  const handlePublish = async () => {
    setError(null);
    setSubmitting(true);
    const res = await createPost({
      caption,
      mediaUri,
      mediaPreset,
      city,
      placeLabel,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not share post.');
      return;
    }

    router.replace('/(tabs)/community');
  };

  const previewSource = mediaUri
    ? { uri: mediaUri }
    : mediaPreset === 'hills'
      ? require('@/assets/images/trip_hills.jpg')
      : mediaPreset === 'cafe'
        ? require('@/assets/images/hangout_cafe.jpg')
        : null;

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <Stack.Screen
        options={{
          title: 'New post',
          headerShown: true,
          headerShadowVisible: false,
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          headerLeft: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={() => router.back()}
              style={styles.closeBtn}>
              <AppIcon name="xmark" size={20} weight="semibold" tintColor={theme.text} />
            </Pressable>
          ),
        }}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <ThemedText variant="subhead" color="textSecondary">
            Share a photo, weekend find, or idea with people in your city.
          </ThemedText>

          {/* Photo preview & picker */}
          <View style={styles.fieldGroup}>
            {previewSource ? (
              <View style={styles.photoFrame}>
                <Image
                  source={previewSource}
                  style={styles.photo}
                  contentFit="cover"
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove photo"
                  onPress={() => {
                    setMediaUri(null);
                    setMediaPreset(undefined);
                  }}
                  style={styles.removeBadge}>
                  <AppIcon name="xmark" size={16} tintColor="#FFFFFF" />
                </Pressable>
              </View>
            ) : null}

            <View style={styles.photoActions}>
              <PillButton
                label={previewSource ? 'Replace photo' : 'Add photo'}
                variant="outline"
                onPress={pickPhoto}
                style={styles.flex}
              />
              <PillButton
                label={
                  mediaPreset === 'cafe'
                    ? 'Outdoors'
                    : mediaPreset === 'hills'
                      ? 'Text only'
                      : 'Sample photo'
                }
                variant="secondary"
                onPress={() => {
                  setMediaUri(null);
                  setMediaPreset((prev) =>
                    prev === 'cafe' ? 'hills' : prev === 'hills' ? undefined : 'cafe'
                  );
                }}
              />
            </View>
          </View>

          <TextField
            label="Caption"
            value={caption}
            onChangeText={(text) => {
              setCaption(text);
              if (error) setError(null);
            }}
            placeholder="What did you discover today?"
            multiline
            maxLength={1000}
            helperText={`${caption.length}/1000`}
          />

          <TextField
            label="City (optional)"
            value={city}
            onChangeText={setCity}
            placeholder="e.g. Bengaluru"
          />

          <TextField
            label="Place label (optional)"
            value={placeLabel}
            onChangeText={setPlaceLabel}
            placeholder="e.g. Cubbon Park or a favorite cafe"
          />

          {error ? <Banner tone="error" message={error} /> : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.separator }]}>
          <PillButton
            label="Share post"
            fullWidth
            disabled={!canPost}
            loading={submitting}
            onPress={handlePublish}
          />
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
  closeBtn: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: Spacing.six,
    gap: Spacing.four,
  },
  fieldGroup: {
    gap: Spacing.two,
  },
  photoFrame: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  removeBadge: {
    position: 'absolute',
    top: Spacing.three,
    right: Spacing.three,
    width: 32,
    height: 32,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  footer: {
    paddingHorizontal: Spacing.six,
    paddingVertical: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
