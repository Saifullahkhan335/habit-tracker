import { useContext } from 'react';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { HeaderShownContext } from '@react-navigation/elements';
import type { ViewProps } from 'react-native';

// Every screen's outermost wrapper. Exists because "which edges need padding"
// is not a per-screen decision — it depends on whether a stack header is
// already sitting in the top safe area above this screen.
//
// A native-stack header occupies the status bar area itself, but it does not
// override the inset context for the content below it, so a SafeAreaView in
// there would pad by the full status bar height a second time and leave a
// visible gap under the header. Reading HeaderShownContext lets one component
// get it right in both cases — which matters for ChangePasswordScreen in
// particular, since it renders with a header from the Manage tab and without
// one during password recovery.
const WITH_HEADER: Edge[] = ['left', 'right', 'bottom'];
const WITHOUT_HEADER: Edge[] = ['top', 'left', 'right', 'bottom'];

export default function Screen({ style, children, ...props }: ViewProps) {
  const headerShown = useContext(HeaderShownContext);

  return (
    <SafeAreaView style={style} edges={headerShown ? WITH_HEADER : WITHOUT_HEADER} {...props}>
      {children}
    </SafeAreaView>
  );
}
