import { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Pressable from '../components/Pressable';
import type { RootScreenProps } from '../navigation/types';
import type { Challenge, Habit } from '../types';
import { useApp } from '../state/AppContext';
import ConfirmModal from '../components/ConfirmModal';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

const LENGTH_PRESETS = [3, 7, 14, 21, 30];

type Props = RootScreenProps<'Challenges'>;

export default function ChallengeScreen({}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { state, startChallenge, claimChallengeReward, cancelChallenge } = useApp();
  const { habits, challenges } = state;

  const habitsById = (ids: string[]): Habit[] =>
    ids.map((id) => habits.find((h) => h.id === id)).filter((h): h is Habit => !!h);

  const challengeTitle = (ids: string[]) => {
    const list = habitsById(ids);
    if (list.length === 0) return 'Challenge';
    return list.map((h) => `${h.emoji} ${h.name}`).join('  ·  ');
  };

  const active = challenges.filter((c) => c.status === 'active' || (c.status === 'completed' && !c.rewardClaimed));
  const past = challenges.filter((c) => c.status !== 'active' && !(c.status === 'completed' && !c.rewardClaimed));
  // Every habit is selectable for a new challenge — a habit can belong to
  // more than one active challenge at once, each tracked independently.
  const habitsInActiveChallenge = new Set(
    challenges.filter((c) => c.status === 'active').flatMap((c) => c.habitIds)
  );
  const pickableHabits = habits.filter((h) => !h.archived);

  const [selectedHabitIds, setSelectedHabitIds] = useState<Set<string>>(new Set());
  const [lengthDays, setLengthDays] = useState(3);

  const toggleHabit = (habitId: string) => {
    setSelectedHabitIds((prev) => {
      const next = new Set(prev);
      if (next.has(habitId)) next.delete(habitId);
      else next.add(habitId);
      return next;
    });
  };

  const renderProgress = (challenge: Challenge) => (
    <View style={styles.progressRow}>
      {Array.from({ length: challenge.lengthDays }).map((_, i) => (
        <View
          key={i}
          style={[styles.progressDot, i < challenge.completedDates.length && styles.progressDotDone]}
        />
      ))}
    </View>
  );

  const [challengeToCancel, setChallengeToCancel] = useState<Challenge | null>(null);
  const confirmCancel = () => {
    if (challengeToCancel) cancelChallenge(challengeToCancel.id);
    setChallengeToCancel(null);
  };

  const startingRef = useRef(false);
  const handleStart = () => {
    if (selectedHabitIds.size === 0 || startingRef.current) return;
    startingRef.current = true;
    startChallenge(Array.from(selectedHabitIds), lengthDays);
    setSelectedHabitIds(new Set());
    setLengthDays(3);
    setTimeout(() => {
      startingRef.current = false;
    }, 0);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Challenges</Text>

        <Text style={styles.sectionLabel}>Active</Text>
        {active.length === 0 ? (
          <Text style={styles.emptyText}>No active challenge right now.</Text>
        ) : (
          active.map((c) => (
            <View key={c.id} style={styles.card}>
              <Text style={styles.cardTitle}>{challengeTitle(c.habitIds)}</Text>
              <Text style={styles.cardSubtitle}>
                {c.status === 'completed'
                  ? 'Challenge complete!'
                  : `Day ${c.completedDates.length + 1} of ${c.lengthDays}`}
                {c.habitIds.length > 1 ? ` · all ${c.habitIds.length} habits count each day` : ''}
              </Text>
              {renderProgress(c)}
              {c.status === 'completed' && !c.rewardClaimed && (
                <Pressable style={styles.claimBtn} onPress={() => claimChallengeReward(c.id)}>
                  <Text style={styles.claimBtnText}>🎁 Claim your reward</Text>
                </Pressable>
              )}
              {c.status === 'active' && (
                <Pressable style={styles.cancelBtn} onPress={() => setChallengeToCancel(c)}>
                  <Text style={styles.cancelBtnText}>Cancel challenge</Text>
                </Pressable>
              )}
            </View>
          ))
        )}

        <Text style={styles.sectionLabel}>Start a new challenge</Text>
        {pickableHabits.length === 0 ? (
          <Text style={styles.emptyText}>Add a habit first to start a challenge.</Text>
        ) : (
          <View style={styles.startCard}>
            <Text style={styles.startLabel}>
              Habits {selectedHabitIds.size > 0 ? `(${selectedHabitIds.size} selected)` : ''}
            </Text>
            {pickableHabits.map((h) => {
              const selected = selectedHabitIds.has(h.id);
              const alreadyInChallenge = habitsInActiveChallenge.has(h.id);
              return (
                <Pressable
                  key={h.id}
                  onPress={() => toggleHabit(h.id)}
                  style={[styles.habitRow, selected && styles.habitRowSelected]}>
                  <View style={styles.flex}>
                    <Text style={styles.habitRowText}>
                      {h.emoji} {h.name}
                    </Text>
                    {alreadyInChallenge && (
                      <Text style={styles.habitRowHint}>Already in another challenge</Text>
                    )}
                  </View>
                  <View style={[styles.checkbox, selected && styles.checkboxSelected]}>
                    {selected && <Text style={styles.checkboxMark}>✓</Text>}
                  </View>
                </Pressable>
              );
            })}

            <Text style={styles.startLabel}>Length</Text>
            <View style={styles.chipRow}>
              {LENGTH_PRESETS.map((n) => (
                <Pressable
                  key={n}
                  onPress={() => setLengthDays(n)}
                  style={[styles.chip, lengthDays === n && styles.chipSelected]}>
                  <Text style={[styles.chipText, lengthDays === n && styles.chipTextSelected]}>
                    {n} days
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.customLengthRow}>
              <Pressable
                onPress={() => setLengthDays((n) => Math.max(2, n - 1))}
                style={styles.stepBtn}>
                <Text style={styles.stepBtnText}>−</Text>
              </Pressable>
              <Text style={styles.customLengthValue}>{lengthDays} days</Text>
              <Pressable
                onPress={() => setLengthDays((n) => Math.min(90, n + 1))}
                style={styles.stepBtn}>
                <Text style={styles.stepBtnText}>+</Text>
              </Pressable>
            </View>

            <Pressable
              onPress={handleStart}
              disabled={selectedHabitIds.size === 0}
              style={[styles.startCta, selectedHabitIds.size === 0 && styles.startCtaDisabled]}>
              <Text
                style={[
                  styles.startCtaText,
                  selectedHabitIds.size === 0 && styles.startCtaTextDisabled,
                ]}>
                {selectedHabitIds.size === 0
                  ? 'Pick at least 1 habit'
                  : `Start ${lengthDays}-day challenge with ${selectedHabitIds.size} habit${
                      selectedHabitIds.size === 1 ? '' : 's'
                    }`}
              </Text>
            </Pressable>
          </View>
        )}

        {past.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>Past</Text>
            {past.map((c) => (
              <View key={c.id} style={styles.pastRow}>
                <Text style={styles.pastRowText} numberOfLines={1}>
                  {challengeTitle(c.habitIds)}
                </Text>
                <Text
                  style={[
                    styles.pastRowStatus,
                    c.status === 'completed' && styles.pastRowStatusDone,
                    c.status === 'cancelled' && styles.pastRowStatusCancelled,
                  ]}>
                  {c.status === 'completed' ? 'Completed' : c.status === 'cancelled' ? 'Cancelled' : 'Missed'}
                </Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>

      <ConfirmModal
        visible={!!challengeToCancel}
        title="Cancel this challenge?"
        message="Your progress on it will be lost, and its habits will be free to join a new challenge."
        confirmLabel="Cancel challenge"
        cancelLabel="Keep it"
        destructive
        onConfirm={confirmCancel}
        onCancel={() => setChallengeToCancel(null)}
      />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  sectionLabel: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginTop: 24, marginBottom: 10 },
  emptyText: { fontSize: 14, color: colors.textFaint },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  cardSubtitle: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  progressRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  progressDot: { width: 20, height: 8, borderRadius: 4, backgroundColor: colors.gridEmpty },
  progressDotDone: { backgroundColor: colors.success },
  claimBtn: {
    marginTop: 14,
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  claimBtnText: { color: colors.accentText, fontWeight: '700', fontSize: 14 },
  cancelBtn: { marginTop: 12, alignItems: 'center', paddingVertical: 6 },
  cancelBtnText: { color: colors.danger, fontWeight: '600', fontSize: 13 },
  startCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  startLabel: { fontSize: 12, fontWeight: '600', color: colors.textMuted, marginBottom: 8, marginTop: 4 },
  habitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  habitRowSelected: { borderColor: colors.accent, backgroundColor: colors.chipBg },
  flex: { flex: 1 },
  habitRowText: { fontSize: 14, fontWeight: '600', color: colors.text },
  habitRowHint: { fontSize: 11, color: colors.textFaint, marginTop: 2 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkboxMark: { color: colors.accentText, fontWeight: '700', fontSize: 13 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  chipTextSelected: { color: colors.accentText },
  customLengthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginTop: 14,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { color: colors.accentText, fontSize: 17, fontWeight: '700', lineHeight: 20 },
  customLengthValue: { fontSize: 15, fontWeight: '600', color: colors.text, minWidth: 64, textAlign: 'center' },
  startCta: {
    marginTop: 16,
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  startCtaDisabled: { backgroundColor: colors.border },
  startCtaText: { color: colors.accentText, fontWeight: '700', fontSize: 14 },
  startCtaTextDisabled: { color: colors.textMuted },
  pastRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pastRowText: { flex: 1, fontSize: 14, color: colors.text, marginRight: 10 },
  pastRowStatus: { fontSize: 13, fontWeight: '600', color: colors.danger },
  pastRowStatusDone: { color: colors.success },
  pastRowStatusCancelled: { color: colors.textFaint },
  });
}
