import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';
import HistoryScreen from '../screens/HistoryScreen';
import HabitDetailScreen from '../screens/HabitDetailScreen';
import CreateEditHabitScreen from '../screens/CreateEditHabitScreen';
import ChallengeScreen from '../screens/ChallengeScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function HistoryStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="HistoryHome" component={HistoryScreen} />
      <Stack.Screen
        name="HabitDetail"
        component={HabitDetailScreen}
        options={{ headerShown: true, title: '' }}
      />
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
    </Stack.Navigator>
  );
}
