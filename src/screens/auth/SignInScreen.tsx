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

type Props = RootScreenProps<'SignIn'>;

export default function SignInScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);

  const fieldError = emailTouched ? emailError(email) : null;
  const canSubmit = isValidEmail(email) && password.length > 0 && !submitting;

  const onSubmit = async () => {
    setEmailTouched(true);
    if (!isValidEmail(email)) {
      setError('Enter a valid email address to log in.');
      feedback('error');
      return;
    }
    setError(null);
    setSubmitting(true);
    const { error: signInError } = await signIn(email.trim(), password);
    setSubmitting(false);
    if (signInError) {
      setError(signInError);
      feedback('error');
    }
  };

  return (
    <Screen style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.content}>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Log in to sync your habits.</Text>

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
            onBlur={() => setEmailTouched(true)}
          />
          {fieldError ? <Text style={styles.fieldError}>{fieldError}</Text> : null}
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor={colors.textFaint}
            secureTextEntry
            textContentType="password"
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={onSubmit}
          />

          <Pressable
            style={styles.forgotRow}
            onPress={() => navigation.navigate('ForgotPassword')}>
            <Text style={styles.forgotText}>Forgot password?</Text>
          </Pressable>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            style={[styles.cta, !canSubmit && styles.ctaDisabled]}
            disabled={!canSubmit}
            onPress={onSubmit}>
            {submitting ? (
              <ActivityIndicator color={colors.accentText} />
            ) : (
              <Text style={styles.ctaText}>Log in</Text>
            )}
          </Pressable>

          <Pressable style={styles.linkRow} onPress={() => navigation.replace('SignUp')}>
            <Text style={styles.linkText}>Don't have an account? Sign up</Text>
          </Pressable>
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
  forgotRow: { alignSelf: 'flex-end', paddingVertical: 4 },
  forgotText: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 14, marginTop: 4, marginBottom: 8 },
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
