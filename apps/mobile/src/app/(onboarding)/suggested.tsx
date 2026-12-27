import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Avatar, PillButton, StepProgress, SurfaceCard } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import {
  PREVIEW_SUGGESTED_PEOPLE,
  type SuggestedPerson,
} from '@/features/onboarding/cities';
import { useTheme } from '@/hooks/use-theme';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export default function OnboardingSuggestedScreen() {
  const theme = useTheme();
  const { draft, userId, updateDraft } = useAuth();
  const [people, setPeople] = useState<SuggestedPerson[]>(
    isSupabaseConfigured ? [] : PREVIEW_SUGGESTED_PEOPLE
  );
  const [followed, setFollowed] = useState<string[]>(draft.followedIds);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let active = true;

    supabase
      .from('profiles')
      .select('id, name, username, city, bio')
      .eq('status', 'active')
      .neq('id', userId ?? '')
      .limit(10)
      .then(({ data }) => {
        if (!active || !data) return;
        setPeople(
          data.map((row) => ({
            id: row.id,
            name: row.name || row.username || 'MinGo member',
            username: row.username ?? 'member',
            city: row.city ?? '',
            bio: row.bio ?? '',
            sharedInterestCount: 0,
          }))
        );
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const toggleFollow = (personId: string) => {
    setFollowed((prev) =>
      prev.includes(personId)
        ? prev.filter((id) => id !== personId)
        : [...prev, personId]
    );
  };

  const handleNext = (skip: boolean) => {
    updateDraft({ followedIds: skip ? [] : followed });
    router.push('/(onboarding)/success');
  };

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <StepProgress current={4} total={4} />

        <View style={styles.header}>
          <ThemedText variant="largeTitle" accessibilityRole="header">
            People to follow
          </ThemedText>
          <ThemedText variant="subhead" color="textSecondary">
            Follow a few people to see their posts and public plans. You can skip this
            for now.
          </ThemedText>
        </View>

        <View style={styles.list}>
          {people.map((person) => {
            const isFollowing = followed.includes(person.id);
            return (
              <SurfaceCard key={person.id} style={styles.personCard}>
                <View style={styles.row}>
                  <Avatar size={44} />
                  <View style={styles.personInfo}>
                    <ThemedText variant="headline">{person.name}</ThemedText>
                    <ThemedText variant="footnote" color="textSecondary">
                      @{person.username}
                      {person.city ? ` · ${person.city}` : ''}
                    </ThemedText>
                  </View>
                  <PillButton
                    label={isFollowing ? 'Following' : 'Follow'}
                    variant={isFollowing ? 'outline' : 'dark'}
                    pill
                    onPress={() => toggleFollow(person.id)}
                  />
                </View>
                {person.bio ? (
                  <ThemedText variant="subhead" color="textSecondary">
                    {person.bio}
                  </ThemedText>
                ) : null}
              </SurfaceCard>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: theme.separator }]}>
        <PillButton
          label={followed.length > 0 ? `Continue (${followed.length})` : 'Continue'}
          fullWidth
          onPress={() => handleNext(false)}
        />
        <PillButton
          label="Skip for now"
          variant="secondary"
          fullWidth
          onPress={() => handleNext(true)}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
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
  list: {
    gap: Spacing.three,
  },
  personCard: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  personInfo: {
    flex: 1,
    gap: 2,
  },
  footer: {
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.four,
    gap: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
