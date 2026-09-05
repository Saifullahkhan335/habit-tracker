import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, type ColorSchemeName } from 'react-native';
import { storage } from '../storage/storage';
import { darkColors, lightColors, type ThemeColors } from '../theme';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedScheme = 'light' | 'dark';

// Goes through the storage shim rather than AsyncStorage directly: that
// package has no web implementation in this version, so its calls never
// resolve there and the saved theme was silently dropped on every reload
// (see the note in src/storage/storage.ts).
const STORAGE_KEY = 'theme-mode';

type ThemeContextValue = {
  mode: ThemeMode;
  scheme: ResolvedScheme;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => void;
  toggleScheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

type SystemScheme = ColorSchemeName | null | undefined;

function resolveScheme(mode: ThemeMode, system: SystemScheme): ResolvedScheme {
  if (mode === 'system') return system === 'dark' ? 'dark' : 'light';
  return mode;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [systemScheme, setSystemScheme] = useState<SystemScheme>(() => Appearance.getColorScheme());

  useEffect(() => {
    storage
      .getItem(STORAGE_KEY)
      .then((stored) => {
        if (stored === 'light' || stored === 'dark' || stored === 'system') {
          setModeState(stored);
        }
      })
      .catch(() => {
        // Keep the 'system' default rather than surfacing an unhandled
        // rejection — an unreadable preference isn't worth an error.
      });
  }, []);

  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => setSystemScheme(colorScheme));
    return () => sub.remove();
  }, []);

  const scheme = resolveScheme(mode, systemScheme);

  useEffect(() => {
    Appearance.setColorScheme?.(scheme);
  }, [scheme]);

  const setMode = (next: ThemeMode) => {
    setModeState(next);
    storage.setItem(STORAGE_KEY, next).catch(() => {});
  };

  const toggleScheme = () => setMode(scheme === 'dark' ? 'light' : 'dark');

  const colors = scheme === 'dark' ? darkColors : lightColors;

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, scheme, colors, setMode, toggleScheme }),
    [mode, scheme, colors]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within a ThemeProvider');
  return ctx;
}
