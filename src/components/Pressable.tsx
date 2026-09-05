import { forwardRef } from 'react';
import { Pressable as RNPressable, type GestureResponderEvent, type PressableProps, type View } from 'react-native';
import * as Haptics from 'expo-haptics';

// Every tappable control in the app routes through here instead of RN's
// Pressable directly, so a light haptic buzz on tap is a one-file change
// rather than something to remember at every call site.
const Pressable = forwardRef<View, PressableProps>(function Pressable(
  { onPress, ...props },
  ref
) {
  const handlePress = (event: GestureResponderEvent) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress?.(event);
  };

  return <RNPressable ref={ref} onPress={onPress ? handlePress : undefined} {...props} />;
});

export default Pressable;
