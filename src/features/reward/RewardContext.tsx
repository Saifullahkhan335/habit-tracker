import { createContext, useCallback, useContext, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { playChime } from './sound';
import RewardOverlay, { type RewardOverlayHandle } from './RewardOverlay';

export type CelebrationKind = 'habit' | 'challenge';

type RewardContextValue = {
  celebrate: (kind: CelebrationKind) => void;
};

const RewardContext = createContext<RewardContextValue | null>(null);

export function RewardProvider({ children }: { children: ReactNode }) {
  const overlayRef = useRef<RewardOverlayHandle>(null);

  const celebrate = useCallback((kind: CelebrationKind) => {
    // playChime now fires the haptic and the sound together through the
    // shared feedback vocabulary — doing the haptics here as well would
    // double every buzz.
    playChime(kind);
    overlayRef.current?.play(kind);
  }, []);

  return (
    <RewardContext.Provider value={{ celebrate }}>
      <View style={styles.fill}>
        {children}
        <RewardOverlay ref={overlayRef} />
      </View>
    </RewardContext.Provider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});

export function useReward(): RewardContextValue {
  const ctx = useContext(RewardContext);
  if (!ctx) throw new Error('useReward must be used within a RewardProvider');
  return ctx;
}
