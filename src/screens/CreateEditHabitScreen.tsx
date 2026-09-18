import { useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Screen from '../components/Screen';
import Pressable from '../components/Pressable';
import type { RootScreenProps } from '../navigation/types';
import type { HabitType } from '../types';
import { useApp } from '../state/AppContext';
import { requestPermissions } from '../features/notifications/notifications';
import ReminderTimePicker from '../components/ReminderTimePicker';
import ConfirmModal from '../components/ConfirmModal';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';
import { fitReminderTimes } from '../features/notifications/reminderTimes';

const EMOJI_OPTIONS = ['💧', '📖', '🏃', '🧘', '🥗', '😴', '🪥', '🧼', '✍️', '🎯', '💊', '🚭'];

type Props = RootScreenProps<'CreateEditHabit'>;

export default function CreateEditHabitScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { state, addHabit, updateHabit, deleteHabit, updateSettings } = useApp();
  const existing = route.params?.habitId
    ? state.habits.find((h) => h.id === route.params!.habitId)
    : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [emoji, setEmoji] = useState(existing?.emoji ?? EMOJI_OPTIONS[0]);
  const [type, setType] = useState<HabitType>(existing?.type ?? 'binary');
  const [targetCount, setTargetCount] = useState(existing?.targetCount ?? 3);
  const [reminderTimes, setReminderTimes] = useState<string[]>(existing?.reminderTimes ?? []);

  // A count habit gets a reminder per daily repetition, so the number of
  // time pickers follows the target: "4x / day" offers four times.
  const targetCountFinal = type === 'binary' ? 1 : Math.max(2, targetCount);
  const canSave = name.trim().length > 0;
  const savedRef = useRef(false);

  const handleReminderChange = async (value: string[]) => {
    setReminderTimes(value);
    if (value.length > 0) {
      const granted = await requestPermissions();
      updateSettings({ notificationsEnabled: granted });
    }
  };

  const handleSave = () => {
    if (!canSave || savedRef.current) return;
    savedRef.current = true;
    // Re-fit rather than trusting the picker's last value: the target can be
    // bumped after the times were set, and every repetition needs its own.
    const times = fitReminderTimes(reminderTimes, targetCountFinal);
    if (existing) {
      updateHabit({ ...existing, name: name.trim(), emoji, type, targetCount: targetCountFinal, reminderTimes: times });
    } else {
      addHabit({ name: name.trim(), emoji, type, targetCount: targetCountFinal, reminderTimes: times });
    }
    navigation.goBack();
  };

  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const confirmDelete = () => {
    if (!existing) return;
    setConfirmingDelete(false);
    deleteHabit(existing.id);
    navigation.goBack();
  };

  return (
    <Screen style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{existing ? 'Edit habit' : 'New habit'}</Text>

        <Text style={styles.label}>Name</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Read 10 pages"
          placeholderTextColor={colors.textFaint}
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>Icon</Text>
        <View style={styles.emojiRow}>
          {EMOJI_OPTIONS.map((e) => (
            <Pressable
              key={e}
              onPress={() => setEmoji(e)}
              style={[styles.emojiChip, emoji === e && styles.emojiChipSelected]}>
              <Text style={styles.emojiText}>{e}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>How often per day?</Text>
        <View style={styles.typeRow}>
          <Pressable
            onPress={() => setType('binary')}
            style={[styles.typeChip, type === 'binary' && styles.typeChipSelected]}>
            <Text style={[styles.typeText, type === 'binary' && styles.typeTextSelected]}>
              Once a day
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setType('count')}
            style={[styles.typeChip, type === 'count' && styles.typeChipSelected]}>
            <Text style={[styles.typeText, type === 'count' && styles.typeTextSelected]}>
              Multiple times
            </Text>
          </Pressable>
        </View>

        {type === 'count' && (
          <View style={styles.stepperRow}>
            <Pressable
              onPress={() => setTargetCount((n) => Math.max(2, n - 1))}
              style={styles.stepBtn}>
              <Text style={styles.stepBtnText}>−</Text>
            </Pressable>
            <Text style={styles.stepperValue}>{targetCount}x / day</Text>
            <Pressable
              onPress={() => setTargetCount((n) => Math.min(10, n + 1))}
              style={styles.stepBtn}>
              <Text style={styles.stepBtnText}>+</Text>
            </Pressable>
          </View>
        )}

        <Text style={styles.label}>Reminder</Text>
        <ReminderTimePicker
          value={reminderTimes}
          onChange={handleReminderChange}
          count={targetCountFinal}
        />

        <Pressable onPress={handleSave} disabled={!canSave} style={[styles.cta, !canSave && styles.ctaDisabled]}>
          <Text style={styles.ctaText}>{existing ? 'Save changes' : 'Create habit'}</Text>
        </Pressable>

        {existing && (
          <Pressable onPress={() => setConfirmingDelete(true)} style={styles.deleteBtn}>
            <Text style={styles.deleteText}>Delete habit</Text>
          </Pressable>
        )}
      </ScrollView>

      {existing && (
        <ConfirmModal
          visible={confirmingDelete}
          title="Delete habit?"
          message={`"${existing.name}" and everything you've logged for it will be permanently deleted. This can't be undone.`}
          confirmLabel="Delete"
          destructive
          onConfirm={confirmDelete}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </Screen>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 24, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: '700', color: colors.text, marginBottom: 8 },
  label: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginTop: 20, marginBottom: 8 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  emojiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emojiChip: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiChipSelected: { borderColor: colors.accent, backgroundColor: colors.chipBg },
  emojiText: { fontSize: 20 },
  typeRow: { flexDirection: 'row', gap: 10 },
  typeChip: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  typeChipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  typeText: { fontSize: 14, fontWeight: '600', color: colors.text },
  typeTextSelected: { color: colors.accentText },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 14 },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 9,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { color: colors.accentText, fontSize: 19, fontWeight: '700', lineHeight: 22 },
  stepperValue: { fontSize: 16, fontWeight: '600', color: colors.text },
  cta: {
    marginTop: 32,
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaDisabled: { backgroundColor: colors.border },
  ctaText: { color: colors.accentText, fontSize: 16, fontWeight: '700' },
  deleteBtn: { marginTop: 16, alignItems: 'center', paddingVertical: 10 },
  deleteText: { color: colors.danger, fontWeight: '600', fontSize: 14 },
  });
}
