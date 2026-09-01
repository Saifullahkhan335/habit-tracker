import { Pressable, SafeAreaView, StyleSheet, Switch, Text, View } from 'react-native';
import type { RootScreenProps } from '../navigation/types';
import { useApp } from '../state/AppContext';
import { useAuth } from '../features/auth/AuthContext';
import { cancelAllReminders, requestPermissions } from '../features/notifications/notifications';
import { colors } from '../theme';

type Props = RootScreenProps<'Settings'>;

function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export default function SettingsScreen({}: Props) {
  const { state, updateSettings } = useApp();
  const { session, signOut } = useAuth();
  const { habits, settings } = state;
  const reminders = habits.filter((h) => !h.archived && h.reminderTime);

  const handleToggle = async (value: boolean) => {
    if (value) {
      const granted = await requestPermissions();
      updateSettings({ notificationsEnabled: granted });
    } else {
      await cancelAllReminders();
      updateSettings({ notificationsEnabled: false });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <Text style={styles.title}>Settings</Text>

        <View style={styles.row}>
          <View style={styles.flex}>
            <Text style={styles.rowTitle}>Daily reminders</Text>
            <Text style={styles.rowSubtitle}>Get nudged to check in on your habits</Text>
          </View>
          <Switch value={settings.notificationsEnabled} onValueChange={handleToggle} />
        </View>

        <Text style={styles.sectionLabel}>Scheduled reminders</Text>
        <Text style={styles.hint}>
          Each habit has its own reminder time — set or change it from that habit's edit screen.
        </Text>
        {reminders.length === 0 ? (
          <Text style={styles.emptyText}>No reminders set yet.</Text>
        ) : (
          reminders.map((h) => (
            <View key={h.id} style={styles.reminderRow}>
              <Text style={styles.reminderName}>
                {h.emoji} {h.name}
              </Text>
              <Text style={styles.reminderTime}>{formatTime(h.reminderTime!)}</Text>
            </View>
          ))
        )}

        <Text style={styles.sectionLabel}>Account</Text>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text style={styles.rowTitle}>Signed in as</Text>
            <Text style={styles.rowSubtitle}>{session?.user.email}</Text>
          </View>
        </View>
        <Pressable style={styles.signOutBtn} onPress={() => signOut()}>
          <Text style={styles.signOutText}>Log out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20 },
  flex: { flex: 1 },
  title: { fontSize: 24, fontWeight: '700', color: colors.text, marginBottom: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  rowTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  rowSubtitle: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  sectionLabel: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginTop: 24, marginBottom: 4 },
  hint: { fontSize: 12, color: colors.textFaint, marginBottom: 10 },
  emptyText: { fontSize: 14, color: colors.textFaint },
  reminderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  reminderName: { fontSize: 14, color: colors.text },
  reminderTime: { fontSize: 14, color: colors.textMuted, fontWeight: '600' },
  signOutBtn: {
    marginTop: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    alignItems: 'center',
  },
  signOutText: { color: colors.danger, fontWeight: '700', fontSize: 14 },
});
