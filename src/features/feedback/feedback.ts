import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

// The imperative half of tap feedback. Deliberately module-level rather than
// a hook: every Pressable in the app calls tapFeedback(), and a context read
// in each one would re-render whole lists whenever a preference changes.
// FeedbackContext owns the persisted preferences and mirrors them in here.

let hapticsEnabled = true;
let soundEnabled = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = enabled;
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
  // Loading the player is what pays the cost, so only do it once someone
  // actually turns the sound on.
  if (enabled) getPlayer();
}

let player: AudioPlayer | null = null;
let playerFailed = false;

function getPlayer(): AudioPlayer | null {
  if (player || playerFailed) return player;
  try {
    player = createAudioPlayer(require('../../../assets/sounds/tap.wav'));
    player.volume = 0.4;
    // Without this a tap is silent on an iPhone with the ringer switch off,
    // and mixWithOthers keeps it from pausing the user's music.
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(
      () => {}
    );
  } catch {
    // A missing/undecodable asset must never take a tap handler down with
    // it — degrade to haptics-only for the rest of the session.
    playerFailed = true;
  }
  return player;
}

function playTapSound(): void {
  const p = getPlayer();
  if (!p) return;
  try {
    // Rewind first so rapid taps retrigger instead of being swallowed while
    // the previous one is still playing out. seekTo is async on native and
    // isn't awaited — at 38ms the race is inaudible, and awaiting it would
    // add latency to the one thing that has to feel instant — but its
    // promise still needs a catch or a rejection escapes this try block.
    void Promise.resolve(p.seekTo(0)).catch(() => {});
    p.play();
  } catch {
    // Ignore — feedback is never worth breaking an interaction over.
  }
}

// Called by src/components/Pressable.tsx on every tap in the app.
export function tapFeedback(): void {
  if (hapticsEnabled) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }
  if (soundEnabled) playTapSound();
}
