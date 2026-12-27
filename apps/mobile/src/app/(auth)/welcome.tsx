import { APP_NAME, APP_TAGLINE } from '@mingo/shared';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, PillButton, type AppIconName } from '@/components/ui';
import { Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface ValueProp {
  icon: AppIconName;
  title: string;
  body: string;
}

const VALUE_PROPS: ValueProp[] = [
  {
    icon: 'cup.and.saucer',
    title: 'Spontaneous hangouts',
    body: 'Find meet-ups for a few hours at public meeting points in any city.',
  },
  {
    icon: 'suitcase',
    title: 'Shared trips & itineraries',
    body: 'Plan multi-day getaways with clear schedules and host-approved groups.',
  },
  {
    icon: 'bubble.left.and.bubble.right',
    title: 'Chats that stay open',
    body: 'Keep your group chat alive after a plan ends to organize the next one.',
  },
];

export default function WelcomeScreen() {
  const theme = useTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}>
        <View style={styles.heroIllustrationWrap}>
          <Image
            source={require('@/assets/images/illus_hangout_trip.jpg')}
            style={styles.heroIllustration}
            contentFit="contain"
          />
        </View>

        <View style={styles.hero}>
          <ThemedText variant="largeTitle" accessibilityRole="header">
            {APP_NAME}
          </ThemedText>
          <ThemedText variant="title3" color="tint" style={styles.tagline}>
            {APP_TAGLINE}
          </ThemedText>
          <ThemedText variant="subhead" color="textSecondary">
            Discover things to do, meet people who share your interests, and turn ideas
            into confirmed plans.
          </ThemedText>
        </View>

        <View style={[styles.benefitList, { borderTopColor: theme.separator }]}>
          {VALUE_PROPS.map((item) => (
            <View
              key={item.title}
              style={[styles.benefitRow, { borderBottomColor: theme.separator }]}>
              <View style={styles.benefitIcon}>
                <AppIcon name={item.icon} size={20} tintColor={theme.text} />
              </View>
              <View style={styles.benefitCopy}>
                <ThemedText variant="headline">{item.title}</ThemedText>
                <ThemedText variant="footnote" color="textSecondary">
                  {item.body}
                </ThemedText>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: theme.separator }]}>
        <PillButton
          label="Get started"
          fullWidth
          onPress={() => router.push('/(auth)/sign-in')}
        />
        <PillButton
          label="I already have an account"
          variant="outline"
          fullWidth
          onPress={() => router.push('/(auth)/sign-in')}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: Spacing.six,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.six,
    gap: Spacing.four,
  },
  heroIllustrationWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radii.xl,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#EBEBEB',
  },
  heroIllustration: {
    width: 210,
    height: 184,
  },
  hero: {
    gap: Spacing.one + 2,
    alignItems: 'flex-start',
  },
  tagline: {
    fontWeight: '500',
  },
  benefitList: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.four,
    paddingVertical: Spacing.three + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  benefitIcon: {
    width: 26,
    paddingTop: 2,
    alignItems: 'center',
  },
  benefitCopy: {
    flex: 1,
    gap: 2,
  },
  footer: {
    paddingHorizontal: Spacing.six,
    paddingVertical: Spacing.four,
    gap: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
