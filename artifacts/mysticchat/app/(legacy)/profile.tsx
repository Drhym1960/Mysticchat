import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Switch, Alert, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';

export default function AdvisorProfileScreen() {
  const { profile, user, signOut, refreshProfile } = useAuth();
  const insets = useSafeAreaInsets();
  const [available, setAvailable] = useState(profile?.advisor_available ?? true);
  const [toggling, setToggling] = useState(false);
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const toggleFAAST = async (value: boolean) => {
    setToggling(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const { error } = await supabase
      .from('profiles')
      .update({ advisor_available: value })
      .eq('id', user!.id);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setAvailable(value);
      await refreshProfile();
    }
    setToggling(false);
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <LinearGradient colors={[COLORS.background, COLORS.surface, COLORS.background]} style={StyleSheet.absoluteFill} />
      <View style={styles.header}>
        <ThemedText variant="h2">Advisor Profile</ThemedText>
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
          <LinearGradient colors={[COLORS.gold, '#D97706']} style={styles.avatar}>
            <Feather name="star" size={36} color={COLORS.black} />
          </LinearGradient>
          <ThemedText variant="h2" style={{ marginTop: 12 }}>{profile?.display_name ?? 'Advisor'}</ThemedText>
          <ThemedText variant="bodySmall" color={COLORS.textSecondary}>{user?.email}</ThemedText>
          <View style={styles.advisorBadge}>
            <Feather name="star" size={12} color={COLORS.gold} />
            <ThemedText variant="caption" color={COLORS.gold} style={{ marginLeft: 4, fontFamily: 'Inter_600SemiBold' }}>LEGACY ADVISOR</ThemedText>
          </View>
        </View>

        {/* FAAST Toggle */}
        <View style={styles.section}>
          <ThemedText variant="label" color={COLORS.textSecondary} style={styles.sectionTitle}>FAAST — AVAILABILITY</ThemedText>
          <View style={styles.faastRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.faastHeader}>
                <Feather name="zap" size={18} color={available ? COLORS.gold : COLORS.textSecondary} />
                <ThemedText variant="h3" style={{ marginLeft: 8 }}>
                  {available ? 'Available' : 'Unavailable'}
                </ThemedText>
              </View>
              <ThemedText variant="bodySmall" color={COLORS.textSecondary} style={{ marginTop: 4 }}>
                {available
                  ? 'Clients can book live sessions with you'
                  : 'Live chat booking is disabled for clients'}
              </ThemedText>
            </View>
            <Switch
              value={available}
              onValueChange={toggleFAAST}
              disabled={toggling}
              trackColor={{ false: COLORS.border, true: COLORS.gold }}
              thumbColor={COLORS.white}
            />
          </View>
          <View style={[styles.statusRow, { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 12, marginTop: 12 }]}>
            <View style={[styles.dot, { backgroundColor: profile?.is_online ? COLORS.success : COLORS.textSecondary }]} />
            <ThemedText variant="body" color={profile?.is_online ? COLORS.success : COLORS.textSecondary}>
              {profile?.is_online ? 'Online' : 'Offline'}
            </ThemedText>
          </View>
        </View>

        {/* Info */}
        <View style={styles.section}>
          <ThemedText variant="label" color={COLORS.textSecondary} style={styles.sectionTitle}>ACCOUNT INFO</ThemedText>
          <View style={styles.row}>
            <Feather name="mail" size={16} color={COLORS.textSecondary} />
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ marginLeft: 10 }}>{user?.email}</ThemedText>
          </View>
        </View>

        <MysticButton onPress={handleSignOut} label="Sign Out" variant="danger" />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingHorizontal: 20, paddingVertical: 16 },
  content: { paddingHorizontal: 20, gap: 20 },
  avatarSection: { alignItems: 'center', paddingVertical: 20 },
  avatar: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
  advisorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gold + '22',
    borderWidth: 1,
    borderColor: COLORS.gold + '44',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    marginTop: 8,
  },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  sectionTitle: { marginBottom: 12 },
  faastRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  faastHeader: { flexDirection: 'row', alignItems: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
