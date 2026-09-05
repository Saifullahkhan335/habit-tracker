import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';

export type ProfileUpdate = {
  fullName?: string;
  // null clears the picture; undefined leaves whatever is already stored.
  avatarUrl?: string | null;
};

type AuthContextValue = {
  session: Session | null;
  initializing: boolean;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  updateProfile: (update: ProfileUpdate) => Promise<{ error: string | null }>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setInitializing(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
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

  return (
    <AuthContext.Provider value={{ session, initializing, signUp, signIn, signOut, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
