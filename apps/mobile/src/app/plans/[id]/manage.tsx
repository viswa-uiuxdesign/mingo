import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, Avatar, PillButton, StateView, SurfaceCard } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { usePlans } from '@/features/plans/plans-context';
import { getConfirmedCount } from '@/features/plans/plans-service';
import { useTheme } from '@/hooks/use-theme';

/**
 * Host participant management screen (JOIN-3 / JOIN-4):
 * - Pending join requests with Approve / Decline
 * - Confirmed participants with Remove (host cannot remove themselves)
 * - Capacity guard disables Approve when plan is full
 */
export default function ManageParticipantsScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getPlanById, reviewParticipant } = usePlans();

  const [busyKey, setBusyKey] = useState<string | null>(null);

  const plan = id ? getPlanById(id) : undefined;

  if (!plan) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ headerShown: true, title: 'Participants' }} />
        <View style={styles.content}>
          <StateView
            kind="error"
            title="Plan not found"
            description="Could not load participant list."
            actionLabel="Go back"
            onAction={() => router.back()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const confirmedCount = getConfirmedCount(plan);
  const isFull = confirmedCount >= plan.capacity;
  const pending = plan.participants.filter((p) => p.status === 'pending');
  const confirmed = plan.participants.filter((p) => p.status === 'confirmed');

  const handleDecision = async (
    participantUserId: string,
    decision: 'approve' | 'reject' | 'remove'
  ) => {
    const key = `${participantUserId}:${decision}`;
    setBusyKey(key);
    const res = await reviewParticipant(plan.id, participantUserId, decision);
    setBusyKey(null);
    if (!res.ok) {
      Alert.alert('Action failed', res.error ?? 'Please try again.');
    }
  };

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Manage participants',
          headerShadowVisible: true,
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          headerBackButtonDisplayMode: 'minimal',
        }}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <SurfaceCard style={styles.summaryCard}>
          <AppIcon name="person.2" size={20} tintColor={theme.text} />
          <View style={styles.flex}>
            <ThemedText variant="headline">{plan.title}</ThemedText>
            <ThemedText variant="footnote" color="textSecondary">
              {confirmedCount} of {plan.capacity} spots confirmed
              {isFull ? ' · Plan is full' : ''}
            </ThemedText>
          </View>
        </SurfaceCard>

        <View style={styles.section}>
          <ThemedText variant="title3">Pending requests ({pending.length})</ThemedText>
          {pending.length === 0 ? (
            <StateView
              kind="empty"
              title="No pending requests"
              description="New join requests will appear here when people ask to join."
            />
          ) : (
            pending.map((person) => (
              <SurfaceCard key={person.userId} elevated style={styles.personCard}>
                <View style={styles.personRow}>
                  <Avatar uri={person.avatarUrl} size={44} />
                  <View style={styles.flex}>
                    <ThemedText variant="headline">{person.name}</ThemedText>
                    <ThemedText variant="caption1" color="textSecondary">
                      @{person.username}
                    </ThemedText>
                  </View>
                </View>
                <View style={styles.actionsRow}>
                  <PillButton
                    label={isFull ? 'Full' : 'Approve'}
                    variant={isFull ? 'secondary' : 'primary'}
                    disabled={isFull}
                    loading={busyKey === `${person.userId}:approve`}
                    onPress={() => handleDecision(person.userId, 'approve')}
                    style={styles.flex}
                  />
                  <PillButton
                    label="Decline"
                    variant="outline"
                    loading={busyKey === `${person.userId}:reject`}
                    onPress={() => handleDecision(person.userId, 'reject')}
                    style={styles.flex}
                  />
                </View>
              </SurfaceCard>
            ))
          )}
        </View>

        <View style={styles.section}>
          <ThemedText variant="title3">Confirmed ({confirmed.length})</ThemedText>
          <View style={[styles.list, { borderTopColor: theme.separator }]}>
            {confirmed.map((person) => {
              const isHost = person.userId === plan.hostId;
              return (
                <View
                  key={person.userId}
                  style={[styles.confirmedRow, { borderBottomColor: theme.separator }]}>
                  <Avatar uri={person.avatarUrl} size={44} />
                  <View style={styles.flex}>
                    <ThemedText variant="headline">
                      {person.name}
                      {isHost ? ' (Host)' : ''}
                    </ThemedText>
                    <ThemedText variant="caption1" color="textSecondary">
                      @{person.username}
                    </ThemedText>
                  </View>
                  {!isHost ? (
                    <PillButton
                      label="Remove"
                      variant="outline"
                      pill
                      loading={busyKey === `${person.userId}:remove`}
                      onPress={() => handleDecision(person.userId, 'remove')}
                    />
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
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
    gap: Spacing.five,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  section: {
    gap: Spacing.three,
  },
  personCard: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  confirmedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
