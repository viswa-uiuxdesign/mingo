import { Pressable, StyleSheet, View } from 'react-native';

import { Radii, Spacing } from '@/constants/theme';
import { toLocalDateIso } from '@/features/plans/plans-service';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from '../themed-text';
import { AppIcon } from './app-icon';
import { SurfaceCard } from './surface-card';

const WEEKDAY_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function buildMonthGrid(year: number, monthIndex: number): (string | null)[] {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(toLocalDateIso(new Date(year, monthIndex, d)));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export interface MonthCalendarProps {
  month: Date;
  onChangeMonth: (next: Date) => void;
  selectedStart: string;
  selectedEnd?: string;
  minDateIso?: string;
  onSelectDate: (dateIso: string) => void;
}

/**
 * Shared inline Airbnb-style month calendar supporting both single-date
 * selection (Hangouts) and start/end range highlighting (Trips).
 */
export function MonthCalendar({
  month,
  onChangeMonth,
  selectedStart,
  selectedEnd,
  minDateIso,
  onSelectDate,
}: MonthCalendarProps) {
  const theme = useTheme();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const resolvedMin = minDateIso ?? toLocalDateIso(today);

  const canGoPrev =
    month.getFullYear() > today.getFullYear() ||
    (month.getFullYear() === today.getFullYear() &&
      month.getMonth() > today.getMonth());

  const monthLabel = month.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
  const cells = buildMonthGrid(month.getFullYear(), month.getMonth());

  return (
    <SurfaceCard style={styles.card}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          disabled={!canGoPrev}
          onPress={() =>
            onChangeMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
          }
          style={[styles.navBtn, { opacity: canGoPrev ? 1 : 0.3 }]}>
          <AppIcon name="chevron.left" size={18} tintColor={theme.text} />
        </Pressable>

        <ThemedText variant="subhead" style={styles.bold}>
          {monthLabel}
        </ThemedText>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() =>
            onChangeMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
          }
          style={styles.navBtn}>
          <AppIcon name="chevron.right" size={18} tintColor={theme.text} />
        </Pressable>
      </View>

      <View style={styles.grid}>
        {WEEKDAY_HEADERS.map((w, idx) => (
          <ThemedText
            key={`${w}-${idx}`}
            variant="caption2"
            color="textSecondary"
            style={styles.weekday}>
            {w}
          </ThemedText>
        ))}

        {cells.map((cell, idx) => {
          if (!cell) return <View key={`blank-${idx}`} style={styles.dayCell} />;
          const disabled = cell < resolvedMin;
          const isStart = cell === selectedStart;
          const isEnd = Boolean(selectedEnd && cell === selectedEnd);
          const inRange = Boolean(
            selectedEnd && cell > selectedStart && cell < selectedEnd
          );
          const dayNum = Number(cell.split('-')[2]);

          return (
            <Pressable
              key={cell}
              accessibilityRole="button"
              accessibilityState={{ selected: isStart || isEnd, disabled }}
              disabled={disabled}
              onPress={() => onSelectDate(cell)}
              style={[
                styles.dayCell,
                inRange && { backgroundColor: theme.surfaceMuted },
                (isStart || isEnd) && { backgroundColor: theme.text },
                disabled && { opacity: 0.3 },
              ]}>
              <ThemedText
                variant="caption1"
                color={isStart || isEnd ? 'textInverse' : 'text'}
                style={isStart || isEnd ? styles.bold : undefined}>
                {dayNum}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  weekday: {
    width: '14.2857%',
    textAlign: 'center',
    paddingVertical: 6,
  },
  dayCell: {
    width: '14.2857%',
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bold: {
    fontWeight: '600',
  },
});
