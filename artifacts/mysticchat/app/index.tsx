import React, { useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { COLORS } from '@/constants/colors';
import { LinearGradient } from 'expo-linear-gradient';
import ThemedText from '@/components/ui/ThemedText';
import { Feather } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';

export default function IndexScreen() {
  const { session, loading, fetchRoleForUser } = useAuth();

  useEffect(() => {
    if (loading) return;

    if (!session) {
      router.replace('/auth/login');
      return;
    }

    // Authenticated — figure out where to go
    (async () => {
      const role = await fetchRoleForUser(session.user.id);
      if (role === 'legacy') {
        router.replace('/(legacy)/dashboard');
      } else {
        router.replace('/(client)/services');
      }
    })();
  }, [loading, session]);

  return (
    <LinearGradient
      colors={[COLORS.background, COLORS.surface, COLORS.background]}
      style={styles.container}
    >
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Feather name="moon" size={48} color={COLORS.accent} />
        </View>
        <ThemedText variant="h1" style={styles.title}>MysticChat</ThemedText>
        <ThemedText variant="body" color={COLORS.textSecondary} style={styles.subtitle}>
          Your spiritual journey awaits
        </ThemedText>
        <ActivityIndicator color={COLORS.accent} style={{ marginTop: 32 }} />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { alignItems: 'center', gap: 8 },
  iconContainer: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: COLORS.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  title: { textAlign: 'center' },
  subtitle: { textAlign: 'center' },
});
