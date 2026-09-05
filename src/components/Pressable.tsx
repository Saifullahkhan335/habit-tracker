import { forwardRef } from 'react';
import { Pressable as RNPressable, type GestureResponderEvent, type PressableProps, type View } from 'react-native';
import { tapFeedback } from '../features/feedback/feedback';

// Every tappable control in the app routes through here instead of RN's
// Pressable directly, so tap feedback — a light haptic buzz and a click —
// is a one-file change rather than something to remember at every call site.
const Pressable = forwardRef<View, PressableProps>(function Pressable(
  { onPress, ...props },
  ref
) {
  const handlePress = (event: GestureResponderEvent) => {
    tapFeedback();
    onPress?.(event);
  };

  return <RNPressable ref={ref} onPress={onPress ? handlePress : undefined} {...props} />;
});

export default Pressable;
