import React, { createContext, useContext, useEffect, useState, useMemo, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import type { Session, User } from '@supabase/supabase-js';

export interface Profile {
  id: string;
  role: 'client' | 'legacy';
  display_name: string | null;
  avatar_url: string | null;
  advisor_available: boolean;
  is_online: boolean;
  has_used_free_reading: boolean;
  stripe_customer_id: string | null;
  credit_balance: number;
  push_token: string | null;
  created_at: string;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  fetchRoleForUser: (userId: string) => Promise<'client' | 'legacy'>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (userId: string): Promise<Profile | null> => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (!error && data) return data as Profile;
    console.warn('Profile fetch failed:', error?.message);
    return null;
  };

  // Exported so login screen can call it directly after sign-in
  const fetchRoleForUser = async (userId: string): Promise<'client' | 'legacy'> => {
    // Try profile table first
    const { data, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();
    if (!error && data?.role) return data.role as 'client' | 'legacy';

    // Try SECURITY DEFINER RPC (bypasses RLS)
    const { data: rpcRole } = await supabase.rpc('get_my_role');
    if (rpcRole) return rpcRole as 'client' | 'legacy';

    // Try user metadata
    const { data: { user: u } } = await supabase.auth.getUser();
    if (u?.user_metadata?.role) return u.user_metadata.role as 'client' | 'legacy';

    return 'client';
  };

  const refreshProfile = async () => {
    if (user) {
      const p = await fetchProfile(user.id);
      if (p) setProfile(p);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        const p = await fetchProfile(session.user.id);
        setProfile(p);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (!session) {
        setProfile(null);
        setLoading(false);
      }
      // Don't fetch profile here — login screen handles post-login routing
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  };

  const signUp = async (email: string, password: string, displayName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) throw new Error(error.message);
    if (data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        role: 'client',
        display_name: displayName,
        credit_balance: 0,
      });
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
    setUser(null);
  };

  const value = useMemo(() => ({
    session, user, profile, loading,
    signIn, signUp, signOut, refreshProfile, fetchRoleForUser,
  }), [session, user, profile, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
