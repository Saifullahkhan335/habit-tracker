import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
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
import { emailError, isValidEmail } from '../../features/auth/validation';
import { feedback } from '../../features/feedback/feedback';

type Props = RootScreenProps<'ForgotPassword'>;

export default function ForgotPasswordScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { sendPasswordReset } = useAuth();

  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const fieldError = touched ? emailError(email) : null;
  const canSubmit = isValidEmail(email) && !submitting;

  const onSubmit = async () => {
    setTouched(true);
    if (!isValidEmail(email)) {
      setError('Enter a valid email address first.');
      feedback('error');
      return;
    }
    setError(null);
    setSubmitting(true);
    const { error: resetError } = await sendPasswordReset(email);
    setSubmitting(false);
    if (resetError) {
      setError(resetError);
      feedback('error');
      return;
    }
    feedback('success');
    setSent(true);
  };

  return (
    <Screen style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.content}>
          <Text style={styles.title}>Reset your password</Text>
          <Text style={styles.subtitle}>
            We'll email you a link to set a new one.
          </Text>

          {sent ? (
            <>
              <Text style={styles.success}>
                If an account exists for {email.trim()}, a reset link is on its way. Check your
                inbox and spam folder.
              </Text>
              <Pressable style={styles.cta} onPress={() => navigation.replace('SignIn')}>
                <Text style={styles.ctaText}>Back to log in</Text>
              </Pressable>
            </>
          ) : (
            <>
              <TextInput
                style={[styles.input, fieldError && styles.inputInvalid]}
                placeholder="Email"
                placeholderTextColor={colors.textFaint}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                value={email}
                onChangeText={setEmail}
                onBlur={() => setTouched(true)}
                onSubmitEditing={onSubmit}
              />
              {fieldError ? <Text style={styles.fieldError}>{fieldError}</Text> : null}
              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Pressable
                style={[styles.cta, !canSubmit && styles.ctaDisabled]}
                disabled={!canSubmit}
                onPress={onSubmit}>
                {submitting ? (
                  <ActivityIndicator color={colors.accentText} />
                ) : (
                  <Text style={styles.ctaText}>Send reset link</Text>
                )}
              </Pressable>

              <Pressable style={styles.linkRow} onPress={() => navigation.goBack()}>
                <Text style={styles.linkText}>Back to log in</Text>
              </Pressable>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.bg },
    flex: { flex: 1 },
    content: { flex: 1, justifyContent: 'center', padding: 24 },
    title: { fontSize: 28, fontWeight: '700', color: colors.text },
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
    linkRow: { marginTop: 20, alignItems: 'center' },
    linkText: { color: colors.textMuted, fontSize: 14 },
  });
}
