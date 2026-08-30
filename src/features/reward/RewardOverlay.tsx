import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import type { CelebrationKind } from './RewardContext';

export type RewardOverlayHandle = {
  play: (kind: CelebrationKind) => void;
};

const HABIT_PARTICLES = ['✨', '⭐️', '🔥', '💪', '✅'];
const CHALLENGE_PARTICLES = ['🎉', '🏆', '🎊', '⭐️', '✨', '🔥'];

type Particle = {
  key: number;
  emoji: string;
  angle: number;
  distance: number;
  anim: Animated.Value;
};

let particleSeq = 0;

const RewardOverlay = forwardRef<RewardOverlayHandle>((_props, ref) => {
  const [active, setActive] = useState<CelebrationKind | null>(null);
  const [particles, setParticles] = useState<Particle[]>([]);
  const burstScale = useRef(new Animated.Value(0)).current;
  const burstOpacity = useRef(new Animated.Value(0)).current;

  useImperativeHandle(ref, () => ({
    play(kind: CelebrationKind) {
      setActive(kind);
      const emojiSet = kind === 'challenge' ? CHALLENGE_PARTICLES : HABIT_PARTICLES;
      const count = kind === 'challenge' ? 14 : 8;
      const nextParticles: Particle[] = Array.from({ length: count }).map((_, i) => ({
        key: particleSeq++,
        emoji: emojiSet[i % emojiSet.length],
        angle: (Math.PI * 2 * i) / count + Math.random() * 0.4,
        distance: 90 + Math.random() * 70,
        anim: new Animated.Value(0),
      }));
      setParticles(nextParticles);

      burstScale.setValue(0);
      burstOpacity.setValue(1);

      Animated.sequence([
        Animated.parallel([
          Animated.spring(burstScale, { toValue: 1, friction: 4, useNativeDriver: true }),
        ]),
        Animated.delay(kind === 'challenge' ? 500 : 250),
        Animated.timing(burstOpacity, {
          toValue: 0,
          duration: 350,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start(() => {
        setActive(null);
        setParticles([]);
      });

      nextParticles.forEach((p) => {
        Animated.timing(p.anim, {
          toValue: 1,
          duration: kind === 'challenge' ? 900 : 650,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      });
    },
  }));

  if (!active) return null;

  return (
    <View style={[StyleSheet.absoluteFill, styles.noPointerEvents]}>
      <View style={styles.center}>
        {particles.map((p) => {
          const translateX = p.anim.interpolate({
            inputRange: [0, 1],
            outputRange: [0, Math.cos(p.angle) * p.distance],
          });
          const translateY = p.anim.interpolate({
            inputRange: [0, 1],
            outputRange: [0, Math.sin(p.angle) * p.distance],
          });
          const opacity = p.anim.interpolate({
            inputRange: [0, 0.7, 1],
            outputRange: [1, 1, 0],
          });
          const scale = p.anim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] });
          return (
            <Animated.Text
              key={p.key}
              style={[
                styles.particle,
                { opacity, transform: [{ translateX }, { translateY }, { scale }] },
              ]}>
              {p.emoji}
            </Animated.Text>
          );
        })}
        <Animated.View
          style={[
            styles.burst,
            { opacity: burstOpacity, transform: [{ scale: burstScale }] },
          ]}>
          <Text style={styles.burstEmoji}>{active === 'challenge' ? '🏆' : '🎉'}</Text>
        </Animated.View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  noPointerEvents: {
    pointerEvents: 'none',
  },
  center: {
    position: 'absolute',
    top: '38%',
    left: '50%',
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  burst: {
    position: 'absolute',
  },
  burstEmoji: {
    fontSize: 72,
  },
  particle: {
    position: 'absolute',
    fontSize: 28,
  },
});

export default RewardOverlay;
