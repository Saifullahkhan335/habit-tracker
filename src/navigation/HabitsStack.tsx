import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';
import HabitsScreen from '../screens/HabitsScreen';
import CreateEditHabitScreen from '../screens/CreateEditHabitScreen';
import HabitDetailScreen from '../screens/HabitDetailScreen';
import ChallengeScreen from '../screens/ChallengeScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

// Screens reachable from the Habits tab are nested in this tab's own stack
// (rather than a shared outer stack) so the bottom tab bar stays visible
// when you push into habit detail, edit, or challenges from here.
export default function HabitsStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="HabitsHome" component={HabitsScreen} />
      <Stack.Screen
        name="CreateEditHabit"
        component={CreateEditHabitScreen}
        options={{ headerShown: true, title: '' }}
      />
      <Stack.Screen
        name="HabitDetail"
        component={HabitDetailScreen}
        options={{ headerShown: true, title: '' }}
      />
      <Stack.Screen
        name="Challenges"
        component={ChallengeScreen}
        options={{ headerShown: true, title: 'Challenges' }}
      />
    </Stack.Navigator>
  );
}
