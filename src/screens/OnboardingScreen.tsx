import { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Screen from '../components/Screen';
import Pressable from '../components/Pressable';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import type { HabitType } from '../types';
import { useApp } from '../state/AppContext';
import { useAuth } from '../features/auth/AuthContext';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

const MIN_SELECTION = 3;

type Preset = { emoji: string; name: string; type: HabitType; targetCount: number };

const PRESETS: Preset[] = [
  { emoji: '💧', name: 'Drink water', type: 'count', targetCount: 8 },
  { emoji: '🏃', name: 'Exercise', type: 'binary', targetCount: 1 },
  { emoji: '📖', name: 'Read', type: 'binary', targetCount: 1 },
  { emoji: '🧘', name: 'Meditate', type: 'binary', targetCount: 1 },
  { emoji: '😴', name: 'Sleep 8 hours', type: 'binary', targetCount: 1 },
  { emoji: '✍️', name: 'Journal', type: 'binary', targetCount: 1 },
  { emoji: '🥗', name: 'Eat a veggie', type: 'binary', targetCount: 1 },
  { emoji: '💊', name: 'Take vitamins', type: 'binary', targetCount: 1 },
  { emoji: '🚭', name: 'No smoking', type: 'binary', targetCount: 1 },
  { emoji: '🎯', name: 'Deep work block', type: 'binary', targetCount: 1 },
];

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

export default function OnboardingScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { addHabit, startChallenge, completeOnboarding } = useApp();
  const { session, updateProfile } = useAuth();

  // Sign-up already asked for a name, so start from that rather than making
  // someone type it twice. It can still be empty here — accounts created
  // before that field existed, or a confirmation-gated sign-up whose
  // metadata hasn't landed yet.
  const existingName = (session?.user.user_metadata?.full_name as string | undefined) ?? '';
  const [name, setName] = useState(existingName);
  const [nameTouched, setNameTouched] = useState(false);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const finishedRef = useRef(false);

  const trimmedName = name.trim();
  const nameMissing = trimmedName.length === 0;
  const nameError = nameTouched && nameMissing ? 'Enter a name to continue.' : null;

  const toggle = (name: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const enoughHabits = selected.size >= MIN_SELECTION;
  const canContinue = enoughHabits && !nameMissing && !saving;

  const ctaLabel = () => {
    if (saving) return 'Setting up…';
    if (nameMissing) return 'Add your name to continue';
    if (!enoughHabits) return `Pick at least ${MIN_SELECTION} to continue`;
    return `Start with ${selected.size} habit${selected.size === 1 ? '' : 's'}`;
  };

  const finish = async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setSaving(true);

    // Awaited rather than fire-and-forget, so a failed write can't silently
    // drop the name on the way to the habits list. Skipping still saves a
    // name if one was typed, rather than throwing that work away.
    if (trimmedName && trimmedName !== existingName) {
      const { error } = await updateProfile({ fullName: trimmedName });
      if (error) {
        // Not worth trapping someone in onboarding over — the name is
        // editable from Profile, and the habits below still get created.
        console.warn('[onboarding] failed to save name:', error);
      }
    }

    const chosen = PRESETS.filter((p) => selected.has(p.name));
    let firstHabitId: string | null = null;
    for (const preset of chosen) {
      const habit = addHabit({
        name: preset.name,
        emoji: preset.emoji,
        type: preset.type,
        targetCount: preset.targetCount,
        reminderTime: null,
      });
      if (!firstHabitId) firstHabitId = habit.id;
    }
    if (firstHabitId) startChallenge([firstHabitId], 3);

    completeOnboarding();
    setSaving(false);
    navigation.replace('MainTabs');
  };

  const handleContinue = () => {
    if (nameMissing) {
      setNameTouched(true);
      return;
    }
    if (!canContinue) return;
    finish();
  };

  const handleSkip = () => finish();

  return (
    <Screen style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>First, what should we call you?</Text>
          <Text style={styles.subtitle}>
            We'll show this on your profile. You can change it anytime.
          </Text>

          <TextInput
            style={[styles.nameInput, nameError && styles.nameInputInvalid]}
            placeholder="Your name"
            placeholderTextColor={colors.textFaint}
            autoCapitalize="words"
            autoCorrect={false}
            textContentType="name"
            returnKeyType="done"
            value={name}
            onChangeText={setName}
            onBlur={() => setNameTouched(true)}
            editable={!saving}
          />
          {nameError ? <Text style={styles.nameError}>{nameError}</Text> : null}

          <Text style={styles.sectionTitle}>Now pick a few habits to start</Text>
          <Text style={styles.subtitle}>
            Choose at least {MIN_SELECTION} — you can add, edit, or remove habits anytime from the
            Manage tab.
          </Text>

          <View style={styles.grid}>
            {PRESETS.map((preset) => {
              const isSelected = selected.has(preset.name);
              return (
                <Pressable
                  key={preset.name}
                  onPress={() => toggle(preset.name)}
                  style={[styles.card, isSelected && styles.cardSelected]}>
                  <Text style={styles.cardEmoji}>{preset.emoji}</Text>
                  <Text style={styles.cardName}>{preset.name}</Text>
                  {isSelected && (
                    <View style={styles.checkBadge}>
                      <Text style={styles.checkBadgeText}>✓</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={handleContinue}
            // Left tappable while the name is missing so it can explain what's
            // wrong; a dead button gives no clue which field it's waiting on.
            disabled={saving || (!canContinue && !nameMissing)}
            style={[styles.cta, !canContinue && styles.ctaDisabled]}>
            <Text style={[styles.ctaText, !canContinue && styles.ctaTextDisabled]}>{ctaLabel()}</Text>
          </Pressable>
          <Pressable onPress={handleSkip} disabled={saving} style={styles.skipBtn}>
            <Text style={styles.skipText}>Skip for now</Text>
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
  content: { padding: 24, paddingBottom: 12 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  sectionTitle: { fontSize: 22, fontWeight: '700', color: colors.text, marginTop: 32 },
  subtitle: { fontSize: 15, color: colors.textMuted, marginTop: 8, lineHeight: 21 },
  nameInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.text,
    marginTop: 16,
  },
  nameInputInvalid: { borderColor: colors.danger },
  nameError: { color: colors.danger, fontSize: 13, marginTop: 6 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 24,
  },
  card: {
    width: '47%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingVertical: 20,
    alignItems: 'center',
    position: 'relative',
  },
  cardSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.chipBg,
  },
  cardEmoji: { fontSize: 30, marginBottom: 8 },
  cardName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
  },
  checkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBadgeText: { color: colors.accentText, fontSize: 12, fontWeight: '700' },
  footer: { padding: 20, paddingTop: 8 },
  cta: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaDisabled: { backgroundColor: colors.border },
  ctaText: { color: colors.accentText, fontSize: 16, fontWeight: '700' },
  ctaTextDisabled: { color: colors.textMuted },
  skipBtn: { marginTop: 12, alignItems: 'center', paddingVertical: 8 },
  skipText: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
  });
}
