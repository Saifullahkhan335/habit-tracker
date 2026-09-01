import { useEffect } from 'react';
import { Appearance, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { RewardProvider } from './src/features/reward/RewardContext';
import { AppProvider } from './src/state/AppContext';
import { AuthProvider } from './src/features/auth/AuthContext';
import RootNavigator from './src/navigation/RootNavigator';

// This app only has a light theme so far — force it regardless of the
// device/browser's system appearance instead of letting RN/React Navigation
// silently switch to an unstyled dark variant.
Appearance.setColorScheme?.('light');
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.documentElement.style.colorScheme = 'light';
}

export default function App() {
  useEffect(() => {
    Appearance.setColorScheme?.('light');
  }, []);

  return (
    <AuthProvider>
      <RewardProvider>
        <AppProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </AppProvider>
      </RewardProvider>
    </AuthProvider>
  );
}
