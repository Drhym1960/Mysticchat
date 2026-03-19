import React, { useState, useRef } from 'react';
import {
  View, StyleSheet, TextInput, ScrollView, Pressable,
  KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { useAuth } from '@/context/AuthContext';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';
import MysticInput from '@/components/ui/MysticInput';

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const validate = () => {
    const e: typeof errors = {};
    if (!name.trim()) e.name = 'Name is required';
    if (!email.trim()) e.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Invalid email';
    if (!password || password.length < 6) e.password = 'Password must be at least 6 characters';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleRegister = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await signUp(email.trim(), password, name.trim());
      Alert.alert('Check your email', 'A confirmation link has been sent to your inbox.', [
        { text: 'OK', onPress: () => router.replace('/auth/login') },
      ]);
    } catch (err: any) {
      Alert.alert('Registration Failed', err.message || 'Something went wrong');
    } finally {
      setLoading(false);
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
            <View style={styles.iconRing}>
              <Feather name="star" size={36} color={COLORS.gold} />
            </View>
            <ThemedText variant="h1" style={styles.title}>Begin Your Journey</ThemedText>
            <ThemedText variant="body" color={COLORS.textSecondary} style={styles.subtitle}>
              Get your first reading free
            </ThemedText>
            <View style={styles.freeBanner}>
              <Feather name="gift" size={16} color={COLORS.gold} />
              <ThemedText variant="bodySmall" color={COLORS.gold} style={{ fontFamily: 'Inter_600SemiBold', marginLeft: 6 }}>
                1 FREE Reading for new members
              </ThemedText>
            </View>
          </View>

          <View style={styles.form}>
            <MysticInput
              label="Your Name"
              placeholder="Mystic Seeker"
              value={name}
              onChangeText={setName}
              autoComplete="name"
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
              error={errors.name}
            />
            <MysticInput
              ref={emailRef}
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
              returnKeyType="done"
              onSubmitEditing={handleRegister}
              error={errors.password}
            />

            <MysticButton
              onPress={handleRegister}
              label="Create Account"
              loading={loading}
              style={{ marginTop: 8 }}
            />
          </View>

          <View style={styles.footer}>
            <ThemedText variant="body" color={COLORS.textSecondary}>
              Already have an account?{' '}
            </ThemedText>
            <Pressable onPress={() => router.push('/auth/login')}>
              <ThemedText variant="body" color={COLORS.accent} style={{ fontFamily: 'Inter_600SemiBold' }}>
                Sign In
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
  iconRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.gold + '44',
    marginBottom: 8,
  },
  title: { textAlign: 'center' },
  subtitle: { textAlign: 'center' },
  freeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gold + '22',
    borderWidth: 1,
    borderColor: COLORS.gold + '55',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 4,
  },
  form: { gap: 16 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
