import { forwardRef } from 'react';
import { Pressable as RNPressable, type GestureResponderEvent, type PressableProps, type View } from 'react-native';
import { tapFeedback, type FeedbackKind } from '../features/feedback/feedback';

export type AppPressableProps = PressableProps & {
  /**
   * Which feedback this tap means — see FeedbackKind. Defaults to 'press'.
   * Use 'selection' for anything that picks between options (tabs, chips,
   * segmented controls) so it gets the lighter tick instead of a click.
   * Pass 'none' for a control that fires its own feedback on the outcome
   * instead, so the tap and the result don't stack into a double buzz.
   */
  feedback?: FeedbackKind | 'none';
};

// Every tappable control in the app routes through here instead of RN's
// Pressable directly, so tap feedback — the haptic and its matching sound —
// is a one-file change rather than something to remember at every call site.
const Pressable = forwardRef<View, AppPressableProps>(function Pressable(
  { onPress, feedback = 'press', ...props },
  ref
) {
  const handlePress = (event: GestureResponderEvent) => {
    if (feedback !== 'none') tapFeedback(feedback);
    onPress?.(event);
  };

  return <RNPressable ref={ref} onPress={onPress ? handlePress : undefined} {...props} />;
});

export default Pressable;
