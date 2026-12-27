import '@/global.css';

import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * MinGo design tokens — Airbnb-inspired editorial minimal UI paired with
 * Apple Liquid Glass for floating navigation & controls (Materials HIG).
 *
 * Brand accent (#E00B41) achieves 4.89:1 contrast with white text (WCAG AA),
 * unlike raw #FF385C (3.52:1). Dark mode uses #E00B41 fills and #FF4F72 links.
 */
export const Colors = {
  light: {
    background: '#FFFFFF',
    surface: '#F7F7F7',
    surfaceElevated: '#FFFFFF',
    surfaceMuted: '#EBEBEB',
    text: '#222222',
    textSecondary: '#6A6A6A',
    textInverse: '#FFFFFF',
    border: '#DDDDDD',
    borderStrong: '#B0B0B0',
    separator: '#EBEBEB',
    /** Signature coral-rose brand accent (WCAG AA 4.89:1 with white text) */
    accent: '#E00B41',
    accentText: '#FFFFFF',
    /** Dark charcoal pill for floating controls (e.g. Airbnb "Map" -> "Create") */
    floatingPill: '#222222',
    floatingPillText: '#FFFFFF',
    tint: '#E00B41',
    badgeBackground: '#F7F7F7',
    badgeText: '#222222',
    danger: '#C13515',
    dangerSurface: '#FFF1EE',
    success: '#007A04',
    successSurface: '#EBF7EC',
    warning: '#9A5700',
    warningSurface: '#FFF4E5',
    overlay: 'rgba(34, 34, 34, 0.36)',
    glassTintLight: 'rgba(255, 255, 255, 0.78)',
    glassBorder: 'rgba(34, 34, 34, 0.08)',
    // Compatibility aliases
    backgroundElement: '#F7F7F7',
    backgroundSelected: '#EBEBEB',
  },
  dark: {
    background: '#000000',
    surface: '#1A1A1A',
    surfaceElevated: '#222222',
    surfaceMuted: '#2C2C2C',
    text: '#F7F7F7',
    textSecondary: '#A8A8A8',
    textInverse: '#141413',
    border: '#383838',
    borderStrong: '#525252',
    separator: '#2A2A2A',
    accent: '#E00B41',
    accentText: '#FFFFFF',
    floatingPill: '#F7F7F7',
    floatingPillText: '#141413',
    tint: '#FF4F72',
    badgeBackground: '#2C2C2C',
    badgeText: '#F7F7F7',
    danger: '#FF6B57',
    dangerSurface: '#3A1916',
    success: '#4AD657',
    successSurface: '#132D16',
    warning: '#FFBA52',
    warningSurface: '#33240C',
    overlay: 'rgba(0, 0, 0, 0.62)',
    glassTintLight: 'rgba(28, 28, 30, 0.72)',
    glassBorder: 'rgba(255, 255, 255, 0.14)',
    // Compatibility aliases
    backgroundElement: '#1A1A1A',
    backgroundSelected: '#2C2C2C',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export type Palette = (typeof Colors)['light'] | (typeof Colors)['dark'];

export const Fonts = Platform.select({
  ios: {
    sans: 'System',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  android: {
    sans: 'sans-serif',
    serif: 'serif',
    rounded: 'sans-serif',
    mono: 'monospace',
  },
  default: {
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    serif: 'Georgia, serif',
    rounded: 'system-ui, -apple-system, sans-serif',
    mono: 'ui-monospace, monospace',
  },
});

export const TypeScale = {
  largeTitle: { fontSize: 32, lineHeight: 38, fontWeight: '600', letterSpacing: -0.6 },
  title1: { fontSize: 26, lineHeight: 32, fontWeight: '600', letterSpacing: -0.4 },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '600', letterSpacing: -0.3 },
  title3: { fontSize: 19, lineHeight: 24, fontWeight: '600', letterSpacing: -0.2 },
  headline: { fontSize: 16, lineHeight: 21, fontWeight: '600', letterSpacing: -0.1 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400', letterSpacing: 0 },
  callout: { fontSize: 15, lineHeight: 20, fontWeight: '400', letterSpacing: 0 },
  subhead: { fontSize: 14, lineHeight: 20, fontWeight: '400', letterSpacing: 0 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: 0 },
  caption1: { fontSize: 12, lineHeight: 16, fontWeight: '400', letterSpacing: 0 },
  caption2: { fontSize: 11, lineHeight: 13, fontWeight: '500', letterSpacing: 0.1 },
} as const satisfies Record<string, TextStyle>;

export type TypeStyleName = keyof typeof TypeScale;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 20,
  six: 24,
  eight: 32,
  ten: 40,
  twelve: 48,
  sixteen: 64,
} as const;

export const Radii = {
  /** Airbnb rounded buttons & form inputs */
  sm: 8,
  md: 12,
  /** Airbnb photo & promo cards */
  lg: 16,
  xl: 24,
  /** Floating search pill, map/create pill, icon circles */
  pill: 999,
} as const;

export const TouchTarget = {
  min: 44,
  controlSpacing: 12,
} as const;

export const Shadows = {
  card: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 14,
    },
    android: {
      elevation: 3,
    },
    default: {
      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)',
    } as ViewStyle,
  })!,
  floating: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.14,
      shadowRadius: 18,
    },
    android: {
      elevation: 6,
    },
    default: {
      boxShadow: '0 6px 22px rgba(0, 0, 0, 0.14)',
    } as ViewStyle,
  })!,
};

export const BottomTabInset = Platform.select({ ios: 88, android: 78, default: 72 }) ?? 72;
export const MaxContentWidth = 800;
