import { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Screen from '../components/Screen';
import Ionicons from '@react-native-vector-icons/ionicons';
import Avatar from '../components/Avatar';
import ConfirmModal from '../components/ConfirmModal';
import NavChevron from '../components/NavChevron';
import Pressable from '../components/Pressable';
import StatsRow from '../components/StatsRow';
import type { RootScreenProps } from '../navigation/types';
import { useApp } from '../state/AppContext';
import { useAuth } from '../features/auth/AuthContext';
import { pickAndUploadAvatar, removeAvatar } from '../features/profile/avatarUpload';
import { feedback } from '../features/feedback/feedback';
import {
  overall30dAvgPercent,
  overallCurrentStreak,
  overallLongestStreak,
} from '../features/habits/habitLogic';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

type Props = RootScreenProps<'Profile'>;

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// Hand-rolled rather than toLocaleDateString: Intl isn't guaranteed on every
// Hermes build, and this keeps the format identical across web and native.
function formatDate(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function formatDateTime(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const hours = d.getHours();
  const period = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${formatDate(iso)} at ${hour12}:${String(d.getMinutes()).padStart(2, '0')} ${period}`;
}

type DetailRowProps = { label: string; value: string; styles: Styles; last?: boolean };

function DetailRow({ label, value, styles, last }: DetailRowProps) {
  return (
    <View style={[styles.detailRow, last && styles.detailRowLast]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={1} ellipsizeMode="middle">
        {value}
      </Text>
    </View>
  );
}

export default function ProfileScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { state } = useApp();
  const { session, signOut, updateProfile } = useAuth();

  const user = session?.user;
  const email = user?.email ?? '';
  const name = (user?.user_metadata?.full_name as string | undefined) ?? '';
  const provider = (user?.app_metadata?.provider as string | undefined) ?? 'email';
  const verified = Boolean(user?.email_confirmed_at);
  const avatarUrl = (user?.user_metadata?.avatar_url as string | undefined) ?? null;

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(name);
  const [savingName, setSavingName] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [busyPhoto, setBusyPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const { habits, logs, challenges } = state;
  const activeHabits = habits.filter((h) => !h.archived);
  const totalCheckIns = logs.reduce((sum, l) => sum + l.count, 0);
  const daysTracked = new Set(logs.filter((l) => l.count > 0).map((l) => l.date)).size;
  const completedChallenges = challenges.filter((c) => c.status === 'completed').length;

  const startEditingName = () => {
    setNameDraft(name);
    setSaveError(null);
    setEditingName(true);
  };

  const saveName = async () => {
    const trimmed = nameDraft.trim();
    if (!trimmed || trimmed === name) {
      setEditingName(false);
      return;
    }
    setSavingName(true);
    const { error } = await updateProfile({ fullName: trimmed });
    setSavingName(false);
    if (error) {
      setSaveError(error);
      feedback('error');
      return;
    }
    feedback('success');
    setEditingName(false);
  };

  const changePhoto = async () => {
    if (!user) return;
    setPhotoError(null);
    setBusyPhoto(true);
    try {
      const result = await pickAndUploadAvatar(user.id);
      if (result.status === 'cancelled') return;
      if (result.status === 'error') {
        setPhotoError(result.message);
        feedback('error');
        return;
      }
      const { error } = await updateProfile({ avatarUrl: result.url });
      if (error) {
        setPhotoError(error);
        feedback('error');
        return;
      }
      feedback('success');
    } finally {
      setBusyPhoto(false);
    }
  };

  const clearPhoto = async () => {
    if (!user) return;
    setPhotoError(null);
    setBusyPhoto(true);
    try {
      // Clear the reference first: if the object delete fails, the user
      // still sees their picture gone rather than a broken image pointing
      // at a file that may or may not exist.
      const { error } = await updateProfile({ avatarUrl: null });
      if (error) {
        setPhotoError(error);
        return;
      }
      await removeAvatar(user.id);
    } finally {
      setBusyPhoto(false);
    }
  };

  return (
    <Screen style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Pressable onPress={changePhoto} disabled={busyPhoto} style={styles.avatarWrap}>
            <Avatar name={name} email={email} uri={avatarUrl} size={88} />
            <View style={styles.avatarBadge}>
              {busyPhoto ? (
                <ActivityIndicator size="small" color={colors.accentText} />
              ) : (
                <Ionicons name="camera" size={15} color={colors.accentText} />
              )}
            </View>
          </Pressable>
          <View style={styles.photoActions}>
            <Pressable onPress={changePhoto} disabled={busyPhoto}>
              <Text style={styles.photoAction}>
                {avatarUrl ? 'Change photo' : 'Add a photo'}
              </Text>
            </Pressable>
            {avatarUrl ? (
              <>
                <Text style={styles.photoActionSep}>·</Text>
                <Pressable onPress={clearPhoto} disabled={busyPhoto}>
                  <Text style={styles.photoActionDanger}>Remove</Text>
                </Pressable>
              </>
            ) : null}
          </View>
          {photoError ? <Text style={styles.error}>{photoError}</Text> : null}
          {editingName ? (
            <View style={styles.nameEditRow}>
              <TextInput
                style={styles.nameInput}
                value={nameDraft}
                onChangeText={setNameDraft}
                placeholder="Your name"
                placeholderTextColor={colors.textFaint}
                autoFocus
                autoCapitalize="words"
                onSubmitEditing={saveName}
                editable={!savingName}
              />
              <Pressable onPress={saveName} disabled={savingName} style={styles.nameSaveBtn}>
                <Text style={styles.nameSaveText}>{savingName ? '…' : 'Save'}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={startEditingName} style={styles.nameRow}>
              <Text style={styles.heroName}>{name || 'Add your name'}</Text>
              <Text style={styles.editHint}>{name ? 'Edit' : 'Add'}</Text>
            </Pressable>
          )}
          <Text style={styles.heroEmail}>{email}</Text>
          {saveError ? <Text style={styles.error}>{saveError}</Text> : null}
        </View>

        <Text style={styles.sectionLabel}>Your progress</Text>
        <StatsRow
          streak={overallCurrentStreak(habits, logs)}
          best={overallLongestStreak(habits, logs)}
          avgPercent={overall30dAvgPercent(habits, logs)}
        />
        <View style={styles.card}>
          <DetailRow label="Active habits" value={String(activeHabits.length)} styles={styles} />
          <DetailRow label="Days tracked" value={String(daysTracked)} styles={styles} />
          <DetailRow label="Total check-ins" value={String(totalCheckIns)} styles={styles} />
          <DetailRow
            label="Challenges completed"
            value={String(completedChallenges)}
            styles={styles}
            last
          />
        </View>

        <Text style={styles.sectionLabel}>Account</Text>
        <View style={styles.card}>
          <DetailRow label="Name" value={name || 'Not set'} styles={styles} />
          <DetailRow label="Email" value={email || '—'} styles={styles} />
          <DetailRow
            label="Email status"
            value={verified ? '✅ Verified' : '⚠️ Unverified'}
            styles={styles}
          />
          <DetailRow label="Signed in with" value={provider} styles={styles} />
          <DetailRow label="Member since" value={formatDate(user?.created_at)} styles={styles} />
          <DetailRow
            label="Last sign-in"
            value={formatDateTime(user?.last_sign_in_at)}
            styles={styles}
            last
          />
        </View>

        <Text style={styles.sectionLabel}>Security</Text>
        <Pressable style={styles.linkRow} onPress={() => navigation.navigate('ChangePassword')}>
          <Ionicons
            name="lock-closed-outline"
            size={20}
            color={colors.textMuted}
            style={styles.linkIcon}
          />
          <Text style={styles.linkText}>Change password</Text>
          <NavChevron />
        </Pressable>

        <Text style={styles.sectionLabel}>Preferences</Text>
        <Pressable style={styles.linkRow} onPress={() => navigation.navigate('Settings')}>
          <Ionicons
            name="settings-outline"
            size={20}
            color={colors.textMuted}
            style={styles.linkIcon}
          />
          <Text style={styles.linkText}>Settings & notifications</Text>
          <NavChevron />
        </Pressable>

        <Pressable style={styles.signOutBtn} onPress={() => setConfirmingSignOut(true)}>
          <Text style={styles.signOutText}>Log out</Text>
        </Pressable>
      </ScrollView>

      <ConfirmModal
        visible={confirmingSignOut}
        title="Log out?"
        message="Your habits stay synced to this account — log back in any time to pick up where you left off."
        confirmLabel="Log out"
        destructive
        onConfirm={() => {
          setConfirmingSignOut(false);
          signOut();
        }}
        onCancel={() => setConfirmingSignOut(false)}
      />
    </Screen>
  );
}

type Styles = ReturnType<typeof createStyles>;

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.bg },
    content: { padding: 20, paddingBottom: 40 },
    hero: { alignItems: 'center', paddingVertical: 12 },
    avatarWrap: { position: 'relative' },
    avatarBadge: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.accent,
      borderWidth: 2,
      borderColor: colors.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    photoActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
    photoAction: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
    photoActionSep: { fontSize: 13, color: colors.textFaint },
    photoActionDanger: { fontSize: 13, fontWeight: '600', color: colors.danger },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
    heroName: { fontSize: 20, fontWeight: '700', color: colors.text },
    editHint: { fontSize: 12, fontWeight: '600', color: colors.textFaint },
    heroEmail: { fontSize: 14, color: colors.textMuted, marginTop: 4 },
    error: { fontSize: 13, color: colors.danger, marginTop: 8, textAlign: 'center' },
    nameEditRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 12,
      alignSelf: 'stretch',
    },
    nameInput: {
      flex: 1,
      fontSize: 18,
      fontWeight: '700',
      color: colors.text,
      borderBottomWidth: 1,
      borderBottomColor: colors.accent,
      paddingVertical: 2,
      textAlign: 'center',
    },
    nameSaveBtn: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: colors.accent,
    },
    nameSaveText: { color: colors.accentText, fontSize: 13, fontWeight: '700' },
    sectionLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textMuted,
      marginTop: 24,
      marginBottom: 10,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 16,
      marginTop: 10,
    },
    detailRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 16,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    detailRowLast: { borderBottomWidth: 0 },
    detailLabel: { fontSize: 14, color: colors.textMuted },
    detailValue: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: colors.text },
    linkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
    },
    linkIcon: { marginRight: 12 },
    linkText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
    signOutBtn: {
      marginTop: 24,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 14,
      alignItems: 'center',
    },
    signOutText: { color: colors.danger, fontWeight: '700', fontSize: 14 },
  });
}
