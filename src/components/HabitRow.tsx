import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Pressable from './Pressable';
import type { Habit } from '../types';
import StreakBadge from './StreakBadge';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

type Props = {
  habit: Habit;
  todayCount: number;
  streak: number;
  onPress: () => void;
  onLogDelta: (delta: number) => void;
};

export default function HabitRow({ habit, todayCount, streak, onPress, onLogDelta }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const done = todayCount >= habit.targetCount;

  return (
    <View style={[styles.row, done && styles.rowDone]}>
      <Pressable style={styles.body} onPress={onPress}>
        <Text style={styles.emoji}>{habit.emoji}</Text>
        <View style={styles.flex}>
          <Text style={[styles.name, done && styles.nameDone]}>{habit.name}</Text>
          {habit.type === 'count' && (
            <Text style={styles.progress}>
              {todayCount} / {habit.targetCount} today
            </Text>
          )}
          <StreakBadge streak={streak} />
        </View>
      </Pressable>

      {/* Logging controls stay silent here: logHabit fires either the
          success cue (if this tap completed the habit) or a plain press,
          and a click from here would stack on top of it. */}
      {habit.type === 'binary' ? (
        <Pressable
          feedback="none"
          onPress={() => onLogDelta(done ? -1 : 1)}
          style={[styles.checkbox, done && styles.checkboxDone]}>
          {done && <Text style={styles.checkmark}>✓</Text>}
        </Pressable>
      ) : (
        <View style={styles.stepper}>
          <Pressable
            feedback="none"
            onPress={() => onLogDelta(-1)}
            disabled={todayCount <= 0}
            style={[styles.stepBtn, todayCount <= 0 && styles.stepBtnDisabled]}>
            <Text style={[styles.stepBtnText, todayCount <= 0 && styles.stepBtnTextDisabled]}>
              −
            </Text>
          </Pressable>
          <Pressable feedback="none" onPress={() => onLogDelta(1)} style={styles.stepBtn}>
            <Text style={styles.stepBtnText}>+</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowDone: {
    backgroundColor: colors.successBg,
    borderColor: colors.successBorder,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  emoji: {
    fontSize: 24,
    marginRight: 12,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  nameDone: {
    color: colors.success,
  },
  progress: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
  checkbox: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  checkboxDone: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  checkmark: {
    color: colors.accentText,
    fontWeight: '700',
    fontSize: 15,
  },
  stepper: {
    flexDirection: 'row',
    marginLeft: 10,
    gap: 6,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: {
    backgroundColor: colors.border,
  },
  stepBtnText: {
    color: colors.accentText,
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 20,
  },
  stepBtnTextDisabled: {
    color: colors.textFaint,
  },
  });
}
