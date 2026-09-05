export const lightColors = {
  bg: '#f9fafb',
  surface: '#ffffff',
  border: '#e5e7eb',
  text: '#111827',
  textMuted: '#6b7280',
  textFaint: '#9ca3af',
  accent: '#111827',
  accentText: '#ffffff',
  success: '#10b981',
  successBg: '#ecfdf5',
  successBorder: '#a7f3d0',
  danger: '#dc2626',
  chipBg: '#f3f4f6',
  gridEmpty: '#e5e7eb',
};

export const darkColors: typeof lightColors = {
  bg: '#0b0b0d',
  surface: '#18181b',
  border: '#2b2b31',
  text: '#f4f4f5',
  textMuted: '#a1a1aa',
  textFaint: '#71717a',
  accent: '#f4f4f5',
  accentText: '#111827',
  success: '#34d399',
  successBg: '#0d2b21',
  successBorder: '#0f5132',
  danger: '#f87171',
  chipBg: '#232327',
  gridEmpty: '#2b2b31',
};

export type ThemeColors = typeof lightColors;

// Retained for any straggler import; prefer useTheme() for reactive colors.
export const colors = lightColors;
