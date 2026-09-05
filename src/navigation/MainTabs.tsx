import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Ionicons from '@react-native-vector-icons/ionicons';
import type { MainTabParamList } from './types';
import HabitsStack from './HabitsStack';
import HistoryStack from './HistoryStack';
import ManageStack from './ManageStack';
import { useTheme } from '../state/ThemeContext';

const Tab = createBottomTabNavigator<MainTabParamList>();

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

// Outline when idle, solid when selected — the standard iOS/Material tab
// treatment, and what makes the active tab readable at a glance beyond color.
function tabIcon(active: IoniconName, inactive: IoniconName) {
  return ({ focused, color, size }: { focused: boolean; color: string; size: number }) => (
    <Ionicons name={focused ? active : inactive} size={size} color={color} />
  );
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
        options={{
          title: 'Habits',
          tabBarIcon: tabIcon('checkmark-circle', 'checkmark-circle-outline'),
        }}
      />
      <Tab.Screen
        name="HistoryTab"
        component={HistoryStack}
        options={{
          title: 'History',
          tabBarIcon: tabIcon('stats-chart', 'stats-chart-outline'),
        }}
      />
      <Tab.Screen
        name="ManageTab"
        component={ManageStack}
        options={{
          title: 'Manage',
          tabBarIcon: tabIcon('settings', 'settings-outline'),
        }}
      />
    </Tab.Navigator>
  );
}
