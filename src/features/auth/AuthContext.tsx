import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { APP_SCHEME } from '../../lib/appScheme';

// The URL Supabase sends people back to from a password-reset email. It must
// also be listed under Authentication -> URL Configuration -> Redirect URLs
// in the Supabase dashboard, or the link silently falls back to the site URL.
function passwordResetRedirectTo(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return window.location.origin;
  }
  return `${APP_SCHEME}://reset-password`;
}

export type ProfileUpdate = {
  fullName?: string;
  // null clears the picture; undefined leaves whatever is already stored.
  avatarUrl?: string | null;
};

type AuthContextValue = {
  session: Session | null;
  initializing: boolean;
  /**
   * True after the user opens a password-reset link, until they set a new
   * password. Supabase signs them in with a short-lived recovery session, so
   * without this flag they'd land on the habits list with no way to finish
   * the reset they started.
   */
  recoveringPassword: boolean;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  updateProfile: (update: ProfileUpdate) => Promise<{ error: string | null }>;
  sendPasswordReset: (email: string) => Promise<{ error: string | null }>;
  changePassword: (newPassword: string) => Promise<{ error: string | null }>;
  clearPasswordRecovery: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [recoveringPassword, setRecoveringPassword] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setInitializing(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      if (event === 'PASSWORD_RECOVERY') setRecoveringPassword(true);
      if (event === 'SIGNED_OUT') setRecoveringPassword(false);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const signUp: AuthContextValue['signUp'] = async (email, password, fullName) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: fullName ? { data: { full_name: fullName } } : undefined,
    });
    return { error: error?.message ?? null };
  };

  const signIn: AuthContextValue['signIn'] = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const updateProfile: AuthContextValue['updateProfile'] = async (update) => {
    // Send only the keys actually being changed, so updating one field can
    // never disturb the other's stored value.
    const metadata: Record<string, unknown> = {};
    if (update.fullName !== undefined) metadata.full_name = update.fullName;
    if (update.avatarUrl !== undefined) metadata.avatar_url = update.avatarUrl;
    if (Object.keys(metadata).length === 0) return { error: null };

    const { data, error } = await supabase.auth.updateUser({ data: metadata });
    if (data.user) setSession((prev) => (prev ? { ...prev, user: data.user } : prev));
    return { error: error?.message ?? null };
  };

  const sendPasswordReset: AuthContextValue['sendPasswordReset'] = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      // Where the emailed link lands. On web that's this app's own origin,
      // which supabase.ts already parses the recovery token out of
      // (detectSessionInUrl). On native it's the app's custom scheme, which
      // needs a dev/production build — Expo Go can't claim the scheme.
      redirectTo: passwordResetRedirectTo(),
    });
    return { error: error?.message ?? null };
  };

  const changePassword: AuthContextValue['changePassword'] = async (newPassword) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (!error) setRecoveringPassword(false);
    return { error: error?.message ?? null };
  };

  const clearPasswordRecovery = () => setRecoveringPassword(false);

  return (
    <AuthContext.Provider
      value={{
        session,
        initializing,
        recoveringPassword,
        signUp,
        signIn,
        signOut,
        updateProfile,
        sendPasswordReset,
        changePassword,
        clearPasswordRecovery,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
