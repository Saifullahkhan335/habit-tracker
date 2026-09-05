import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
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

export default function App() {
  return (
    <SafeAreaProvider>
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
