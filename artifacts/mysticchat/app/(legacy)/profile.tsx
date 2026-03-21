import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Switch, Modal, Alert, Platform, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';

const INFO_LINKS = [
  { label: 'About MysticChat', icon: 'moon', path: '/info/about' },
  { label: 'FAQ', icon: 'help-circle', path: '/info/faq' },
  { label: 'Privacy Policy', icon: 'shield', path: '/info/privacy' },
  { label: 'Terms of Use', icon: 'file-text', path: '/info/terms' },
];

export default function AdvisorProfileScreen() {
  const { profile, user, signOut, refreshProfile } = useAuth();
  const insets = useSafeAreaInsets();
  // Hydrate from profile every time it changes (handles app restart / realtime updates)
  const [available, setAvailable] = useState<boolean>(profile?.advisor_available ?? false);
  const [toggling, setToggling] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  // Keep local state in sync whenever profile refreshes
  React.useEffect(() => {
    if (profile) setAvailable(profile.advisor_available);
  }, [profile?.advisor_available]);

  const toggleFAAST = async (value: boolean) => {
    // Optimistic update — show change immediately before network call
    setAvailable(value);
    setToggling(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const { error } = await supabase
      .from('profiles')
      .update({ advisor_available: value })
      .eq('id', user!.id);
    if (error) {
      // Revert on failure
      setAvailable(!value);
      Alert.alert('Error', error.message);
    } else {
      await refreshProfile();
    }
    setToggling(false);
  };

  const handleSignOut = () => setShowSignOutConfirm(true);

  const confirmSignOut = async () => {
    setShowSignOutConfirm(false);
    // Navigate away first so screens don't try to render with null profile
    router.replace('/auth/login');
    await signOut();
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
          { paddingBottom: Platform.OS === 'web' ? 80 : insets.bottom + 80 },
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
            <ThemedText variant="caption" color={COLORS.gold} style={{ marginLeft: 4, fontFamily: 'Inter_600SemiBold' }}>
              LEGACY ADVISOR
            </ThemedText>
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
                  {available ? 'Available for Live Chat' : 'Unavailable'}
                </ThemedText>
              </View>
              <ThemedText variant="bodySmall" color={COLORS.textSecondary} style={{ marginTop: 4 }}>
                {available
                  ? 'Clients can book live sessions with you now'
                  : 'Live chat booking is disabled for all clients'}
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
            <View style={[styles.dot, { backgroundColor: available ? COLORS.success : COLORS.textSecondary }]} />
            <ThemedText variant="body" color={available ? COLORS.success : COLORS.textSecondary}>
              {available ? 'Available' : 'Offline'}
            </ThemedText>
          </View>
        </View>

        {/* Account info */}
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

        {/* Info & Legal links */}
        <View style={styles.section}>
          <ThemedText variant="label" color={COLORS.textSecondary} style={styles.sectionTitle}>INFORMATION & LEGAL</ThemedText>
          {INFO_LINKS.map((link, i) => (
            <Pressable
              key={link.path}
              style={[styles.infoLink, i < INFO_LINKS.length - 1 && styles.infoLinkBorder]}
              onPress={() => router.push(link.path as any)}
            >
              <View style={styles.infoLinkLeft}>
                <View style={styles.infoLinkIcon}>
                  <Feather name={link.icon as any} size={16} color={COLORS.gold} />
                </View>
                <ThemedText variant="body">{link.label}</ThemedText>
              </View>
              <Feather name="chevron-right" size={18} color={COLORS.textSecondary} />
            </Pressable>
          ))}
        </View>

        <MysticButton onPress={handleSignOut} label="Sign Out" variant="danger" />
      </ScrollView>

      {/* Sign Out Confirmation Modal */}
      <Modal visible={showSignOutConfirm} transparent animationType="fade" onRequestClose={() => setShowSignOutConfirm(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowSignOutConfirm(false)}>
          <View style={styles.confirmBox}>
            <LinearGradient colors={['#1A0A3A', '#0F0A1E']} style={StyleSheet.absoluteFill} />
            <View style={[styles.confirmIconRing, { borderColor: '#EF4444' + '44' }]}>
              <Feather name="log-out" size={28} color="#EF4444" />
            </View>
            <ThemedText variant="h2" style={{ marginTop: 16, textAlign: 'center' }}>Sign Out?</ThemedText>
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 8, marginBottom: 24 }}>
              You will be returned to the login screen.
            </ThemedText>
            <View style={styles.confirmButtons}>
              <MysticButton onPress={() => setShowSignOutConfirm(false)} label="Cancel" variant="ghost" style={{ flex: 1 }} />
              <MysticButton onPress={confirmSignOut} label="Sign Out" variant="danger" style={{ flex: 1 }} />
            </View>
          </View>
        </Pressable>
      </Modal>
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
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.gold + '22', borderWidth: 1, borderColor: COLORS.gold + '44',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, marginTop: 8,
  },
  section: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.cardBorder },
  sectionTitle: { marginBottom: 12 },
  faastRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  faastHeader: { flexDirection: 'row', alignItems: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', alignItems: 'center' },
  infoLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  infoLinkBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  infoLinkLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoLinkIcon: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: COLORS.gold + '22', alignItems: 'center', justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1, justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  confirmBox: {
    margin: 32, borderRadius: 24, padding: 28, overflow: 'hidden',
    alignItems: 'center', borderWidth: 1, borderColor: COLORS.cardBorder,
  },
  confirmIconRing: {
    width: 64, height: 64, borderRadius: 32,
    borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
  confirmButtons: { flexDirection: 'row', gap: 12, width: '100%' },
});
