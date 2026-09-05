import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { DailyHabitPoint } from '../features/habits/habitLogic';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

type HabitMeta = { id: string; name: string; emoji: string };

type Props = {
  data: DailyHabitPoint[];
  habits: HabitMeta[];
};

const CHART_HEIGHT = 110;
const MIN_BAR_HEIGHT = 3;
const WEEKDAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const PALETTE = ['#6366f1', '#f59e0b', '#ec4899', '#14b8a6', '#8b5cf6', '#ef4444', '#0ea5e9', '#84cc16'];

function colorForIndex(i: number): string {
  return PALETTE[i % PALETTE.length];
}

function labelFor(date: string, index: number, total: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (total <= 7) {
    return WEEKDAY_SHORT[dt.getDay()];
  }
  const step = Math.ceil(total / 5);
  if (index === 0 || index === total - 1 || index % step === 0) {
    return `${dt.getMonth() + 1}/${dt.getDate()}`;
  }
  return '';
}

export default function HabitBarChart({ data, habits }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const total = data.length;
  const dense = total <= 7;

  if (habits.length === 0) {
    return <Text style={styles.emptyText}>Add a habit to see its trend here.</Text>;
  }

  return (
    <View>
      <View style={styles.chart}>
        {data.map((point) => (
          <View key={point.date} style={styles.dayGroup}>
            {point.habitRatios.map((r, hi) => (
              <View key={r.habitId} style={styles.barTrack}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: Math.max(MIN_BAR_HEIGHT, r.ratio * CHART_HEIGHT),
                      backgroundColor: colorForIndex(hi),
                      opacity: r.ratio > 0 ? 1 : 0.35,
                    },
                  ]}
                />
              </View>
            ))}
          </View>
        ))}
      </View>

      {dense ? (
        <View style={styles.labelRow}>
          {data.map((point, i) => (
            <Text key={point.date} style={styles.label} numberOfLines={1}>
              {labelFor(point.date, i, total)}
            </Text>
          ))}
        </View>
      ) : (
        <View style={styles.sparseLabelRow}>
          {data.map((point, i) => {
            const text = labelFor(point.date, i, total);
            if (!text) return null;
            const isLast = i === total - 1;
            return (
              <Text
                key={point.date}
                numberOfLines={1}
                style={[
                  styles.sparseLabel,
                  isLast ? { right: 0 } : { left: `${(i / (total - 1)) * 100}%` },
                ]}>
                {text}
              </Text>
            );
          })}
        </View>
      )}

      <View style={styles.legend}>
        {habits.map((h, i) => (
          <View key={h.id} style={styles.legendItem}>
            <View style={[styles.legendSwatch, { backgroundColor: colorForIndex(i) }]} />
            <Text style={styles.legendText} numberOfLines={1}>
              {h.emoji} {h.name}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  emptyText: { fontSize: 13, color: colors.textFaint, textAlign: 'center', paddingVertical: 20 },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: CHART_HEIGHT,
    gap: 3,
  },
  dayGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: CHART_HEIGHT,
    gap: 1,
  },
  barTrack: {
    flex: 1,
    height: CHART_HEIGHT,
    justifyContent: 'flex-end',
  },
  bar: {
    borderRadius: 2,
    width: '100%',
  },
  labelRow: {
    flexDirection: 'row',
    marginTop: 6,
    gap: 3,
  },
  label: {
    flex: 1,
    fontSize: 9,
    color: colors.textFaint,
    textAlign: 'center',
  },
  sparseLabelRow: {
    height: 14,
    marginTop: 6,
    position: 'relative',
  },
  sparseLabel: {
    position: 'absolute',
    top: 0,
    fontSize: 9,
    color: colors.textFaint,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 14,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  legendSwatch: { width: 10, height: 10, borderRadius: 3 },
  legendText: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  });
}
