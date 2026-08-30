# Habit Tracker

A habit tracker built with Expo / React Native, designed around a small, deliberate product framework: a fast core loop (log a habit → get rewarded), kickstart challenges to build early momentum, and just enough accessory features (history, stats, reminders) to support that loop without bloating the app.

## Features

- **Create & track habits** — once-a-day habits or multiple-times-a-day habits (e.g. "drink water, 8x"), each with its own emoji, and an optional daily reminder time.
- **Core loop reward** — logging a habit triggers an animated celebration with haptic feedback.
- **Challenges** — bundle any number of habits into a challenge with a custom length (3, 7, 14, 21, 30, or any custom day count). A day only counts once every habit in the challenge is completed. A habit can belong to multiple challenges at once, each tracked independently. Onboarding auto-starts a 3-day kickstart challenge on your first habit.
- **History** — an overall activity graph (GitHub-style contribution calendar) aggregating every habit, overall streak/best/30-day-average stats, and a 7-day / 30-day per-habit bar chart with a color legend.
- **Per-habit detail** — its own streak stats, 18-week activity calendar, and full log history.
- **Persistent bottom tabs** — Habits / History / Manage stay visible everywhere in the app, including on pushed screens like habit detail, edit, challenges, settings, and dev tools.
- **Developer tools** — a simulated clock (advance/rewind "today") for exercising multi-day challenge logic without waiting real days, reward-preview buttons, and a full data reset.

## Tech stack

- [Expo](https://expo.dev) SDK 57 (React Native 0.86, React 19)
- TypeScript
- [React Navigation](https://reactnavigation.org) (native-stack + bottom-tabs)
- AsyncStorage for persistence (with a `localStorage` fallback on web, since `@react-native-async-storage/async-storage` has no web implementation in this version)
- No backend — everything is local to the device/browser

## Getting started

```bash
npm install
npx expo start
```

From there, press `i` for iOS simulator, `a` for Android emulator, `w` for web, or scan the QR code with Expo Go on a physical device.

## Project structure

```
App.tsx                        Root component — providers + navigator
src/
  screens/                     One file per screen
  components/                  Shared UI (habit row, charts, modals, ...)
  navigation/                  Root stack + per-tab nested stacks
  state/AppContext.tsx         App state (habits, logs, challenges) + actions
  features/
    habits/habitLogic.ts       Streak, calendar, and stats calculations
    reward/                    Celebration overlay + haptics/sound
    notifications/             Local reminder scheduling
  storage/storage.ts           Persistence + legacy-data migration
  dev/clock.ts                 Simulated "today" used by Developer Tools
  types.ts                     Core data model (Habit, HabitLog, Challenge)
```

## Screens

Onboarding walks through a short explainer, then lets you pick a few starter habits (or skip). The main app is three bottom tabs:

- **Habits** — today's core loop: log habits, see active challenge progress.
- **History** — overall stats and activity graph across every habit, plus a per-habit list.
- **Manage** — create/edit/delete habits, and links to Challenges, Notifications, and Developer Tools.
