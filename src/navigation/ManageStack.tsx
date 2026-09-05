import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';
import ManageScreen from '../screens/ManageScreen';
import CreateEditHabitScreen from '../screens/CreateEditHabitScreen';
import ChallengeScreen from '../screens/ChallengeScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SettingsScreen from '../screens/SettingsScreen';
import DevToolsScreen from '../screens/DevToolsScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function ManageStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ManageHome" component={ManageScreen} />
      <Stack.Screen
        name="CreateEditHabit"
        component={CreateEditHabitScreen}
        options={{ headerShown: true, title: '' }}
      />
      <Stack.Screen
        name="Challenges"
        component={ChallengeScreen}
        options={{ headerShown: true, title: 'Challenges' }}
      />
      <Stack.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ headerShown: true, title: 'Profile' }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ headerShown: true, title: 'Settings' }}
      />
      <Stack.Screen
        name="DevTools"
        component={DevToolsScreen}
        options={{ headerShown: true, title: 'Developer Tools' }}
      />
    </Stack.Navigator>
  );
}
