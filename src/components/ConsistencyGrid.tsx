import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { WeekColumn } from '../features/habits/habitLogic';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

type Props = {
  weeks: WeekColumn[];
  highlightDates?: Set<string>;
};

const CELL = 11;
const GAP = 3;
const COLUMN_WIDTH = CELL + GAP;
const ROW_HEIGHT = CELL + GAP;
const MONTH_ROW_HEIGHT = 16;
const DAY_LABELS = ['M', '', 'W', '', 'F', '', ''];

export default function ConsistencyGrid({ weeks, highlightDates }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.wrap}>
      <View style={styles.dayLabels}>
        {DAY_LABELS.map((label, i) => (
          <Text key={i} style={styles.dayLabelText}>
            {label}
          </Text>
        ))}
      </View>

      <View style={styles.gridArea}>
        <View style={styles.monthRow}>
          {weeks.map((w, i) =>
            w.monthLabel ? (
              <Text
                key={w.weekStart}
                numberOfLines={1}
                style={[styles.monthLabel, { left: i * COLUMN_WIDTH }]}>
                {w.monthLabel}
              </Text>
            ) : null
          )}
        </View>
        <View style={styles.weeksRow}>
          {weeks.map((w) => (
            <View key={w.weekStart} style={styles.weekCol}>
              {w.days.map((cell) => (
                <View
                  key={cell.date}
                  style={[
                    styles.cell,
                    cell.done
                      ? styles.cellDone
                      : cell.ratio > 0
                        ? styles.cellPartial
                        : styles.cellEmpty,
                    highlightDates?.has(cell.date) && styles.cellHighlighted,
                  ]}
                />
              ))}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  wrap: {
    flexDirection: 'row',
  },
  dayLabels: {
    marginTop: MONTH_ROW_HEIGHT + 6,
    marginRight: 6,
    width: 12,
  },
  dayLabelText: {
    height: ROW_HEIGHT,
    fontSize: 10,
    color: colors.textFaint,
    lineHeight: ROW_HEIGHT,
  },
  gridArea: {
    flex: 1,
  },
  monthRow: {
    height: MONTH_ROW_HEIGHT,
    marginBottom: 6,
    position: 'relative',
  },
  monthLabel: {
    position: 'absolute',
    top: 0,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
  },
  weeksRow: {
    flexDirection: 'row',
    gap: GAP,
  },
  weekCol: {
    gap: GAP,
  },
  cell: {
    width: CELL,
    height: CELL,
    borderRadius: 3,
  },
  cellEmpty: {
    backgroundColor: colors.gridEmpty,
  },
  cellPartial: {
    backgroundColor: colors.successBorder,
  },
  cellDone: {
    backgroundColor: colors.success,
  },
  cellHighlighted: {
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  });
}
