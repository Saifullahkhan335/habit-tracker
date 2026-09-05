import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Screen from '../../components/Screen';
import Pressable from '../../components/Pressable';
import type { RootScreenProps } from '../../navigation/types';
import { useTheme } from '../../state/ThemeContext';
import type { ThemeColors } from '../../theme';
import { useAuth } from '../../features/auth/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  MIN_PASSWORD_LENGTH,
  confirmPasswordError,
  passwordError,
} from '../../features/auth/validation';
import { feedback } from '../../features/feedback/feedback';

type Props = RootScreenProps<'ChangePassword'>;

export default function ChangePasswordScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { session, recoveringPassword, changePassword } = useAuth();

  // Arriving from a reset email means ownership of the mailbox is already
  // proven, so there's no current password to ask for — and the user
  // typically can't supply one, since forgetting it is why they're here.
  const isRecovery = recoveringPassword;
  const email = session?.user.email ?? '';

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const nextError = passwordError(next);
  const confirmError = confirmPasswordError(next, confirm);

  const canSubmit =
    next.length >= MIN_PASSWORD_LENGTH &&
    next === confirm &&
    (isRecovery || current.length > 0) &&
    !submitting;

  const onSubmit = async () => {
    setError(null);

    if (!isRecovery && next === current) {
      setError('That is already your password. Pick a different one.');
      feedback('error');
      return;
    }

    setSubmitting(true);

    // Supabase's updateUser() doesn't ask for the existing password, so on
    // its own an unlocked phone would be enough to lock the real owner out.
    // Re-authenticating first closes that hole. Skipped during recovery,
    // where the emailed link is the proof instead.
    if (!isRecovery) {
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email,
        password: current,
      });
      if (reauthError) {
        setSubmitting(false);
        setError('That current password is incorrect.');
        feedback('error');
        return;
      }
    }

    const { error: changeError } = await changePassword(next);
    setSubmitting(false);
    if (changeError) {
      setError(changeError);
      feedback('error');
      return;
    }
    feedback('success');
    setDone(true);
  };

  return (
    <Screen style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>
            {isRecovery ? 'Set a new password' : 'Change password'}
          </Text>
          <Text style={styles.subtitle}>
            {isRecovery
              ? 'Choose a new password for your account.'
              : `Update the password for ${email}.`}
          </Text>

          {done ? (
            <>
              <Text style={styles.success}>
                Your password has been updated. You'll use it the next time you log in.
              </Text>
              <Pressable
                style={styles.cta}
                onPress={() => (isRecovery ? null : navigation.goBack())}
                disabled={isRecovery}>
                <Text style={styles.ctaText}>
                  {isRecovery ? 'All set' : 'Done'}
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              {!isRecovery && (
                <TextInput
                  style={styles.input}
                  placeholder="Current password"
                  placeholderTextColor={colors.textFaint}
                  secureTextEntry
                  textContentType="password"
                  value={current}
                  onChangeText={setCurrent}
                />
              )}

              <TextInput
                style={[styles.input, nextError && styles.inputInvalid]}
                placeholder={`New password (min. ${MIN_PASSWORD_LENGTH} characters)`}
                placeholderTextColor={colors.textFaint}
                secureTextEntry
                textContentType="newPassword"
                value={next}
                onChangeText={setNext}
              />
              {nextError ? <Text style={styles.fieldError}>{nextError}</Text> : null}

              <TextInput
                style={[styles.input, confirmError && styles.inputInvalid]}
                placeholder="Confirm new password"
                placeholderTextColor={colors.textFaint}
                secureTextEntry
                textContentType="newPassword"
                value={confirm}
                onChangeText={setConfirm}
                onSubmitEditing={onSubmit}
              />
              {confirmError ? <Text style={styles.fieldError}>{confirmError}</Text> : null}

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Pressable
                style={[styles.cta, !canSubmit && styles.ctaDisabled]}
                disabled={!canSubmit}
                onPress={onSubmit}>
                {submitting ? (
                  <ActivityIndicator color={colors.accentText} />
                ) : (
                  <Text style={styles.ctaText}>Update password</Text>
                )}
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.bg },
    flex: { flex: 1 },
    content: { padding: 24, paddingTop: 32 },
    title: { fontSize: 26, fontWeight: '700', color: colors.text },
    subtitle: { fontSize: 15, color: colors.textMuted, marginTop: 8, marginBottom: 24 },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontSize: 16,
      color: colors.text,
      marginBottom: 12,
    },
    inputInvalid: { borderColor: colors.danger },
    fieldError: { color: colors.danger, fontSize: 13, marginTop: -6, marginBottom: 10 },
    error: { color: colors.danger, fontSize: 14, marginTop: 4, marginBottom: 8 },
    success: {
      color: colors.success,
      backgroundColor: colors.successBg,
      borderWidth: 1,
      borderColor: colors.successBorder,
      borderRadius: 12,
      padding: 16,
      fontSize: 15,
      lineHeight: 21,
      marginBottom: 16,
    },
    cta: {
      backgroundColor: colors.accent,
      borderRadius: 12,
      paddingVertical: 16,
      alignItems: 'center',
      marginTop: 8,
    },
    ctaDisabled: { opacity: 0.5 },
    ctaText: { color: colors.accentText, fontSize: 16, fontWeight: '700' },
  });
}
