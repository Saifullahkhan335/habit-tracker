import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { RewardProvider } from './src/features/reward/RewardContext';
import { AppProvider } from './src/state/AppContext';
import { AuthProvider } from './src/features/auth/AuthContext';
import { ThemeProvider, useTheme } from './src/state/ThemeContext';
import { FeedbackProvider } from './src/state/FeedbackContext';
import RootNavigator from './src/navigation/RootNavigator';

function AppShell() {
  const { scheme } = useTheme();

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.colorScheme = scheme;
    }
  }, [scheme]);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <RootNavigator />
    </>
  );
}

// Exactly one SafeAreaProvider, and it lives here at the root. A second one
// nested inside (RootNavigator used to add its own) measures a zero top inset
// on Android: this provider's view has already consumed the window insets by
// the time they reach it, so every SafeAreaView underneath pads by nothing and
// content sits under the status bar. Android draws edge-to-edge here —
// android:statusBarColor is transparent — so those insets are the only thing
// keeping content clear of the clock and battery.
//
// initialMetrics seeds the real insets synchronously. Without it the provider
// holds insets at null and renders no children at all until the native
// measurement arrives (see SafeAreaContext.tsx), which shows as a blank first
// frame and, on Android, content that jumps down once insets land.
export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ThemeProvider>
        <FeedbackProvider>
          <AuthProvider>
            <RewardProvider>
              <AppProvider>
                <AppShell />
              </AppProvider>
            </RewardProvider>
          </AuthProvider>
        </FeedbackProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
