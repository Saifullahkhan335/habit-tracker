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
import { SafeAreaView } from 'react-native-safe-area-context';
import Pressable from '../../components/Pressable';
import type { RootScreenProps } from '../../navigation/types';
import { useTheme } from '../../state/ThemeContext';
import type { ThemeColors } from '../../theme';
import { useAuth } from '../../features/auth/AuthContext';

type Props = RootScreenProps<'SignUp'>;

export default function SignUpScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Supabase projects can require email confirmation before a session is
  // issued — if that happens, onAuthStateChange never fires here, so this
  // screen has to tell the user to go check their inbox itself.
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);

  const canSubmit = name.trim().length > 0 && email.trim().length > 0 && password.length >= 6 && !submitting;

  const onSubmit = async () => {
    setError(null);
    setSubmitting(true);
    const { error: signUpError } = await signUp(email.trim(), password, name.trim());
    setSubmitting(false);
    if (signUpError) {
      setError(signUpError);
      return;
    }
    setAwaitingConfirmation(true);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.content}>
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>Your habits sync across every device you log into.</Text>

          {awaitingConfirmation ? (
            <Text style={styles.success}>
              Check your email to confirm your account, then log in.
            </Text>
          ) : (
            <>
              <TextInput
                style={styles.input}
                placeholder="Full name"
                placeholderTextColor={colors.textFaint}
                autoCapitalize="words"
                textContentType="name"
                value={name}
                onChangeText={setName}
              />
              <TextInput
                style={styles.input}
                placeholder="Email"
                placeholderTextColor={colors.textFaint}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                value={email}
                onChangeText={setEmail}
              />
              <TextInput
                style={styles.input}
                placeholder="Password (min. 6 characters)"
                placeholderTextColor={colors.textFaint}
                secureTextEntry
                textContentType="newPassword"
                value={password}
                onChangeText={setPassword}
              />

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Pressable
                style={[styles.cta, !canSubmit && styles.ctaDisabled]}
                disabled={!canSubmit}
                onPress={onSubmit}>
                {submitting ? (
                  <ActivityIndicator color={colors.accentText} />
                ) : (
                  <Text style={styles.ctaText}>Sign up</Text>
                )}
              </Pressable>
            </>
          )}

          <Pressable style={styles.linkRow} onPress={() => navigation.replace('SignIn')}>
            <Text style={styles.linkText}>Already have an account? Log in</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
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
