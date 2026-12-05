import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { AuthError } from '@supabase/supabase-js';
import { isLocalWorkspace, supabase } from '@/integrations/supabase/client';

type AppUser = Pick<User, 'id' | 'created_at' | 'email' | 'email_confirmed_at'>;
const localSessionKey = 'healthkidz.local.open';
const localUser = (created_at: string): AppUser => ({ id: 'local-family', created_at });

function useAuthState() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<AppUser | null>(() => {
    const joined = isLocalWorkspace && sessionStorage.getItem(localSessionKey);
    return joined ? localUser(joined) : null;
  });
  const [loading, setLoading] = useState(Boolean(supabase));

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      const confirmedSession = next?.user.email_confirmed_at ? next : null;
      setSession(confirmedSession);
      setUser(confirmedSession?.user ?? null);
      setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  function openLocalWorkspace() {
    if (!isLocalWorkspace) return;
    const joined = localStorage.getItem('healthkidz.local.created') ?? new Date().toISOString();
    localStorage.setItem('healthkidz.local.created', joined);
    sessionStorage.setItem(localSessionKey, joined);
    setUser(localUser(joined));
  }

  async function signOut() {
    if (isLocalWorkspace) {
      sessionStorage.removeItem(localSessionKey);
      setUser(null);
    } else {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    }
  }

  const signIn = async (email: string, password: string) => {
    const result = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (!result.error && !result.data.user?.email_confirmed_at) {
      await supabase.auth.signOut({ scope: 'local' });
      return {
        data: { user: null, session: null },
        error: new AuthError('Confirm your email before signing in.', 403, 'email_not_confirmed'),
      };
    }
    return result;
  };
  const signUp = async (email: string, password: string, fullName: string) => {
    const result = await supabase.auth.signUp({
      email: email.trim().toLowerCase(), password,
      options: {
        emailRedirectTo: new URL('/verify', import.meta.env.VITE_APP_URL || window.location.origin).href,
        data: { full_name: fullName.trim() },
      },
    });
    if (result.data.session && !result.data.user?.email_confirmed_at) {
      await supabase.auth.signOut({ scope: 'local' });
      return { ...result, data: { user: result.data.user, session: null } };
    }
    return result;
  };
  return { user, session, loading, openLocalWorkspace, signOut, signIn, signUp };
}

const AuthContext = createContext<ReturnType<typeof useAuthState> | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return <AuthContext.Provider value={useAuthState()}>{children}</AuthContext.Provider>;
}
