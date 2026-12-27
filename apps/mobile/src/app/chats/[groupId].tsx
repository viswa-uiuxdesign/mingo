import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, PillButton, StateView, SurfaceCard } from '@/components/ui';
import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { useChat } from '@/features/chat/chat-context';
import { formatShortTime } from '@/features/chat/chat-service';
import { usePlans } from '@/features/plans/plans-context';
import { useTheme } from '@/hooks/use-theme';

/**
 * Persistent Group Chat screen (CHT-1 .. CHT-5):
 * - Decoupled from individual plans so chat stays open after a plan ends
 * - Supports text, image, system, and clickable plan_card messages
 * - Mute/Unmute, Report message, Delete own/host message, Host member removal
 * - "New plan in group" CTA reuses this group_id inside Hangout Creator
 */
export default function GroupChatScreen() {
  const theme = useTheme();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const { userId } = useAuth();
  const { plans } = usePlans();
  const {
    groups,
    ensureGroup,
    getMessages,
    sendTextMessage,
    sendImageMessage,
    deleteMessage,
    toggleGroupMute,
    removeMember,
    subscribeToGroup,
  } = useChat();

  const [composer, setComposer] = useState('');
  const [sending, setSending] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const effectiveUserId = userId ?? 'preview-user';
  const linkedPlan = plans.find((p) => p.groupId === groupId);
  const existingGroup = groups.find((g) => g.id === groupId);

  // Lazily register a local preview group when opening a newly created plan's chat
  useEffect(() => {
    if (!groupId || existingGroup || !linkedPlan) return;
    ensureGroup({
      groupId,
      name: linkedPlan.title,
      originPlanId: linkedPlan.id,
      hostId: linkedPlan.hostId,
      hostName: linkedPlan.hostName,
      hostUsername: linkedPlan.hostUsername,
    });
  }, [groupId, existingGroup, linkedPlan, ensureGroup]);

  useEffect(() => {
    if (!groupId) return;
    return subscribeToGroup(groupId);
  }, [groupId, subscribeToGroup]);

  const messages = groupId ? getMessages(groupId) : [];

  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(t);
  }, [messages.length]);

  if (!groupId) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ headerShown: true, title: 'Group chat' }} />
        <View style={styles.emptyWrap}>
          <StateView
            kind="error"
            title="Chat not found"
            description="Could not find this group chat."
            actionLabel="Go back"
            onAction={() => router.back()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const groupName = existingGroup?.name ?? linkedPlan?.title ?? 'Group chat';
  const isMuted = existingGroup?.muted ?? false;
  const members = existingGroup?.members ?? [];
  const isHost =
    members.some((m) => m.userId === effectiveUserId && m.role === 'host') ||
    linkedPlan?.hostId === effectiveUserId;
  const planEnded = linkedPlan?.status === 'completed';

  const handleSend = async () => {
    if (!composer.trim() || sending) return;
    const text = composer;
    setComposer('');
    setSending(true);
    const res = await sendTextMessage(groupId, text);
    setSending(false);
    if (!res.ok) {
      setComposer(text);
      Alert.alert('Could not send', res.error ?? 'Please try again.');
    }
  };

  const handlePickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      const res = await sendImageMessage(groupId, result.assets[0].uri);
      if (!res.ok) {
        Alert.alert('Image failed', res.error ?? 'Could not upload image.');
      }
    }
  };

  const handleDeleteMsg = (messageId: string) => {
    const exec = async () => {
      const res = await deleteMessage(groupId, messageId);
      if (!res.ok) Alert.alert('Could not delete', res.error ?? 'Try again.');
    };
    if (Platform.OS === 'web') {
      exec();
      return;
    }
    Alert.alert('Delete message?', 'This message will be removed from the group.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: exec },
    ]);
  };

  const handleRemoveMember = (targetId: string, targetName: string) => {
    const exec = async () => {
      const res = await removeMember(groupId, targetId);
      if (!res.ok) Alert.alert('Could not remove', res.error ?? 'Try again.');
    };
    if (Platform.OS === 'web') {
      exec();
      return;
    }
    Alert.alert(`Remove ${targetName}?`, 'They will no longer see new messages here.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: exec },
    ]);
  };

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: groupName,
          headerShadowVisible: true,
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          headerBackButtonDisplayMode: 'minimal',
          headerRight: () => (
            <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isMuted ? 'Unmute group' : 'Mute group'}
                onPress={() => toggleGroupMute(groupId)}
                style={styles.headerIconBtn}>
                <AppIcon
                  name={isMuted ? 'bell.slash' : 'bell'}
                  size={19}
                  tintColor={isMuted ? theme.textSecondary : theme.text}
                />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Group members"
                onPress={() => setShowMembers((prev) => !prev)}
                style={styles.headerIconBtn}>
                <AppIcon name="person.2" size={19} tintColor={theme.text} />
              </Pressable>
            </View>
          ),
        }}
      />

      {/* Persistent group bar: always offers "New plan in this group" */}
      <View
        style={[
          styles.topBanner,
          { backgroundColor: theme.surface, borderBottomColor: theme.separator },
        ]}>
        <View style={styles.flex}>
          <ThemedText variant="caption1" style={styles.bold}>
            {planEnded ? 'Plan ended · Chat stays open' : isMuted ? 'Notifications muted' : `${Math.max(1, members.length)} in group`}
          </ThemedText>
          <ThemedText variant="caption2" color="textSecondary">
            Make a new hangout anytime with this same group.
          </ThemedText>
        </View>
        <PillButton
          label="New plan"
          variant="dark"
          pill
          onPress={() =>
            router.push({
              pathname: '/hangouts/new',
              params: { groupId },
            })
          }
        />
      </View>

      {/* Group Members Drawer (all members can view; host can remove) */}
      {showMembers ? (
        <SurfaceCard style={styles.membersDrawer}>
          <ThemedText variant="footnote" style={styles.bold}>
            {isHost ? 'Manage group members' : `Group members (${members.length})`}
          </ThemedText>
          {members.map((m) => (
            <View
              key={m.userId}
              style={[styles.memberRow, { borderTopColor: theme.separator }]}>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({ pathname: '/users/[id]', params: { id: m.userId } })
                }
                style={styles.flex}>
                <ThemedText variant="subhead">
                  {m.name} {m.role === 'host' ? '(Host)' : ''}
                </ThemedText>
              </Pressable>
              {isHost && m.userId !== effectiveUserId ? (
                <PillButton
                  label="Remove"
                  variant="outline"
                  pill
                  onPress={() => handleRemoveMember(m.userId, m.name)}
                />
              ) : null}
            </View>
          ))}
        </SurfaceCard>
      ) : null}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
        style={styles.flex}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}>
          {messages.length === 0 ? (
            <StateView
              kind="empty"
              title="Say hello!"
              description="Coordinate arrival times, share updates, or create your next plan right here."
            />
          ) : (
            messages.map((msg) => {
              if (msg.type === 'system') {
                return (
                  <View key={msg.id} style={styles.systemWrap}>
                    <View
                      style={[
                        styles.systemPill,
                        { backgroundColor: theme.surface },
                      ]}>
                      <ThemedText
                        variant="caption2"
                        color="textSecondary"
                        style={styles.centered}>
                        {msg.body}
                      </ThemedText>
                    </View>
                  </View>
                );
              }

              if (msg.type === 'plan_card') {
                return (
                  <Pressable
                    key={msg.id}
                    accessibilityRole="button"
                    onPress={() =>
                      msg.planId &&
                      router.push({
                        pathname: '/plans/[id]',
                        params: { id: msg.planId },
                      })
                    }>
                    <SurfaceCard elevated style={styles.planCardMsg}>
                      <View style={styles.planCardHeader}>
                        <AppIcon name="calendar" size={16} tintColor={theme.accent} />
                        <ThemedText variant="caption2" color="tint" style={[styles.bold, styles.flex]}>
                          New plan in this group
                        </ThemedText>
                        <AppIcon name="chevron.right" size={15} tintColor={theme.textSecondary} />
                      </View>
                      <ThemedText variant="headline">{msg.body}</ThemedText>
                      <ThemedText variant="caption1" color="textSecondary">
                        Shared by {msg.senderName} · Tap to view &amp; join
                      </ThemedText>
                    </SurfaceCard>
                  </Pressable>
                );
              }

              const isMine = msg.senderId === effectiveUserId;
              const canDelete = isMine || isHost;

              return (
                <View
                  key={msg.id}
                  style={[styles.msgRow, isMine ? styles.msgRowMine : styles.msgRowOther]}>
                  {!isMine ? (
                    <ThemedText variant="caption2" color="textSecondary" style={styles.senderName}>
                      {msg.senderName}
                    </ThemedText>
                  ) : null}

                  <View
                    style={[
                      styles.bubble,
                      {
                        backgroundColor: isMine ? theme.text : theme.surface,
                        borderColor: isMine ? theme.text : theme.separator,
                      },
                    ]}>
                    {msg.type === 'image' && msg.mediaUrl ? (
                      <Image
                        source={{ uri: msg.mediaUrl }}
                        style={styles.msgImage}
                        contentFit="cover"
                      />
                    ) : (
                      <ThemedText
                        variant="subhead"
                        color={isMine ? 'textInverse' : 'text'}>
                        {msg.body}
                      </ThemedText>
                    )}
                  </View>

                  <View style={[styles.msgMeta, isMine && styles.msgMetaMine]}>
                    <ThemedText variant="caption2" color="textSecondary">
                      {formatShortTime(msg.createdAt)}
                    </ThemedText>
                    {!isMine ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Report message"
                        onPress={() =>
                          router.push({
                            pathname: '/report',
                            params: {
                              targetType: 'message',
                              targetId: msg.id,
                              targetLabel: `message from ${msg.senderName}`,
                            },
                          })
                        }>
                        <AppIcon name="flag" size={12} tintColor={theme.textSecondary} />
                      </Pressable>
                    ) : null}
                    {canDelete ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Delete message"
                        onPress={() => handleDeleteMsg(msg.id)}>
                        <AppIcon name="trash" size={12} tintColor={theme.textSecondary} />
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        <View
          style={[
            styles.composerBar,
            { backgroundColor: theme.background, borderTopColor: theme.separator },
          ]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send photo"
            onPress={handlePickImage}
            style={[styles.iconCircle, { backgroundColor: theme.surface }]}>
            <AppIcon name="photo" size={19} tintColor={theme.text} />
          </Pressable>
          <TextInput
            value={composer}
            onChangeText={setComposer}
            placeholder="Message group…"
            placeholderTextColor={theme.textSecondary}
            multiline
            maxLength={2000}
            style={[
              styles.input,
              {
                color: theme.text,
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send message"
            disabled={!composer.trim() || sending}
            onPress={handleSend}
            style={[
              styles.sendCircle,
              {
                backgroundColor: composer.trim() ? theme.accent : theme.surfaceMuted,
              },
            ]}>
            <AppIcon
              name="send"
              size={18}
              tintColor={composer.trim() ? '#FFFFFF' : theme.textSecondary}
            />
          </Pressable>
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
  emptyWrap: {
    padding: Spacing.six,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  headerIconBtn: {
    width: TouchTarget.min - 4,
    height: TouchTarget.min - 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  bold: {
    fontWeight: '600',
  },
  membersDrawer: {
    margin: Spacing.four,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  messagesContent: {
    padding: Spacing.five,
    gap: Spacing.three,
  },
  systemWrap: {
    alignItems: 'center',
    paddingVertical: Spacing.one,
  },
  systemPill: {
    paddingHorizontal: Spacing.three + 2,
    paddingVertical: Spacing.two,
    borderRadius: Radii.pill,
    maxWidth: '90%',
  },
  centered: {
    textAlign: 'center',
  },
  planCardMsg: {
    padding: Spacing.four,
    gap: 4,
  },
  planCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  msgRow: {
    gap: 3,
    maxWidth: '82%',
  },
  msgRowMine: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  msgRowOther: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  senderName: {
    marginLeft: Spacing.two,
  },
  bubble: {
    paddingHorizontal: Spacing.three + 2,
    paddingVertical: Spacing.two + 2,
    borderRadius: Radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  msgImage: {
    width: 200,
    height: 150,
    borderRadius: Radii.md,
  },
  msgMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: 4,
  },
  msgMetaMine: {
    justifyContent: 'flex-end',
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  iconCircle: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minHeight: TouchTarget.min,
    maxHeight: 110,
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.three + 2,
    paddingVertical: Spacing.two + 2,
    fontSize: 15,
  },
  sendCircle: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
