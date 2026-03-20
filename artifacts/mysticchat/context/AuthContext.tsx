import React, { createContext, useContext, useEffect, useState, useMemo, useRef, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import type { Session, User } from '@supabase/supabase-js';

interface Profile {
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
  profileReady: boolean;
  forceAdvisor: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInAsAdvisor: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileReady, setProfileReady] = useState(false);
  const [forceAdvisor, setForceAdvisor] = useState(false);
  const fetchInProgress = useRef(false);

  const fetchProfile = async (userId: string): Promise<Profile | null> => {
    // Direct table query
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (!error && data) {
      return data as Profile;
    }

    console.warn('Profile table fetch failed:', error?.message, '— trying RPC fallback');

    // RPC fallback (SECURITY DEFINER bypasses RLS)
    const { data: roleData, error: rpcError } = await supabase.rpc('get_my_role');
    if (!rpcError && roleData) {
      console.log('RPC role:', roleData);
      return { id: userId, role: roleData as 'client' | 'legacy' } as Profile;
    }

    console.error('Both profile fetch methods failed. RPC error:', rpcError?.message);
    return null;
  };

  const handleSession = async (sess: Session | null) => {
    if (fetchInProgress.current) return;
    fetchInProgress.current = true;
    setSession(sess);
    setUser(sess?.user ?? null);
    if (sess?.user) {
      const p = await fetchProfile(sess.user.id);
      setProfile(p);
    } else {
      setProfile(null);
      setForceAdvisor(false);
    }
    setProfileReady(true);
    setLoading(false);
    fetchInProgress.current = false;
  };

  const refreshProfile = async () => {
    if (user) {
      const p = await fetchProfile(user.id);
      if (p) setProfile(p);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      handleSession(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      handleSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    setProfileReady(false);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  };

  const signInAsAdvisor = async (email: string, password: string) => {
    setProfileReady(false);
    setForceAdvisor(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setForceAdvisor(false);
      throw new Error(error.message);
    }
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
    setForceAdvisor(false);
    setProfileReady(false);
    await supabase.auth.signOut();
    setProfile(null);
  };

  const value = useMemo(() => ({
    session, user, profile, loading, profileReady, forceAdvisor,
    signIn, signInAsAdvisor, signUp, signOut, refreshProfile,
  }), [session, user, profile, loading, profileReady, forceAdvisor]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
