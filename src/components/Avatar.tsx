import { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../state/ThemeContext';
import type { ThemeColors } from '../theme';

// Falls back to the email when no name is set, so the avatar is never blank
// for an account that signed up before the name field existed.
export function initialsFor(name: string, email: string): string {
  const source = name.trim() || email.trim();
  if (!source) return '?';
  const parts = source.split(/\s+/);
  const letters = parts.length > 1 ? [parts[0][0], parts[1][0]] : [source[0]];
  return letters.join('').toUpperCase();
}

type Props = {
  name: string;
  email: string;
  uri?: string | null;
  size?: number;
};

export default function Avatar({ name, email, uri, size = 52 }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors, size), [colors, size]);
  const [failed, setFailed] = useState(false);

  // A newly uploaded picture arrives as a different URL; clear the previous
  // failure so one broken image doesn't permanently pin this to initials.
  useEffect(() => setFailed(false), [uri]);

  const showImage = Boolean(uri) && !failed;

  return (
    <View style={styles.avatar}>
      {showImage ? (
        <Image
          source={{ uri: uri! }}
          style={styles.image}
          onError={() => setFailed(true)}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Text style={styles.text}>{initialsFor(name, email)}</Text>
      )}
    </View>
  );
}

function createStyles(colors: ThemeColors, size: number) {
  return StyleSheet.create({
    avatar: {
      width: size,
      height: size,
      borderRadius: size / 2,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    image: { width: '100%', height: '100%' },
    text: {
      color: colors.accentText,
      fontSize: Math.round(size * 0.36),
      fontWeight: '700',
    },
  });
}
