import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { isInCall } from '../../../modules/call-state';

// Tap feedback modelled on Apple's UIFeedbackGenerator vocabulary, where the
// feedback describes *what happened* rather than how strong to buzz:
//
//   UISelectionFeedbackGenerator    -> 'selection'
//   UIImpactFeedbackGenerator       -> 'press' | 'toggleOn' | 'toggleOff'
//   UINotificationFeedbackGenerator -> 'success' | 'warning' | 'error'
//
// Call sites pick the meaning; this file owns how each one feels on each
// platform. Haptics fire in every ringer mode and during calls; sounds only
// when the ringer is on and no call is active (see playSound).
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
      // Sounds follow the phone's ringer: playsInSilentMode false puts iOS
      // in the ambient category, which the mute switch silences, and makes
      // expo-audio skip play() on Android unless the ringer mode is normal.
      // So vibrate/silent mode gets the haptic alone, never a click.
      // mixWithOthers keeps a tap from pausing the user's music.
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(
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
  // The ringer being on doesn't make a click welcome mid-call: it would play
  // into the earpiece over the other person, or on top of a ringtone.
  if (isInCall()) return;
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

const { ImpactFeedbackStyle, NotificationFeedbackType } = Haptics;

// On Android every kind goes through expo-haptics' Vibrator-backed calls
// rather than performAndroidHapticsAsync. The latter is View
// performHapticFeedback, which the OS drops whenever the system "touch
// feedback" setting is off (the default on many devices) and on some OEMs in
// vibrate/silent ringer mode — taps clicked but never buzzed. The Vibrator
// fires in every ringer mode and during calls. Its selection/Light/Soft
// pulse is amplitude 30/255, too faint to feel on many Android motors, so
// the light kinds use Medium there; iOS keeps the Taptic Engine's styles.
const isAndroid = Platform.OS === 'android';
const androidTap = () => Haptics.impactAsync(ImpactFeedbackStyle.Medium);

function playHaptic(kind: FeedbackKind): void {
  const run = (p: Promise<void>) => {
    p.catch(() => {});
  };

  switch (kind) {
    case 'selection':
      run(isAndroid ? androidTap() : Haptics.selectionAsync());
      return;
    case 'press':
      run(isAndroid ? androidTap() : Haptics.impactAsync(ImpactFeedbackStyle.Light));
      return;
    // Rigid reads as a definite mechanical detent, which is what a switch
    // flipping should feel like — Light is too soft to register as a state
    // change rather than a tap.
    case 'toggleOn':
      run(Haptics.impactAsync(ImpactFeedbackStyle.Rigid));
      return;
    case 'toggleOff':
      run(isAndroid ? androidTap() : Haptics.impactAsync(ImpactFeedbackStyle.Soft));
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
