import type { NativeStackScreenProps } from '@react-navigation/native-stack';

// One flat set of every screen name + params in the app. Screens shared
// across tabs (CreateEditHabit, HabitDetail, Challenges) get registered
// inside each tab's own nested stack so the bottom tab bar stays visible —
// this type just describes what's reachable, not which navigator owns it.
export type RootStackParamList = {
  SignIn: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
  ChangePassword: undefined;
  Welcome: undefined;
  Onboarding: undefined;
  MainTabs: undefined;
  HabitsHome: undefined;
  HistoryHome: undefined;
  ManageHome: undefined;
  CreateEditHabit: { habitId?: string } | undefined;
  HabitDetail: { habitId: string };
  Challenges: undefined;
  Profile: undefined;
  Settings: undefined;
  DevTools: undefined;
};

export type MainTabParamList = {
  HabitsTab: undefined;
  HistoryTab: undefined;
  ManageTab: undefined;
};

export type RootScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  T
>;
