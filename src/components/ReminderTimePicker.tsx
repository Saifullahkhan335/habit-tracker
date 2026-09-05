import { useMemo } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import Pressable from './Pressable';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

type Props = {
  value: string | null; // "HH:mm", 24h
  onChange: (value: string | null) => void;
};

function parse(value: string | null): { hour: number; minute: number } {
  if (!value) return { hour: 9, minute: 0 };
  const [h, m] = value.split(':').map(Number);
  return { hour: h, minute: m };
}

function format(hour: number, minute: number): string {
  const h = ((hour % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export default function ReminderTimePicker({ value, onChange }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const enabled = value !== null;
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

  return (
    <View>
      <View style={styles.toggleRow}>
        <Text style={styles.label}>Daily reminder</Text>
        <Switch value={enabled} onValueChange={(next) => onChange(next ? format(hour, minute) : null)} />
      </View>

      {enabled && (
        <View style={styles.pickerRow}>
          <Stepper value={String(hour12).padStart(2, '0')} onDec={() => bumpHour(-1)} onInc={() => bumpHour(1)} />
          <Text style={styles.colon}>:</Text>
          <Stepper
            value={String(minute).padStart(2, '0')}
            onDec={() => bumpMinute(-5)}
            onInc={() => bumpMinute(5)}
          />
          <Pressable onPress={togglePeriod} style={styles.periodBtn}>
            <Text style={styles.periodText}>{period}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function Stepper({ value, onDec, onInc }: { value: string; onDec: () => void; onInc: () => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.stepper}>
      <Pressable onPress={onDec} style={styles.stepBtn}>
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <Text style={styles.stepperValue}>{value}</Text>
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
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 14,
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
  stepperValue: { fontSize: 20, fontWeight: '700', color: colors.text, minWidth: 32, textAlign: 'center' },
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
