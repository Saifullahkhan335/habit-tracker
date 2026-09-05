import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

// Tap feedback modelled on Apple's UIFeedbackGenerator vocabulary, where the
// feedback describes *what happened* rather than how strong to buzz:
//
//   UISelectionFeedbackGenerator    -> 'selection'
//   UIImpactFeedbackGenerator       -> 'press' | 'toggleOn' | 'toggleOff'
//   UINotificationFeedbackGenerator -> 'success' | 'warning' | 'error'
//
// Call sites pick the meaning; this file owns how each one feels on each
// platform. Android gets its own dedicated haptic constants rather than the
// generic Vibrator fallback expo-haptics would otherwise use, which is the
// difference between a considered tick and a buzz.
//
// Deliberately module-level rather than a hook: every Pressable in the app
// calls into here, and a context read in each one would re-render whole
// lists whenever a preference changes. FeedbackContext owns the persisted
// preferences and mirrors them in.

export type FeedbackKind =
  | 'selection'
  | 'press'
  | 'toggleOn'
  | 'toggleOff'
  | 'success'
  | 'warning'
  | 'error'
  | 'celebrate';

let hapticsEnabled = true;
let soundEnabled = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = enabled;
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
  // Loading players is what costs; only pay it once sound is actually on.
  if (enabled) {
    preloadSound('press');
    preloadSound('selection');
  }
}

// --- sound -----------------------------------------------------------------

// require() must take a literal, so the asset map is spelled out rather than
// built from the kind at call time.
const SOUND_SOURCES: Record<FeedbackKind, number> = {
  selection: require('../../../assets/sounds/tick.wav'),
  press: require('../../../assets/sounds/tap.wav'),
  toggleOn: require('../../../assets/sounds/toggle-on.wav'),
  toggleOff: require('../../../assets/sounds/toggle-off.wav'),
  success: require('../../../assets/sounds/success.wav'),
  warning: require('../../../assets/sounds/error.wav'),
  error: require('../../../assets/sounds/error.wav'),
  celebrate: require('../../../assets/sounds/celebrate.wav'),
};

// A selection tick fires on every tab switch, so it sits well under the
// louder one-off outcome sounds.
const SOUND_VOLUME: Record<FeedbackKind, number> = {
  selection: 0.3,
  press: 0.4,
  toggleOn: 0.4,
  toggleOff: 0.4,
  success: 0.5,
  warning: 0.5,
  error: 0.5,
  celebrate: 0.55,
};

const players = new Map<FeedbackKind, AudioPlayer | null>();
let audioModeSet = false;

function preloadSound(kind: FeedbackKind): AudioPlayer | null {
  const cached = players.get(kind);
  if (cached !== undefined) return cached;

  let created: AudioPlayer | null = null;
  try {
    created = createAudioPlayer(SOUND_SOURCES[kind]);
    created.volume = SOUND_VOLUME[kind];
    if (!audioModeSet) {
      audioModeSet = true;
      // Without this a tap is silent on an iPhone with the ringer switch
      // off, and mixWithOthers keeps it from pausing the user's music.
      setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(
        () => {}
      );
    }
  } catch {
    // A missing or undecodable asset must never take a tap handler down
    // with it — cache the failure and degrade to haptics-only.
    created = null;
  }
  players.set(kind, created);
  return created;
}

function playSound(kind: FeedbackKind): void {
  const p = preloadSound(kind);
  if (!p) return;
  try {
    // Rewind first so rapid taps retrigger instead of being swallowed while
    // the previous one is still playing out. seekTo is async on native and
    // isn't awaited — the race is inaudible at these lengths, and awaiting
    // would add latency to the one thing that has to feel instant — but its
    // promise still needs a catch or a rejection escapes this try block.
    void Promise.resolve(p.seekTo(0)).catch(() => {});
    p.play();
  } catch {
    // Ignore — feedback is never worth breaking an interaction over.
  }
}

// --- haptics ---------------------------------------------------------------

const { ImpactFeedbackStyle, NotificationFeedbackType, AndroidHaptics } = Haptics;

function playHaptic(kind: FeedbackKind): void {
  const run = (p: Promise<void>) => {
    p.catch(() => {});
  };

  if (Platform.OS === 'android') {
    // Android's named haptic constants are tuned per-device by the OEM and
    // feel far closer to their iOS counterparts than a raw vibration would.
    const androidType: Record<FeedbackKind, Haptics.AndroidHaptics> = {
      selection: AndroidHaptics.Segment_Tick,
      press: AndroidHaptics.Keyboard_Tap,
      toggleOn: AndroidHaptics.Toggle_On,
      toggleOff: AndroidHaptics.Toggle_Off,
      success: AndroidHaptics.Confirm,
      warning: AndroidHaptics.Long_Press,
      error: AndroidHaptics.Reject,
      celebrate: AndroidHaptics.Confirm,
    };
    run(Haptics.performAndroidHapticsAsync(androidType[kind]));
    return;
  }

  switch (kind) {
    case 'selection':
      run(Haptics.selectionAsync());
      return;
    case 'press':
      run(Haptics.impactAsync(ImpactFeedbackStyle.Light));
      return;
    // Rigid reads as a definite mechanical detent, which is what a switch
    // flipping should feel like — Light is too soft to register as a state
    // change rather than a tap.
    case 'toggleOn':
      run(Haptics.impactAsync(ImpactFeedbackStyle.Rigid));
      return;
    case 'toggleOff':
      run(Haptics.impactAsync(ImpactFeedbackStyle.Soft));
      return;
    case 'success':
      run(Haptics.notificationAsync(NotificationFeedbackType.Success));
      return;
    case 'warning':
      run(Haptics.notificationAsync(NotificationFeedbackType.Warning));
      return;
    case 'error':
      run(Haptics.notificationAsync(NotificationFeedbackType.Error));
      return;
    case 'celebrate':
      // A success tap followed by two heavier beats — the pattern Apple uses
      // for a completed multi-step task, rather than one undifferentiated
      // buzz.
      run(Haptics.notificationAsync(NotificationFeedbackType.Success));
      setTimeout(() => run(Haptics.impactAsync(ImpactFeedbackStyle.Heavy)), 150);
      setTimeout(() => run(Haptics.impactAsync(ImpactFeedbackStyle.Heavy)), 300);
      return;
  }
}

/** Fire the haptic and sound for a semantic interaction. */
export function feedback(kind: FeedbackKind): void {
  if (hapticsEnabled) playHaptic(kind);
  if (soundEnabled) playSound(kind);
}

/** Default feedback for a tap; see src/components/Pressable.tsx. */
export function tapFeedback(kind: FeedbackKind = 'press'): void {
  feedback(kind);
}
