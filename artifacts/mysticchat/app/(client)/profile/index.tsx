import React from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Platform } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';

export default function ClientProfileScreen() {
  const { profile, user, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  };

  const initials = profile?.display_name
    ? profile.display_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <LinearGradient
        colors={[COLORS.background, COLORS.surface, COLORS.background]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.header}>
        <ThemedText variant="h2">Profile</ThemedText>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Platform.OS === 'web' ? 34 : insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <LinearGradient
            colors={[COLORS.primary, '#4C1D95']}
            style={styles.avatar}
          >
            <ThemedText style={{ fontSize: 28, fontFamily: 'Inter_700Bold', color: COLORS.white }}>
              {initials}
            </ThemedText>
          </LinearGradient>
          <ThemedText variant="h2" style={{ marginTop: 12 }}>{profile?.display_name ?? 'Mystic Seeker'}</ThemedText>
          <ThemedText variant="bodySmall" color={COLORS.textSecondary}>{user?.email}</ThemedText>
          <View style={styles.roleBadge}>
            <Feather name="star" size={12} color={COLORS.accent} />
            <ThemedText variant="caption" color={COLORS.accent} style={{ marginLeft: 4, fontFamily: 'Inter_600SemiBold' }}>
              Client
            </ThemedText>
          </View>
        </View>

        {/* Free reading */}
        {profile?.has_used_free_reading === false && (
          <LinearGradient
            colors={[COLORS.gold + '33', COLORS.gold + '11']}
            style={styles.freeBanner}
          >
            <Feather name="gift" size={22} color={COLORS.gold} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <ThemedText variant="h3" color={COLORS.gold}>Free Reading Available</ThemedText>
              <ThemedText variant="bodySmall" color={COLORS.textSecondary} style={{ marginTop: 2 }}>
                You have 1 complimentary reading waiting for you
              </ThemedText>
            </View>
          </LinearGradient>
        )}

        {/* Stats */}
        <View style={styles.section}>
          <ThemedText variant="label" color={COLORS.textSecondary} style={styles.sectionTitle}>ACCOUNT INFO</ThemedText>
          <View style={styles.row}>
            <Feather name="mail" size={16} color={COLORS.textSecondary} />
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ marginLeft: 10 }}>{user?.email}</ThemedText>
          </View>
          <View style={[styles.row, { marginTop: 12 }]}>
            <Feather name="calendar" size={16} color={COLORS.textSecondary} />
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ marginLeft: 10 }}>
              Member since {profile?.created_at ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : '—'}
            </ThemedText>
          </View>
        </View>

        <MysticButton
          onPress={handleSignOut}
          label="Sign Out"
          variant="danger"
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingHorizontal: 20, paddingVertical: 16 },
  content: { paddingHorizontal: 20, gap: 20 },
  avatarSection: { alignItems: 'center', paddingVertical: 20 },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.accent + '22',
    borderWidth: 1,
    borderColor: COLORS.accent + '55',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    marginTop: 8,
  },
  freeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.gold + '44',
  },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  sectionTitle: { marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
