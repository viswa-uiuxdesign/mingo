import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import {
  AppIcon,
  PillButton,
  SurfaceCard,
  type AppIconName,
} from '@/components/ui';
import { Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const SAFETY_TIPS: { icon: AppIconName; title: string; body: string }[] = [
  {
    icon: 'location',
    title: 'Meet in public places first',
    body: 'Choose well-lit cafes, parks, or community venues for your first hangout or group trip departure point.',
  },
  {
    icon: 'lock',
    title: 'Your location stays private',
    body: 'MinGo never tracks your location in the background. Only the city or venue you choose is shared on plans.',
  },
  {
    icon: 'flag',
    title: 'Report concerns anytime',
    body: 'Tap the flag icon on any profile, plan, post, or message. Reports go straight to the moderator review queue.',
  },
  {
    icon: 'ban',
    title: 'Block with one tap',
    body: 'Blocking immediately removes mutual follows and hides profiles, posts, and public plans between both accounts.',
  },
];

/**
 * Help, safety guidelines, and legal placeholder screen.
 * Public Terms of Service & Privacy Policy URLs will be linked before App Store / Play submission.
 */
export default function HelpAndSafetyScreen() {
  const theme = useTheme();
  const [feedbackSent, setFeedbackSent] = useState(false);

  const openLegalNotice = (doc: 'Terms of Service' | 'Privacy Policy') => {
    Alert.alert(
      doc,
      `Your public ${doc} URL will be connected here before App Store and Google Play submission.`
    );
  };

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <ThemedText variant="title3">Safety guidelines</ThemedText>
          <ThemedText variant="subhead" color="textSecondary">
            Simple habits to help every hangout and group trip feel welcoming and safe.
          </ThemedText>
          <View style={styles.tips}>
            {SAFETY_TIPS.map((tip) => (
              <SurfaceCard key={tip.title} style={styles.tipCard}>
                <AppIcon name={tip.icon} size={20} tintColor={theme.text} />
                <View style={styles.tipCopy}>
                  <ThemedText variant="headline">{tip.title}</ThemedText>
                  <ThemedText variant="footnote" color="textSecondary">
                    {tip.body}
                  </ThemedText>
                </View>
              </SurfaceCard>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText variant="title3">Support & legal</ThemedText>
          <View style={[styles.list, { borderTopColor: theme.separator }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Contact support"
              onPress={() =>
                Alert.alert(
                  'Contact support',
                  'Support email: support@mingo.app (configure your production domain before launch).'
                )
              }
              style={[styles.row, { borderBottomColor: theme.separator }]}>
              <AppIcon name="info" size={20} tintColor={theme.text} />
              <View style={styles.tipCopy}>
                <ThemedText variant="body">Contact support</ThemedText>
                <ThemedText variant="caption1" color="textSecondary">
                  support@mingo.app
                </ThemedText>
              </View>
              <AppIcon name="chevron.right" size={16} tintColor={theme.text} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Terms of Service"
              onPress={() => openLegalNotice('Terms of Service')}
              style={[styles.row, { borderBottomColor: theme.separator }]}>
              <AppIcon name="doc.text" size={20} tintColor={theme.text} />
              <View style={styles.tipCopy}>
                <ThemedText variant="body">Terms of Service</ThemedText>
                <ThemedText variant="caption1" color="textSecondary">
                  URL needed before store launch
                </ThemedText>
              </View>
              <AppIcon name="chevron.right" size={16} tintColor={theme.text} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Privacy Policy"
              onPress={() => openLegalNotice('Privacy Policy')}
              style={[styles.row, { borderBottomColor: theme.separator }]}>
              <AppIcon name="lock" size={20} tintColor={theme.text} />
              <View style={styles.tipCopy}>
                <ThemedText variant="body">Privacy Policy</ThemedText>
                <ThemedText variant="caption1" color="textSecondary">
                  URL needed before store launch
                </ThemedText>
              </View>
              <AppIcon name="chevron.right" size={16} tintColor={theme.text} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="How to report a safety issue"
              onPress={() =>
                Alert.alert(
                  'How to report a safety issue',
                  'Open the profile, plan, post, or message involved and tap the flag icon to submit a report straight to our moderation queue.'
                )
              }
              style={[styles.row, { borderBottomColor: theme.separator }]}>
              <AppIcon name="flag" size={20} tintColor={theme.text} />
              <View style={styles.tipCopy}>
                <ThemedText variant="body">Report a safety issue</ThemedText>
                <ThemedText variant="caption1" color="textSecondary">
                  Tap the flag icon on any profile, plan, or post
                </ThemedText>
              </View>
              <AppIcon name="chevron.right" size={16} tintColor={theme.text} />
            </Pressable>
          </View>
        </View>

        <SurfaceCard elevated style={styles.feedbackCard}>
          <ThemedText variant="headline">
            {feedbackSent ? 'Thanks for the feedback' : 'Found something confusing?'}
          </ThemedText>
          <ThemedText variant="footnote" color="textSecondary">
            {feedbackSent
              ? 'Your preview feedback note was recorded locally.'
              : 'Send a quick note to test the help flow in preview mode.'}
          </ThemedText>
          <PillButton
            label={feedbackSent ? 'Note sent' : 'Send preview feedback'}
            variant={feedbackSent ? 'secondary' : 'outline'}
            disabled={feedbackSent}
            onPress={() => setFeedbackSent(true)}
          />
        </SurfaceCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    padding: Spacing.six,
    gap: Spacing.six,
  },
  section: {
    gap: Spacing.three,
  },
  tips: {
    gap: Spacing.three,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  tipCopy: {
    flex: 1,
    gap: 2,
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {
    minHeight: TouchTarget.min + 14,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  feedbackCard: {
    padding: Spacing.five,
    gap: Spacing.three,
  },
});
