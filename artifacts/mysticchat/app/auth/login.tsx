import React, { useState, useRef } from 'react';
import {
  View, StyleSheet, TextInput, ScrollView, Pressable,
  KeyboardAvoidingView, Platform, Alert, Image, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';

import { useAuth } from '@/context/AuthContext';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';
import MysticInput from '@/components/ui/MysticInput';

export default function LoginScreen() {
  const { signIn, fetchRoleForUser } = useAuth();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const passwordRef = useRef<TextInput>(null);

  const validate = () => {
    const e: typeof errors = {};
    if (!email.trim()) e.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Invalid email';
    if (!password) e.password = 'Password is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // Regular login: detect role and route accordingly
  const handleLogin = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('No user after sign in');
      const role = await fetchRoleForUser(user.id);
      if (role === 'legacy') {
        router.replace('/(legacy)/dashboard');
      } else {
        router.replace('/(client)/services');
      }
    } catch (err: any) {
      Alert.alert('Login Failed', err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  // Advisor login: skip role check, go straight to advisor portal
  const handleAdvisorLogin = async () => {
    if (!validate()) return;
    setAdvisorLoading(true);
    try {
      await signIn(email.trim(), password);
      router.replace('/(legacy)/dashboard');
    } catch (err: any) {
      Alert.alert('Login Failed', err.message || 'Invalid credentials');
    } finally {
      setAdvisorLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={[COLORS.background, COLORS.surface, COLORS.background]}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.container,
            { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Image
              source={require('@/assets/logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <ThemedText variant="h1" style={styles.title}>Welcome Back</ThemedText>
            <ThemedText variant="body" color={COLORS.textSecondary} style={styles.subtitle}>
              The stars have been waiting for you
            </ThemedText>
          </View>

          <View style={styles.form}>
            <MysticInput
              label="Email Address"
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              error={errors.email}
            />
            <MysticInput
              ref={passwordRef}
              label="Password"
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              returnKeyType="done"
              onSubmitEditing={handleLogin}
              error={errors.password}
            />

            <MysticButton
              onPress={handleLogin}
              label={loading ? 'Signing in...' : 'Sign In'}
              loading={loading}
              style={{ marginTop: 8 }}
            />

            <Pressable
              onPress={handleAdvisorLogin}
              disabled={advisorLoading}
              style={[styles.advisorBtn, advisorLoading && { opacity: 0.6 }]}
            >
              {advisorLoading
                ? <ActivityIndicator size="small" color={COLORS.gold} />
                : <Feather name="star" size={14} color={COLORS.gold} />
              }
              <ThemedText
                variant="bodySmall"
                color={COLORS.gold}
                style={{ marginLeft: 6, fontFamily: 'Inter_600SemiBold' }}
              >
                {advisorLoading ? 'Entering Advisor Portal...' : 'Sign in as Advisor'}
              </ThemedText>
            </Pressable>
          </View>

          <View style={styles.footer}>
            <ThemedText variant="body" color={COLORS.textSecondary}>
              Don't have an account?{' '}
            </ThemedText>
            <Pressable onPress={() => router.push('/auth/register')}>
              <ThemedText variant="body" color={COLORS.accent} style={{ fontFamily: 'Inter_600SemiBold' }}>
                Register
              </ThemedText>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
    gap: 32,
  },
  header: {
    alignItems: 'center',
    gap: 12,
  },
  logo: {
    width: 160,
    height: 160,
    marginBottom: 8,
  },
  title: { textAlign: 'center' },
  subtitle: { textAlign: 'center' },
  form: { gap: 16 },
  advisorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.gold + '44',
    backgroundColor: COLORS.gold + '11',
    marginTop: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
