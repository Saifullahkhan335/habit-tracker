import { feedback } from '../feedback/feedback';

export type ChimeKind = 'habit' | 'challenge';

// Completing a habit is a task-succeeded notification; finishing a whole
// challenge is the bigger arpeggio with the multi-beat haptic behind it.
// Both route through the shared feedback vocabulary so they honour the same
// sound/haptic preferences as every other cue in the app.
export function playChime(kind: ChimeKind): void {
  feedback(kind === 'challenge' ? 'celebrate' : 'success');
}
