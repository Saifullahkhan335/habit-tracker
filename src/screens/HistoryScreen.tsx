import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import Screen from '../components/Screen';
import NavChevron from '../components/NavChevron';
import Pressable from '../components/Pressable';
import type { RootScreenProps } from '../navigation/types';
import { useApp } from '../state/AppContext';
import {
  currentStreak,
  overall30dAvgPercent,
  overallActivityWeeks,
  overallCurrentStreak,
  overallLongestStreak,
  perHabitDailyRatios,
} from '../features/habits/habitLogic';
import ConsistencyGrid from '../components/ConsistencyGrid';
import StatsRow from '../components/StatsRow';
import HabitBarChart from '../components/HabitBarChart';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

const OVERALL_WEEKS = 18;
const RANGE_OPTIONS = [7, 30] as const;

type Props = RootScreenProps<'HistoryHome'>;

export default function HistoryScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { state } = useApp();
  const habits = state.habits.filter((h) => !h.archived);
  const weeks = overallActivityWeeks(state.habits, state.logs, OVERALL_WEEKS);

  const [rangeDays, setRangeDays] = useState<(typeof RANGE_OPTIONS)[number]>(7);
  const barData = perHabitDailyRatios(state.habits, state.logs, rangeDays);
  const allRatios = barData.flatMap((p) => p.habitRatios.map((r) => r.ratio));
  const rangeAvg =
    allRatios.length === 0
      ? 0
      : Math.round((allRatios.reduce((sum, r) => sum + r, 0) / allRatios.length) * 100);

  return (
    <Screen style={styles.safeArea}>
      <FlatList
        data={habits}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Text style={styles.title}>History</Text>
              <Text style={styles.subtitle}>How consistent you've been across every habit.</Text>
            </View>

            <View style={styles.statsWrap}>
              <StatsRow
                streak={overallCurrentStreak(state.habits, state.logs)}
                best={overallLongestStreak(state.habits, state.logs)}
                avgPercent={overall30dAvgPercent(state.habits, state.logs)}
              />
            </View>

            <Text style={styles.sectionLabel}>Activity</Text>
            <View style={styles.card}>
              <ConsistencyGrid weeks={weeks} />
            </View>

            <View style={styles.graphHeaderRow}>
              <Text style={styles.sectionLabelInline}>Habit Graph</Text>
              <View style={styles.rangeToggle}>
                {RANGE_OPTIONS.map((n) => (
                  <Pressable
                    key={n}
                    feedback="selection"
                    onPress={() => setRangeDays(n)}
                    style={[styles.rangeChip, rangeDays === n && styles.rangeChipSelected]}>
                    <Text
                      style={[
                        styles.rangeChipText,
                        rangeDays === n && styles.rangeChipTextSelected,
                      ]}>
                      {n === 7 ? '7 Days' : 'Last 30 Days'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={styles.card}>
              <HabitBarChart data={barData} habits={habits} />
              <Text style={styles.graphCaption}>
                {rangeAvg}% average completion over the last {rangeDays} days
              </Text>
            </View>

            {habits.length > 0 && <Text style={styles.sectionLabel}>Habits</Text>}
          </>
        }
        ListEmptyComponent={
          habits.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No habits yet.</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => navigation.navigate('HabitDetail', { habitId: item.id })}>
            <Text style={styles.emoji}>{item.emoji}</Text>
            <View style={styles.flex}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.meta}>🔥 {currentStreak(item, state.logs)} day streak</Text>
            </View>
            <NavChevron />
          </Pressable>
        )}
      />
    </Screen>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { paddingTop: 12, paddingBottom: 8 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 14, color: colors.textMuted, marginTop: 4 },
  statsWrap: { marginTop: 16 },
  sectionLabel: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginTop: 24, marginBottom: 10 },
  sectionLabelInline: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  graphHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 24,
    marginBottom: 10,
  },
  rangeToggle: {
    flexDirection: 'row',
    backgroundColor: colors.chipBg,
    borderRadius: 8,
    padding: 3,
    gap: 3,
  },
  rangeChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  rangeChipSelected: { backgroundColor: colors.accent },
  rangeChipText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  rangeChipTextSelected: { color: colors.accentText },
  graphCaption: { fontSize: 12, color: colors.textFaint, marginTop: 12, textAlign: 'center' },
  listContent: { paddingHorizontal: 20, paddingBottom: 20 },
  empty: { marginTop: 20, alignItems: 'center' },
  emptyText: { fontSize: 16, fontWeight: '600', color: colors.textMuted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  emoji: { fontSize: 24, marginRight: 12 },
  name: { fontSize: 16, fontWeight: '600', color: colors.text },
  meta: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  });
}
