import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';

interface Section {
  heading?: string;
  body: string;
}

interface InfoScreenProps {
  title: string;
  subtitle?: string;
  icon: string;
  accentColor?: string;
  sections: Section[];
}

export default function InfoScreen({ title, subtitle, icon, accentColor = COLORS.accent, sections }: InfoScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <LinearGradient colors={[COLORS.background, COLORS.surface, COLORS.background]} style={StyleSheet.absoluteFill} />
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.nav}>
          <Feather name="arrow-left" size={24} color={COLORS.text} onPress={() => router.back()} />
        </View>

        <LinearGradient colors={['#2D1B69', '#1A0E3A']} style={styles.hero}>
          <View style={[styles.iconBg, { backgroundColor: accentColor + '22' }]}>
            <Feather name={icon as any} size={28} color={accentColor} />
          </View>
          <ThemedText variant="h2" style={{ textAlign: 'center', marginTop: 12 }}>{title}</ThemedText>
          {subtitle && (
            <ThemedText variant="bodySmall" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 6 }}>
              {subtitle}
            </ThemedText>
          )}
        </LinearGradient>

        {sections.map((section, i) => (
          <View key={i} style={styles.section}>
            {section.heading && (
              <ThemedText variant="h3" style={{ marginBottom: 10, color: accentColor }}>{section.heading}</ThemedText>
            )}
            <ThemedText variant="body" color={COLORS.textMuted ?? COLORS.textSecondary} style={{ lineHeight: 24 }}>
              {section.body}
            </ThemedText>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, gap: 16 },
  nav: { marginBottom: 8 },
  hero: {
    borderRadius: 20, padding: 24, alignItems: 'center',
    borderWidth: 1, borderColor: COLORS.cardBorder,
  },
  iconBg: {
    width: 64, height: 64, borderRadius: 32,
    alignItems: 'center', justifyContent: 'center',
  },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 16, padding: 18,
    borderWidth: 1, borderColor: COLORS.cardBorder,
  },
});
