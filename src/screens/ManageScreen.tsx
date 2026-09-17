import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Screen from '../components/Screen';
import Ionicons from '@react-native-vector-icons/ionicons';
import Avatar from '../components/Avatar';
import NavChevron from '../components/NavChevron';
import Pressable from '../components/Pressable';
import type { RootScreenProps } from '../navigation/types';
import { useApp } from '../state/AppContext';
import { useAuth } from '../features/auth/AuthContext';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';
import { formatTime12 } from '../features/notifications/reminderTimes';

type Props = RootScreenProps<'ManageHome'>;

export default function ManageScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { state } = useApp();
  const { session } = useAuth();
  const habits = state.habits.filter((h) => !h.archived);

  const email = session?.user.email ?? '';
  const name = (session?.user.user_metadata?.full_name as string | undefined) ?? '';
  const avatarUrl = (session?.user.user_metadata?.avatar_url as string | undefined) ?? null;

  return (
    <Screen style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Manage</Text>

        <Pressable style={styles.profileCard} onPress={() => navigation.navigate('Profile')}>
          <Avatar name={name} email={email} uri={avatarUrl} size={46} />
          <View style={styles.flex}>
            <Text style={styles.profileName}>{name || 'Your profile'}</Text>
            <Text style={styles.profileEmail} numberOfLines={1}>
              {email}
            </Text>
          </View>
          <NavChevron />
        </Pressable>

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
                  {h.reminderTimes.length > 0 ? ` · ⏰ ${summariseReminders(h.reminderTimes)}` : ''}
                </Text>
              </View>
              <NavChevron />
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
          <Ionicons name="trophy-outline" size={20} color={colors.textMuted} style={styles.linkIcon} />
          <Text style={styles.linkText}>Challenges</Text>
          <NavChevron />
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => navigation.navigate('Settings')}>
          <Ionicons
            name="notifications-outline"
            size={20}
            color={colors.textMuted}
            style={styles.linkIcon}
          />
          <Text style={styles.linkText}>Notifications</Text>
          <NavChevron />
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => navigation.navigate('DevTools')}>
          <Ionicons
            name="construct-outline"
            size={20}
            color={colors.textMuted}
            style={styles.linkIcon}
          />
          <Text style={styles.linkText}>Developer tools</Text>
          <NavChevron />
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

// The row is one line next to the habit's name, so a habit with several
// reminders shows the first time and how many more follow it.
function summariseReminders(times: string[]): string {
  const first = formatTime12(times[0]);
  return times.length > 1 ? `${first} +${times.length - 1}` : first;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginTop: 16,
  },
  profileName: { fontSize: 16, fontWeight: '700', color: colors.text },
  profileEmail: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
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
  linkIcon: { marginRight: 12 },
  linkText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  });
}
