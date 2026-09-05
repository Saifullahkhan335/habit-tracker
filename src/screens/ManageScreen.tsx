import { useMemo } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import Pressable from '../components/Pressable';
import type { RootScreenProps } from '../navigation/types';
import { useApp } from '../state/AppContext';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

type Props = RootScreenProps<'ManageHome'>;

export default function ManageScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { state } = useApp();
  const habits = state.habits.filter((h) => !h.archived);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Manage</Text>

        <Text style={styles.sectionLabel}>Your habits</Text>
        {habits.length === 0 ? (
          <Text style={styles.emptyText}>No habits yet.</Text>
        ) : (
          habits.map((h) => (
            <Pressable
              key={h.id}
              style={styles.row}
              onPress={() => navigation.navigate('CreateEditHabit', { habitId: h.id })}>
              <Text style={styles.emoji}>{h.emoji}</Text>
              <View style={styles.flex}>
                <Text style={styles.name}>{h.name}</Text>
                <Text style={styles.meta}>
                  {h.type === 'binary' ? 'Once a day' : `${h.targetCount}x / day`}
                  {h.reminderTime ? ` · ⏰ ${formatTime(h.reminderTime)}` : ''}
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))
        )}

        <Pressable
          style={styles.addButton}
          onPress={() => navigation.navigate('CreateEditHabit', undefined)}>
          <Text style={styles.addButtonText}>+ Add habit</Text>
        </Pressable>

        <Text style={styles.sectionLabel}>App</Text>
        <Pressable style={styles.linkRow} onPress={() => navigation.navigate('Challenges')}>
          <Text style={styles.linkEmoji}>🏆</Text>
          <Text style={styles.linkText}>Challenges</Text>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => navigation.navigate('Settings')}>
          <Text style={styles.linkEmoji}>🔔</Text>
          <Text style={styles.linkText}>Notifications</Text>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => navigation.navigate('DevTools')}>
          <Text style={styles.linkEmoji}>🛠</Text>
          <Text style={styles.linkText}>Developer tools</Text>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  sectionLabel: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginTop: 24, marginBottom: 10 },
  emptyText: { fontSize: 14, color: colors.textFaint },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 8,
  },
  emoji: { fontSize: 22, marginRight: 12 },
  name: { fontSize: 15, fontWeight: '600', color: colors.text },
  meta: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  chevron: { fontSize: 22, color: colors.textFaint, marginLeft: 6 },
  addButton: {
    marginTop: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    paddingVertical: 14,
    alignItems: 'center',
  },
  addButtonText: { color: colors.text, fontWeight: '700', fontSize: 14 },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 8,
  },
  linkEmoji: { fontSize: 20, marginRight: 12 },
  linkText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  });
}
