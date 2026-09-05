import { useEffect, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Pressable from '../components/Pressable';
import type { RootScreenProps } from '../navigation/types';
import { useApp } from '../state/AppContext';
import {
  activityWeeks,
  addDays,
  currentStreak,
  last30DaysGrid,
  longestStreak,
} from '../features/habits/habitLogic';
import ConsistencyGrid from '../components/ConsistencyGrid';
import StatsRow from '../components/StatsRow';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

const ACTIVITY_WEEKS = 18;

type Props = RootScreenProps<'HabitDetail'>;

export default function HabitDetailScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { state } = useApp();
  const habit = state.habits.find((h) => h.id === route.params.habitId);

  useEffect(() => {
    if (!habit) navigation.goBack();
  }, [habit, navigation]);

  if (!habit) return null;

  const logs = state.logs.filter((l) => l.habitId === habit.id);
  const last30 = last30DaysGrid(habit, state.logs);
  const avgPercent = Math.round((last30.filter((c) => c.done).length / 30) * 100);
  const weeks = activityWeeks(habit, state.logs, ACTIVITY_WEEKS);
  const history = [...logs].filter((l) => l.count > 0).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 14);

  const habitChallenges = state.challenges.filter(
    (c) => c.status === 'active' && c.habitIds.includes(habit.id)
  );
  const challengeDates =
    habitChallenges.length > 0
      ? new Set(
          habitChallenges.flatMap((c) =>
            Array.from({ length: c.lengthDays }, (_, i) => addDays(c.startDate, i))
          )
        )
      : undefined;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View style={styles.flex}>
            <Text style={styles.title}>
              {habit.emoji} {habit.name}
            </Text>
            <Text style={styles.subtitle}>
              {habit.type === 'binary' ? 'Once a day' : `${habit.targetCount}x / day`}
            </Text>
          </View>
          <Pressable
            style={styles.editBtn}
            onPress={() => navigation.navigate('CreateEditHabit', { habitId: habit.id })}>
            <Text style={styles.editBtnText}>Edit</Text>
          </Pressable>
        </View>

        {habitChallenges.map((c) => (
          <Pressable
            key={c.id}
            style={styles.challengeBanner}
            onPress={() => navigation.navigate('Challenges')}>
            <Text style={styles.challengeText}>
              🚀 Challenge in progress — Day {c.completedDates.length + 1} of {c.lengthDays}
              {c.habitIds.length > 1
                ? ` (with ${c.habitIds.length - 1} other habit${c.habitIds.length - 1 === 1 ? '' : 's'})`
                : ''}
            </Text>
          </Pressable>
        ))}

        <View style={styles.statsRowWrap}>
          <StatsRow
            streak={currentStreak(habit, state.logs)}
            best={longestStreak(habit, state.logs)}
            avgPercent={avgPercent}
          />
        </View>

        <Text style={styles.sectionLabel}>Activity</Text>
        <View style={styles.activityCard}>
          <ConsistencyGrid weeks={weeks} highlightDates={challengeDates} />
        </View>
        {habitChallenges.length > 0 && (
          <Text style={styles.gridCaption}>
            Outlined squares are {habitChallenges.length > 1 ? 'these challenges' : 'this challenge'}
          </Text>
        )}

        <Text style={styles.sectionLabel}>History</Text>
        {history.length === 0 ? (
          <Text style={styles.emptyText}>No logs yet.</Text>
        ) : (
          history.map((log) => (
            <View key={log.id} style={styles.historyRow}>
              <Text style={styles.historyDate}>{log.date}</Text>
              <Text style={styles.historyCount}>
                {log.count} / {habit.targetCount}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 14, color: colors.textMuted, marginTop: 4 },
  editBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.surface,
  },
  editBtnText: { fontSize: 13, fontWeight: '600', color: colors.text },
  challengeBanner: {
    marginTop: 14,
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  challengeText: { color: colors.accentText, fontWeight: '600', fontSize: 14 },
  statsRowWrap: { marginTop: 20 },
  activityCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  sectionLabel: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginTop: 28, marginBottom: 10 },
  gridCaption: { fontSize: 12, color: colors.textFaint, marginTop: 8 },
  emptyText: { fontSize: 14, color: colors.textFaint },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  historyDate: { fontSize: 14, color: colors.text },
  historyCount: { fontSize: 14, color: colors.textMuted },
  });
}
