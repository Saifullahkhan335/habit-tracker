import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Pressable from '../components/Pressable';
import type { RootScreenProps } from '../navigation/types';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

const STEPS: { emoji: string; title: string; body: string }[] = [
  {
    emoji: '➕',
    title: 'Create a habit',
    body: 'Pick something once-a-day (like "Read") or multiple-times-a-day (like "Drink water, 4x").',
  },
  {
    emoji: '✅',
    title: 'Track it daily',
    body: "Tap to log it. You'll get a little celebration — animation, haptic, sometimes a sound — every time you hit it.",
  },
  {
    emoji: '🚀',
    title: 'Hit kickstart challenges',
    body: "Right after setup you'll start a 3-day challenge. Finish it without missing a day for a bigger reward.",
  },
  {
    emoji: '🔔',
    title: 'Get reminded',
    body: 'Set a daily notification per habit so the app nudges you at the time that works for you.',
  },
];

type Props = RootScreenProps<'Welcome'>;

export default function WelcomeScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>How this app works</Text>
        <Text style={styles.subtitle}>The whole app in four steps.</Text>

        {STEPS.map((step) => (
          <View key={step.title} style={styles.step}>
            <Text style={styles.stepEmoji}>{step.emoji}</Text>
            <View style={styles.stepBody}>
              <Text style={styles.stepTitle}>{step.title}</Text>
              <Text style={styles.stepText}>{step.body}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <Pressable style={styles.cta} onPress={() => navigation.replace('Onboarding')}>
        <Text style={styles.ctaText}>Let's pick your habits</Text>
      </Pressable>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 24, paddingBottom: 12 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 15, color: colors.textMuted, marginTop: 8, marginBottom: 8 },
  step: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginTop: 14,
  },
  stepEmoji: { fontSize: 28, marginRight: 14 },
  stepBody: { flex: 1 },
  stepTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  stepText: { fontSize: 14, color: colors.textMuted, marginTop: 4, lineHeight: 20 },
  cta: {
    margin: 20,
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaText: { color: colors.accentText, fontSize: 16, fontWeight: '700' },
  });
}
