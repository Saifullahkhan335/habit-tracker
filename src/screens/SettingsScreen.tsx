import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Constants from 'expo-constants';
import Screen from '../components/Screen';
import ConfirmModal from '../components/ConfirmModal';
import Avatar from '../components/Avatar';
import NavChevron from '../components/NavChevron';
import Pressable from '../components/Pressable';
import type { RootScreenProps } from '../navigation/types';
import { useApp } from '../state/AppContext';
import { useAuth } from '../features/auth/AuthContext';
import {
  cancelAllReminders,
  requestPermissions,
  rescheduleAllReminders,
} from '../features/notifications/notifications';
import { formatTime12 } from '../features/notifications/reminderTimes';
import { useTheme, type ThemeMode } from '../state/ThemeContext';
import { useFeedback } from '../state/FeedbackContext';
import { feedback } from '../features/feedback/feedback';
import type { ThemeColors } from '../theme';

type Props = RootScreenProps<'Settings'>;

const MODE_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: '☀️ Light' },
  { value: 'dark', label: '🌙 Dark' },
  { value: 'system', label: '⚙️ System' },
];

export default function SettingsScreen({ navigation }: Props) {
  const { colors, mode, setMode } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { state, updateSettings, resetAll } = useApp();
  const { session } = useAuth();
  const { haptics, sound, setHaptics, setSound } = useFeedback();
  const { habits, settings } = state;
  const reminders = habits.filter((h) => !h.archived && h.reminderTimes.length > 0);
  // Naming the count makes the confirm concrete about what's at stake —
  // "all 12 of your habits" lands differently from "your data".
  const habitPhrase =
    habits.length === 0
      ? 'every habit'
      : habits.length === 1
        ? 'your 1 habit'
        : `all ${habits.length} of your habits`;

  const email = session?.user.email ?? '';
  const name = (session?.user.user_metadata?.full_name as string | undefined) ?? '';
  const avatarUrl = (session?.user.user_metadata?.avatar_url as string | undefined) ?? null;

  // Switches fire their feedback here rather than through Pressable, since
  // the direction of the flip is what decides which one plays. The new
  // setting applies before the cue does, so turning a channel on confirms
  // itself immediately, and turning one off goes quiet on that channel —
  // which is the honest confirmation that it took effect.
  const toggleHaptics = (value: boolean) => {
    setHaptics(value);
    if (value) feedback('toggleOn');
    else feedback('toggleOff');
  };

  const toggleSound = (value: boolean) => {
    setSound(value);
    if (value) feedback('toggleOn');
    else feedback('toggleOff');
  };

  const handleToggle = async (value: boolean) => {
    feedback(value ? 'toggleOn' : 'toggleOff');
    if (value) {
      const granted = await requestPermissions();
      updateSettings({ notificationsEnabled: granted });
      // Turning this off cancels every reminder the OS holds, so turning it
      // back on has to put them back — otherwise nothing fires until the
      // next cold start happens to re-register them.
      if (granted) await rescheduleAllReminders(habits);
    } else {
      await cancelAllReminders();
      updateSettings({ notificationsEnabled: false });
    }
  };

  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const confirmReset = async () => {
    setConfirmingReset(false);
    setResetting(true);
    try {
      await resetAll();
    } finally {
      setResetting(false);
    }
  };

  return (
    <Screen style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Settings</Text>

        <Text style={styles.sectionLabel}>Profile</Text>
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

        <Text style={styles.sectionLabel}>Appearance</Text>
        <View style={styles.modeToggle}>
          {MODE_OPTIONS.map((opt) => (
            <Pressable
              key={opt.value}
              feedback="selection"
              onPress={() => setMode(opt.value)}
              style={[styles.modeChip, mode === opt.value && styles.modeChipSelected]}>
              <Text style={[styles.modeChipText, mode === opt.value && styles.modeChipTextSelected]}>
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionLabel}>Tap feedback</Text>
        <View style={styles.rowGroup}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>Haptics</Text>
              <Text style={styles.rowSubtitle}>A light buzz when you tap</Text>
            </View>
            <Switch value={haptics} onValueChange={toggleHaptics} />
          </View>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>Sound</Text>
              <Text style={styles.rowSubtitle}>A soft click when you tap</Text>
            </View>
            <Switch value={sound} onValueChange={toggleSound} />
          </View>
        </View>
        <Text style={styles.hint}>Saved on this device only — it doesn't sync to your other devices.</Text>

        <Text style={styles.sectionLabel}>Notifications</Text>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text style={styles.rowTitle}>Daily reminders</Text>
            <Text style={styles.rowSubtitle}>Get nudged to check in on your habits</Text>
          </View>
          <Switch value={settings.notificationsEnabled} onValueChange={handleToggle} />
        </View>

        <Text style={styles.sectionLabel}>Scheduled reminders</Text>
        <Text style={styles.hint}>
          Each habit has its own reminder times — a habit you do several times a day gets one
          per repetition. Set or change them from that habit's edit screen.
        </Text>
        {reminders.length === 0 ? (
          <Text style={styles.emptyText}>No reminders set yet.</Text>
        ) : (
          reminders.map((h) => (
            <View key={h.id} style={styles.reminderRow}>
              <Text style={styles.reminderName}>
                {h.emoji} {h.name}
              </Text>
              <Text style={styles.reminderTime}>
                {h.reminderTimes.map(formatTime12).join(' · ')}
              </Text>
            </View>
          ))
        )}

        <Text style={styles.sectionLabel}>Reset</Text>
        <Text style={styles.hint}>
          Clears every habit, log and challenge — on this device and in your account — so you
          can start over from scratch. You stay signed in, and this can't be undone.
        </Text>
        <Pressable
          // The confirm dialog is where the warning cue belongs, so opening
          // it is an ordinary press.
          style={[styles.resetBtn, resetting && styles.resetBtnDisabled]}
          disabled={resetting}
          onPress={() => setConfirmingReset(true)}>
          <Text style={styles.resetBtnText}>
            {resetting ? 'Resetting…' : 'Reset all habits and data'}
          </Text>
        </Pressable>

        {/* Shown so an installed build can be told apart from an older APK. */}
        <Text style={styles.versionText}>Version {Constants.expoConfig?.version ?? 'unknown'}</Text>
      </ScrollView>

      <ConfirmModal
        visible={confirmingReset}
        title="Reset everything?"
        message={`This permanently deletes ${habitPhrase}, every day you've logged, and every challenge. It can't be undone.`}
        confirmLabel="Reset everything"
        destructive
        onConfirm={confirmReset}
        onCancel={() => setConfirmingReset(false)}
      />
    </Screen>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 40 },
  flex: { flex: 1 },
  title: { fontSize: 24, fontWeight: '700', color: colors.text, marginBottom: 20 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 4,
  },
  profileName: { fontSize: 16, fontWeight: '700', color: colors.text },
  profileEmail: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: colors.chipBg,
    borderRadius: 10,
    padding: 4,
    gap: 4,
    marginBottom: 4,
  },
  modeChip: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  modeChipSelected: { backgroundColor: colors.accent },
  modeChipText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  modeChipTextSelected: { color: colors.accentText },
  rowGroup: { gap: 8 },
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
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  reminderName: { fontSize: 14, color: colors.text, flexShrink: 1 },
  // Shrinks and wraps rather than pushing the habit name off the row, since
  // a habit done several times a day lists a time for each.
  reminderTime: {
    fontSize: 14,
    color: colors.textMuted,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  resetBtn: {
    backgroundColor: colors.danger,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  resetBtnDisabled: { opacity: 0.6 },
  versionText: { fontSize: 12, color: colors.textFaint, textAlign: 'center', marginTop: 24 },
  resetBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  });
}
