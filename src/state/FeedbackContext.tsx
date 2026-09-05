import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { storage } from '../storage/storage';
import { setHapticsEnabled, setSoundEnabled } from '../features/feedback/feedback';

// Tap feedback is a per-device preference (like theme), not per-account, so
// it lives in local storage rather than the synced Settings in AppContext —
// sync.ts maps Settings to fixed user_settings columns, and a field with no
// column there would fail the upsert.

const HAPTICS_KEY = 'feedback-haptics';
const SOUND_KEY = 'feedback-sound';

type FeedbackContextValue = {
  haptics: boolean;
  sound: boolean;
  setHaptics: (enabled: boolean) => void;
  setSound: (enabled: boolean) => void;
};

const FeedbackContext = createContext<FeedbackContextValue | undefined>(undefined);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [haptics, setHapticsState] = useState(true);
  const [sound, setSoundState] = useState(true);

  useEffect(() => {
    Promise.all([storage.getItem(HAPTICS_KEY), storage.getItem(SOUND_KEY)])
      .then(([storedHaptics, storedSound]) => {
        const h = storedHaptics !== 'off';
        const s = storedSound !== 'off';
        setHapticsState(h);
        setSoundState(s);
        setHapticsEnabled(h);
        setSoundEnabled(s);
      })
      .catch(() => {});
  }, []);

  const setHaptics = (enabled: boolean) => {
    setHapticsState(enabled);
    setHapticsEnabled(enabled);
    storage.setItem(HAPTICS_KEY, enabled ? 'on' : 'off').catch(() => {});
  };

  const setSound = (enabled: boolean) => {
    setSoundState(enabled);
    setSoundEnabled(enabled);
    storage.setItem(SOUND_KEY, enabled ? 'on' : 'off').catch(() => {});
  };

  const value = useMemo<FeedbackContextValue>(
    () => ({ haptics, sound, setHaptics, setSound }),
    [haptics, sound]
  );

  return <FeedbackContext.Provider value={value}>{children}</FeedbackContext.Provider>;
}

export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used within a FeedbackProvider');
  return ctx;
}
