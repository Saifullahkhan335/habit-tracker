// Custom URL scheme for deep links back into the app, used by the password
// reset email on native. Kept in sync with `expo.scheme` in app.json — the
// value there is what actually registers the scheme with the OS; this is
// just the copy the JS side builds URLs from.
export const APP_SCHEME = 'habittracker';
