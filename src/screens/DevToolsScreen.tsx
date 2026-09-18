import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Screen from '../components/Screen';
import Pressable from '../components/Pressable';
import type { RootScreenProps } from '../navigation/types';
import { useApp } from '../state/AppContext';
import { useReward } from '../features/reward/RewardContext';
import { advanceDays, getNow, isOverridden, setOverrideDate } from '../dev/clock';
import { dateKey } from '../features/habits/habitLogic';
import ConfirmModal from '../components/ConfirmModal';
import {
  countScheduledReminders,
  sendTestNotification,
  SNOOZE_MINUTES,
} from '../features/notifications/notifications';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

type Props = RootScreenProps<'DevTools'>;

export default function DevToolsScreen({}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { state, refresh, resetAll } = useApp();
  const { celebrate } = useReward();
  const [, forceRender] = useState(0);

  const bumpDay = (delta: number) => {
    advanceDays(delta);
    forceRender((n) => n + 1);
    refresh();
  };

  const resetClock = () => {
    setOverrideDate(null);
    forceRender((n) => n + 1);
    refresh();
  };

  // Reminders live in the OS, not in app state, so the only honest way to
  // check them is to ask the system what it's actually holding.
  const [scheduledCount, setScheduledCount] = useState<number | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const refreshScheduled = () => {
    countScheduledReminders().then(setScheduledCount);
  };
  useEffect(refreshScheduled, []);

  const runTestNotification = async () => {
    setTestResult('Scheduling…');
    // Sent as the first habit's own reminder when there is one, so the test
    // covers the action buttons too and not just delivery.
    setTestResult(await sendTestNotification(state.habits[0]));
    refreshScheduled();
  };

  const [confirmingReset, setConfirmingReset] = useState(false);
  const confirmReset = () => {
    setConfirmingReset(false);
    // The dev variant: wipes the Supabase rows outright and restarts
    // onboarding, which is a harsher reset than the one in Settings.
    resetAll({ fullWipe: true });
  };

  const activeChallenges = state.challenges.filter((c) => c.status === 'active');

  return (
    <Screen style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Developer tools</Text>
        <Text style={styles.subtitle}>
          For testing multi-day flows (like challenge completion) without waiting real days.
        </Text>

        <Text style={styles.sectionLabel}>Simulated clock</Text>
        <View style={styles.card}>
          <Text style={styles.clockValue}>{dateKey(getNow())}</Text>
          <Text style={styles.clockHint}>{isOverridden() ? 'Overridden' : 'Real device time'}</Text>
          <View style={styles.clockRow}>
            <Pressable style={styles.clockBtn} onPress={() => bumpDay(-1)}>
              <Text style={styles.clockBtnText}>− 1 day</Text>
            </Pressable>
            <Pressable style={styles.clockBtn} onPress={() => bumpDay(1)}>
              <Text style={styles.clockBtnText}>+ 1 day</Text>
            </Pressable>
          </View>
          <Pressable style={styles.linkBtn} onPress={resetClock}>
            <Text style={styles.linkBtnText}>Reset to real time</Text>
          </Pressable>
          <Text style={styles.tip}>
            Advance the day, then go log a habit from the Habits tab as usual — that's what
            actually advances challenge progress, so this exercises the real code path.
          </Text>
        </View>

        {activeChallenges.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>Active challenges</Text>
            {activeChallenges.map((c) => {
              const names = c.habitIds
                .map((id) => state.habits.find((h) => h.id === id))
                .filter((h): h is (typeof state.habits)[number] => !!h)
                .map((h) => `${h.emoji} ${h.name}`)
                .join(', ');
              return (
                <View key={c.id} style={styles.challengeRow}>
                  <Text style={styles.challengeText}>
                    {names || 'Habit'} — day {c.completedDates.length + 1} of {c.lengthDays}
                  </Text>
                </View>
              );
            })}
          </>
        )}

        <Text style={styles.sectionLabel}>Notifications</Text>
        <View style={styles.card}>
          <Text style={styles.clockValue}>
            {scheduledCount === null ? '—' : scheduledCount}
          </Text>
          <Text style={styles.clockHint}>
            habit reminders currently registered with the system
          </Text>
          <View style={styles.clockRow}>
            <Pressable style={styles.clockBtn} onPress={runTestNotification}>
              <Text style={styles.clockBtnText}>Send test</Text>
            </Pressable>
            <Pressable style={styles.clockBtn} onPress={refreshScheduled}>
              <Text style={styles.clockBtnText}>Refresh</Text>
            </Pressable>
          </View>
          {testResult && <Text style={styles.tip}>{testResult}</Text>}
          <Text style={styles.tip}>
            A habit with reminders set but zero registered here never got past scheduling —
            usually because notification permission was denied.
          </Text>
          <Text style={styles.tip}>
            {state.habits.length > 0
              ? `Test sends "${state.habits[0].name}" with its Log it / Snooze ${SNOOZE_MINUTES}m buttons — pull the notification down to reach them.`
              : 'Create a habit first and the test will carry its action buttons too.'}
          </Text>
        </View>

        <Text style={styles.sectionLabel}>Preview reward moments</Text>
        <View style={styles.rewardRow}>
          <Pressable style={styles.rewardBtn} onPress={() => celebrate('habit')}>
            <Text style={styles.rewardBtnText}>🎉 Habit reward</Text>
          </Pressable>
          <Pressable style={styles.rewardBtn} onPress={() => celebrate('challenge')}>
            <Text style={styles.rewardBtnText}>🏆 Challenge reward</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionLabel}>Danger zone</Text>
        <Pressable style={styles.resetBtn} onPress={() => setConfirmingReset(true)}>
          <Text style={styles.resetBtnText}>Reset all app data</Text>
        </Pressable>
      </ScrollView>

      <ConfirmModal
        visible={confirmingReset}
        title="Reset all data?"
        message="This clears every habit, log, and challenge and restarts onboarding."
        confirmLabel="Reset"
        destructive
        onConfirm={confirmReset}
        onCancel={() => setConfirmingReset(false)}
      />
    </Screen>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 13, color: colors.textMuted, marginTop: 6, lineHeight: 18 },
  sectionLabel: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginTop: 24, marginBottom: 10 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    alignItems: 'center',
  },
  clockValue: { fontSize: 22, fontWeight: '700', color: colors.text },
  clockHint: { fontSize: 12, color: colors.textFaint, marginTop: 2 },
  clockRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  clockBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.accent,
  },
  clockBtnText: { color: colors.accentText, fontWeight: '700', fontSize: 14 },
  linkBtn: { marginTop: 12 },
  linkBtnText: { color: colors.text, fontWeight: '600', fontSize: 13, textDecorationLine: 'underline' },
  tip: { fontSize: 12, color: colors.textFaint, marginTop: 14, textAlign: 'center', lineHeight: 17 },
  challengeRow: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 8,
  },
  challengeText: { fontSize: 14, color: colors.text },
  rewardRow: { flexDirection: 'row', gap: 10 },
  rewardBtn: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  rewardBtnText: { fontSize: 14, fontWeight: '600', color: colors.text },
  resetBtn: {
    backgroundColor: colors.danger,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  resetBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  });
}
