import { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Pressable from '../components/Pressable';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import type { HabitType } from '../types';
import { useApp } from '../state/AppContext';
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
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const finishedRef = useRef(false);

  const toggle = (name: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const canContinue = selected.size >= MIN_SELECTION;

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;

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
    navigation.replace('MainTabs');
  };

  const handleContinue = () => {
    if (!canContinue) return;
    finish();
  };

  const handleSkip = () => finish();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Pick a few habits to start</Text>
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
          disabled={!canContinue}
          style={[styles.cta, !canContinue && styles.ctaDisabled]}>
          <Text style={[styles.ctaText, !canContinue && styles.ctaTextDisabled]}>
            {canContinue
              ? `Start with ${selected.size} habit${selected.size === 1 ? '' : 's'}`
              : `Pick at least ${MIN_SELECTION} to continue`}
          </Text>
        </Pressable>
        <Pressable onPress={handleSkip} style={styles.skipBtn}>
          <Text style={styles.skipText}>Skip for now</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 24, paddingBottom: 12 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 15, color: colors.textMuted, marginTop: 8, lineHeight: 21 },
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
