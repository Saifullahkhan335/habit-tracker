import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

type Props = {
  streak: number;
  best: number;
  avgPercent: number;
};

export default function StatsRow({ streak, best, avgPercent }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.card}>
        <Text style={styles.emoji}>🔥</Text>
        <Text style={styles.value}>{streak}</Text>
        <Text style={styles.label}>Streak</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.emoji}>⭐</Text>
        <Text style={styles.value}>{best}</Text>
        <Text style={styles.label}>Best</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.emoji}>📊</Text>
        <Text style={styles.value}>{avgPercent}%</Text>
        <Text style={styles.label}>30d avg</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  emoji: { fontSize: 18, marginBottom: 4 },
  value: { fontSize: 20, fontWeight: '700', color: colors.text },
  label: { fontSize: 11, color: colors.textMuted, marginTop: 2, textAlign: 'center' },
});
