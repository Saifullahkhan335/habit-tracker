export type ChimeKind = 'habit' | 'challenge';

// No bundled audio asset yet — drop a file at assets/sounds/chime.mp3 and
// assets/sounds/fanfare.mp3, then load/play them here via expo-audio's
// useAudioPlayer to turn this on.
export function playChime(_kind: ChimeKind): void {}
