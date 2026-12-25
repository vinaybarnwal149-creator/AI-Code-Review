import React, { createContext, useContext, useEffect, useState } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { IS_SUPABASE_ENABLED, WEB_ENV } from './env';

export interface AuthSessionUser {
  id: string;
  email: string;
  name: string;
}

interface AuthContextValue {
  user: AuthSessionUser | null;
  token: string | null;
  loading: boolean;
  signUp: (name: string, email: string, password: string) => Promise<{ needsEmailConfirmation: boolean }>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const LOCAL_TOKEN_KEY = 'acr_auth_token';
const LOCAL_USER_KEY = 'acr_auth_user';

const supabase: SupabaseClient | null = IS_SUPABASE_ENABLED
  ? createClient(WEB_ENV.SUPABASE_URL, WEB_ENV.SUPABASE_PUBLISHABLE_KEY)
  : null;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (supabase) {
      supabase.auth.getSession().then(({ data }) => {
        const s = data.session;
        if (s?.user) {
          setToken(s.access_token);
          setUser({
            id: s.user.id,
            email: s.user.email ?? '',
            name: (s.user.user_metadata?.name as string) ?? '',
          });
        }
        setLoading(false);
      });
      const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
        if (s?.user) {
          setToken(s.access_token);
          setUser({
            id: s.user.id,
            email: s.user.email ?? '',
            name: (s.user.user_metadata?.name as string) ?? '',
          });
        } else {
          setToken(null);
          setUser(null);
        }
      });
      return () => sub.subscription.unsubscribe();
    }

    const savedToken = localStorage.getItem(LOCAL_TOKEN_KEY);
    const savedUser = localStorage.getItem(LOCAL_USER_KEY);
    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem(LOCAL_TOKEN_KEY);
        localStorage.removeItem(LOCAL_USER_KEY);
      }
    }
    setLoading(false);
  }, []);

  const refreshProfile = async () => {
    if (!token) return;
    const res = await fetch(`${WEB_ENV.API_URL}/api/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const profile = await res.json();
      setUser({ id: profile.id, email: profile.email, name: profile.name });
      if (!supabase) {
        localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(profile));
      }
    }
  };

  const signUp = async (name: string, email: string, password: string) => {
    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { name },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });
      if (error) throw new Error(error.message);
      return { needsEmailConfirmation: !data.session };
    }

    const res = await fetch(`${WEB_ENV.API_URL}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error?.message ?? 'Sign up failed');
    localStorage.setItem(LOCAL_TOKEN_KEY, body.token);
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(body.user));
    setToken(body.token);
    setUser(body.user);
    return { needsEmailConfirmation: false };
  };

  const login = async (email: string, password: string) => {
    if (supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      return;
    }

    const res = await fetch(`${WEB_ENV.API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error?.message ?? 'Invalid email or password');
    localStorage.setItem(LOCAL_TOKEN_KEY, body.token);
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(body.user));
    setToken(body.token);
    setUser(body.user);
  };

  const logout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem(LOCAL_TOKEN_KEY);
      localStorage.removeItem(LOCAL_USER_KEY);
    }
    setToken(null);
    setUser(null);
  };

  const requestPasswordReset = async (email: string) => {
    if (supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw new Error(error.message);
      return;
    }
    await fetch(`${WEB_ENV.API_URL}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
  };

  const updatePassword = async (password: string) => {
    if (supabase) {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(error.message);
      return;
    }
    if (!token) throw new Error('You must be signed in to change your password');
    const res = await fetch(`${WEB_ENV.API_URL}/api/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error?.message ?? 'Failed to update password');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        signUp,
        login,
        logout,
        requestPasswordReset,
        updatePassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
