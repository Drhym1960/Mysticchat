import React from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { COLORS } from '@/constants/colors';
import { LinearGradient } from 'expo-linear-gradient';
import ThemedText from '@/components/ui/ThemedText';
import { Feather } from '@expo/vector-icons';

export default function IndexScreen() {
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
