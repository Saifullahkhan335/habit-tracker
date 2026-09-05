import { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import Screen from '../components/Screen';
import Ionicons from '@react-native-vector-icons/ionicons';
import Pressable from '../components/Pressable';
import type { RootScreenProps } from '../navigation/types';
import { useApp } from '../state/AppContext';
import { useAuth } from '../features/auth/AuthContext';
import { countOnDate, currentStreak, todayKey } from '../features/habits/habitLogic';
import HabitRow from '../components/HabitRow';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

type Props = RootScreenProps<'HabitsHome'>;

// Uses the device clock rather than the app's overridable dev clock: this is
// about where the sun is for the person holding the phone, not which day the
// habit data is being attributed to.
function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HabitsScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { state, logHabit } = useApp();
  const { session } = useAuth();
  const { habits, logs, challenges } = state;
  const today = todayKey();

  // Only the first word: "Good morning, Saifullah Khan" crowds the header,
  // and a greeting is first-name territory anyway.
  const fullName = (session?.user.user_metadata?.full_name as string | undefined) ?? '';
  const firstName = fullName.trim().split(/\s+/)[0] ?? '';
  const greeting = firstName
    ? `${greetingFor(new Date())}, ${firstName}`
    : greetingFor(new Date());

  const activeHabits = habits.filter((h) => !h.archived);
  const completedCount = activeHabits.filter((h) => countOnDate(h.id, logs, today) >= h.targetCount)
    .length;

  const activeChallenges = challenges.filter((c) => c.status === 'active');

  return (
    <Screen style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.flex}>
            <Text style={styles.greeting} numberOfLines={1}>
              {greeting}
            </Text>
            <Text style={styles.title}>Today</Text>
            <Text style={styles.subtitle}>
              {completedCount} / {activeHabits.length} done
            </Text>
          </View>
          <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Challenges')}>
            <Ionicons name="trophy-outline" size={20} color={colors.text} />
          </Pressable>
        </View>

        {activeChallenges.map((challenge) => {
          const challengeHabits = challenge.habitIds
            .map((id) => habits.find((h) => h.id === id))
            .filter((h): h is (typeof habits)[number] => !!h);
          if (challengeHabits.length === 0) return null;
          const label =
            challengeHabits.length === 1
              ? `${challengeHabits[0].emoji} ${challengeHabits[0].name}`
              : `${challengeHabits.map((h) => h.emoji).join(' ')} ${challengeHabits.length} habits`;
          return (
            <Pressable
              key={challenge.id}
              style={styles.challengeBanner}
              onPress={() => navigation.navigate('Challenges')}>
              <Text style={styles.challengeText} numberOfLines={1}>
                {label} · Day {challenge.completedDates.length + 1} of {challenge.lengthDays}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        style={styles.flex}
        contentContainerStyle={styles.listContent}
        data={activeHabits}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No habits yet.</Text>
            <Text style={styles.emptyHint}>Tap "+ Add habit" to create your first one.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <HabitRow
            habit={item}
            todayCount={countOnDate(item.id, logs, today)}
            streak={currentStreak(item, logs)}
            onPress={() => navigation.navigate('HabitDetail', { habitId: item.id })}
            onLogDelta={(delta) => logHabit(item.id, delta)}
          />
        )}
      />

      <Pressable
        style={styles.addButton}
        onPress={() => navigation.navigate('CreateEditHabit', undefined)}>
        <Text style={styles.addButtonText}>+ Add habit</Text>
      </Pressable>
    </Screen>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greeting: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginBottom: 2 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 14, color: colors.textMuted, marginTop: 4 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  challengeBanner: {
    marginTop: 14,
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  challengeText: { color: colors.accentText, fontWeight: '600', fontSize: 14 },
  listContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 },
  empty: { marginTop: 60, alignItems: 'center' },
  emptyText: { fontSize: 16, fontWeight: '600', color: colors.textMuted },
  emptyHint: { fontSize: 13, color: colors.textFaint, marginTop: 4 },
  addButton: {
    margin: 20,
    marginTop: 4,
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  addButtonText: { color: colors.accentText, fontWeight: '700', fontSize: 15 },
  });
}
