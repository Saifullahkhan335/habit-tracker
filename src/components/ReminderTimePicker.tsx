import { useMemo, useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Pressable from './Pressable';
import { feedback } from '../features/feedback/feedback';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';
import {
  DEFAULT_REMINDER_TIME,
  fitReminderTimes,
} from '../features/notifications/reminderTimes';

type Props = {
  value: string[]; // "HH:mm" (24h) per reminder; empty means reminders off
  onChange: (value: string[]) => void;
  // How many times a day this habit should nudge — its daily target. One
  // picker row is shown per slot.
  count: number;
};

function parse(value: string): { hour: number; minute: number } {
  const [h, m] = value.split(':').map(Number);
  return { hour: h, minute: m };
}

function format(hour: number, minute: number): string {
  const h = ((hour % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export default function ReminderTimePicker({ value, onChange, count }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const enabled = value.length > 0;
  // The list is kept at exactly `count` entries so each daily repetition has
  // its own time; the caller stores whatever this hands back.
  const times = enabled ? fitReminderTimes(value, count) : [];

  const setTime = (index: number, time: string) =>
    onChange(times.map((t, i) => (i === index ? time : t)));

  return (
    <View>
      <View style={styles.toggleRow}>
        <Text style={styles.label}>{count > 1 ? 'Daily reminders' : 'Daily reminder'}</Text>
        <Switch
          value={enabled}
          onValueChange={(next) => {
            feedback(next ? 'toggleOn' : 'toggleOff');
            onChange(next ? fitReminderTimes([DEFAULT_REMINDER_TIME], count) : []);
          }}
        />
      </View>

      {times.map((time, index) => (
        <TimeRow
          key={index}
          label={count > 1 ? `Reminder ${index + 1}` : null}
          value={time}
          onChange={(next) => setTime(index, next)}
        />
      ))}
    </View>
  );
}

function TimeRow({
  label,
  value,
  onChange,
}: {
  label: string | null;
  value: string;
  onChange: (value: string) => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { hour, minute } = parse(value);
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const period = hour >= 12 ? 'PM' : 'AM';

  const bumpHour = (delta: number) => onChange(format(hour + delta, minute));
  const bumpMinute = (delta: number) => {
    let m = minute + delta;
    let h = hour;
    if (m >= 60) {
      m -= 60;
      h += 1;
    } else if (m < 0) {
      m += 60;
      h -= 1;
    }
    onChange(format(h, m));
  };
  const togglePeriod = () => onChange(format(hour + 12, minute));

  // Typed values: the hour is entered in 12h form and keeps the current AM/PM.
  const setHour = (text: string) => {
    const h = Number(text);
    if (!Number.isInteger(h) || h < 1 || h > 12) return;
    onChange(format((h % 12) + (period === 'PM' ? 12 : 0), minute));
  };
  const setMinute = (text: string) => {
    const m = Number(text);
    if (!Number.isInteger(m) || m < 0 || m > 59) return;
    onChange(format(hour, m));
  };

  return (
    <View>
      {label && <Text style={styles.slotLabel}>{label}</Text>}
      <View style={styles.pickerRow}>
        <Stepper
          value={String(hour12).padStart(2, '0')}
          onDec={() => bumpHour(-1)}
          onInc={() => bumpHour(1)}
          onSubmit={setHour}
          accessibilityLabel="Hour"
        />
        <Text style={styles.colon}>:</Text>
        <Stepper
          value={String(minute).padStart(2, '0')}
          onDec={() => bumpMinute(-1)}
          onInc={() => bumpMinute(1)}
          onSubmit={setMinute}
          accessibilityLabel="Minute"
        />
        <Pressable onPress={togglePeriod} style={styles.periodBtn}>
          <Text style={styles.periodText}>{period}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Stepper({
  value,
  onDec,
  onInc,
  onSubmit,
  accessibilityLabel,
}: {
  value: string;
  onDec: () => void;
  onInc: () => void;
  // Called with the typed text when editing ends; invalid input is ignored and
  // the field falls back to `value`.
  onSubmit: (text: string) => void;
  accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  // Non-null while the user is typing, so the +/- driven value doesn't fight
  // with the in-progress text.
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft !== null && draft !== '') onSubmit(draft);
    setDraft(null);
  };

  return (
    <View style={styles.stepper}>
      <Pressable onPress={onDec} style={styles.stepBtn}>
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <TextInput
        value={draft ?? value}
        onFocus={() => setDraft(value)}
        onChangeText={(text) => setDraft(text.replace(/[^0-9]/g, ''))}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType="number-pad"
        returnKeyType="done"
        maxLength={2}
        selectTextOnFocus
        accessibilityLabel={accessibilityLabel}
        style={styles.stepperValue}
      />
      <Pressable onPress={onInc} style={styles.stepBtn}>
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  label: { fontSize: 15, fontWeight: '600', color: colors.text },
  slotLabel: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginTop: 16 },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 10,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { color: colors.accentText, fontSize: 17, fontWeight: '700', lineHeight: 20 },
  stepperValue: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    minWidth: 40,
    textAlign: 'center',
    paddingVertical: 4,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  colon: { fontSize: 20, fontWeight: '700', color: colors.text },
  periodBtn: {
    marginLeft: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.chipBg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  periodText: { fontSize: 14, fontWeight: '700', color: colors.text },
  });
}
