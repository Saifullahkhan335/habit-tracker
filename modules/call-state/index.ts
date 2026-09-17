import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

type CallStateNativeModule = { isInCall(): boolean };

// Optional so web, and any build made before this module was added, fall back
// to "not in a call" instead of throwing at import time.
const native =
  Platform.OS === 'web' ? null : requireOptionalNativeModule<CallStateNativeModule>('CallState');

/** True while the phone is on a call or one is ringing (carrier or VoIP). */
export function isInCall(): boolean {
  try {
    return native?.isInCall() ?? false;
  } catch {
    return false;
  }
}
