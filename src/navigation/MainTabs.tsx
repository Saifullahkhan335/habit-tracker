import { Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { MainTabParamList } from './types';
import HabitsStack from './HabitsStack';
import HistoryStack from './HistoryStack';
import ManageStack from './ManageStack';
import { useTheme } from '../state/ThemeContext';

const Tab = createBottomTabNavigator<MainTabParamList>();

function TabIcon({ emoji }: { emoji: string }) {
  return <Text style={{ fontSize: 20 }}>{emoji}</Text>;
}

// Each tab owns its own nested stack (Habits/History/ManageStack) instead of
// rendering a screen directly, so the bottom tab bar stays visible even when
// you push into habit detail, edit, challenges, settings, or dev tools.
export default function MainTabs() {
  const { colors } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      }}>
      <Tab.Screen
        name="HabitsTab"
        component={HabitsStack}
        options={{ title: 'Habits', tabBarIcon: () => <TabIcon emoji="✅" /> }}
      />
      <Tab.Screen
        name="HistoryTab"
        component={HistoryStack}
        options={{ title: 'History', tabBarIcon: () => <TabIcon emoji="📊" /> }}
      />
      <Tab.Screen
        name="ManageTab"
        component={ManageStack}
        options={{ title: 'Manage', tabBarIcon: () => <TabIcon emoji="⚙️" /> }}
      />
    </Tab.Navigator>
  );
}
