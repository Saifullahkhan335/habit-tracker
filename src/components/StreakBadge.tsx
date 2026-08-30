import { StyleSheet, Text, View } from 'react-native';

export default function StreakBadge({ streak }: { streak: number }) {
  if (streak <= 0) return null;
  return (
    <View style={styles.badge}>
      <Text style={styles.text}>🔥 {streak} day{streak === 1 ? '' : 's'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#fff7ed',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 4,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
    color: '#c2410c',
  },
});
