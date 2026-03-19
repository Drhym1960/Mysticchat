import React, { useState } from 'react';
import {
  View, StyleSheet, ScrollView, Alert, Modal, Pressable, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { usePaymentSheet } from '@/hooks/usePaymentSheet';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { createPaymentIntent } from '@/lib/api';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';

const CREDIT_AMOUNTS = [10, 20, 50, 100];

interface InfoLink {
  label: string;
  icon: string;
  path: string;
}

const INFO_LINKS: InfoLink[] = [
  { label: 'About MysticChat', icon: 'moon', path: '/info/about' },
  { label: 'FAQ', icon: 'help-circle', path: '/info/faq' },
  { label: 'Privacy Policy', icon: 'shield', path: '/info/privacy' },
  { label: 'Terms of Use', icon: 'file-text', path: '/info/terms' },
];

export default function ClientProfileScreen() {
  const { profile, user, signOut, refreshProfile } = useAuth();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const { initPaymentSheet, presentPaymentSheet } = usePaymentSheet();

  const [showAddCredits, setShowAddCredits] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
  const [addingCredits, setAddingCredits] = useState(false);

  const handleSignOut = () => setShowSignOutConfirm(true);

  const initials = profile?.display_name
    ? profile.display_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  const handleAddCredits = async () => {
    if (!selectedAmount) {
      Alert.alert('Select Amount', 'Please choose a credit amount to add.');
      return;
    }
    if (!user?.id) return;
    setAddingCredits(true);
    try {
      const data = await createPaymentIntent({
        kind: 'credits',
        userId: user.id,
        amount: selectedAmount,
      });

      const { error: initError } = await initPaymentSheet({
        paymentIntentClientSecret: data.paymentIntentClientSecret,
        merchantDisplayName: 'MysticChat',
        style: 'alwaysDark',
        appearance: {
          colors: {
            primary: COLORS.gold,
            background: '#1A0A3A',
            componentBackground: '#2D1B69',
            componentBorder: COLORS.cardBorder,
            componentDivider: COLORS.border,
            primaryText: COLORS.text,
            secondaryText: COLORS.textSecondary,
            componentText: COLORS.text,
            placeholderText: COLORS.textSecondary,
            icon: COLORS.textSecondary,
            error: COLORS.error,
          },
        },
      });

      if (initError) {
        Alert.alert('Payment Setup Failed', initError.message);
        return;
      }

      const { error: presentError } = await presentPaymentSheet();

      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Alert.alert('Payment Failed', presentError.message);
        }
        return;
      }

      // Payment succeeded — update balance immediately (webhook also updates as backup)
      const newBalance = (profile?.credit_balance ?? 0) + selectedAmount;
      await supabase.from('profiles').update({ credit_balance: newBalance }).eq('id', user.id);
      await supabase.from('credit_transactions').insert({
        user_id: user.id,
        amount: selectedAmount,
        type: 'credit',
        note: `Added $${selectedAmount} credit`,
        balance_after: newBalance,
      });

      await refreshProfile();
      setShowAddCredits(false);
      setSelectedAmount(null);
      Alert.alert('Credits Added!', `$${selectedAmount.toFixed(2)} has been added to your account balance.`);
    } catch (err: any) {
      Alert.alert('Failed', err.message || 'Could not process payment. Check your connection.');
    } finally {
      setAddingCredits(false);
    }
  };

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
          { paddingBottom: Platform.OS === 'web' ? 80 : insets.bottom + 80 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <LinearGradient colors={[COLORS.primary, '#4C1D95']} style={styles.avatar}>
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

        {/* Credit balance card */}
        <LinearGradient colors={['#1E0A4A', '#2D1B69']} style={styles.balanceCard}>
          <View style={styles.balanceRow}>
            <View>
              <ThemedText variant="label" color={COLORS.textSecondary}>Account Balance</ThemedText>
              <ThemedText style={{ fontSize: 32, fontFamily: 'Inter_700Bold', color: COLORS.gold, marginTop: 4 }}>
                ${(profile?.credit_balance ?? 0).toFixed(2)}
              </ThemedText>
            </View>
            <View style={styles.walletIcon}>
              <Feather name="credit-card" size={24} color={COLORS.gold} />
            </View>
          </View>
          <MysticButton
            onPress={() => setShowAddCredits(true)}
            label="Add Credits"
            variant="gold"
            small
            style={{ marginTop: 16 }}
          />
          <ThemedText variant="caption" color={COLORS.textSecondary} style={{ marginTop: 8, textAlign: 'center' }}>
            Minimum top-up: $10.00
          </ThemedText>
        </LinearGradient>

        {/* Free reading banner */}
        {profile?.has_used_free_reading === false && (
          <LinearGradient colors={[COLORS.gold + '33', COLORS.gold + '11']} style={styles.freeBanner}>
            <Feather name="gift" size={22} color={COLORS.gold} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <ThemedText variant="h3" color={COLORS.gold}>Free Reading Available</ThemedText>
              <ThemedText variant="bodySmall" color={COLORS.textSecondary} style={{ marginTop: 2 }}>
                You have 1 complimentary reading waiting for you
              </ThemedText>
            </View>
          </LinearGradient>
        )}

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
                  <Feather name={link.icon as any} size={16} color={COLORS.accent} />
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
          <View style={[styles.confirmBox]}>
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
              <MysticButton onPress={() => { setShowSignOutConfirm(false); signOut(); }} label="Sign Out" variant="danger" style={{ flex: 1 }} />
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* Add Credits Modal */}
      <Modal visible={showAddCredits} transparent animationType="slide" onRequestClose={() => setShowAddCredits(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <LinearGradient colors={['#1A0A3A', '#0F0A1E']} style={StyleSheet.absoluteFill} />
            <View style={styles.modalHandle} />

            <ThemedText variant="h2" style={{ marginBottom: 4 }}>Add Credits</ThemedText>
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ marginBottom: 24, textAlign: 'center' }}>
              Choose an amount to add to your account balance
            </ThemedText>

            <View style={styles.amountGrid}>
              {CREDIT_AMOUNTS.map((amt) => (
                <Pressable
                  key={amt}
                  style={[styles.amountOption, selectedAmount === amt && styles.amountSelected]}
                  onPress={() => setSelectedAmount(amt)}
                >
                  <ThemedText style={{
                    fontSize: 20,
                    fontFamily: 'Inter_700Bold',
                    color: selectedAmount === amt ? COLORS.gold : COLORS.text,
                  }}>
                    ${amt}
                  </ThemedText>
                  {selectedAmount === amt && (
                    <Feather name="check" size={14} color={COLORS.gold} style={{ position: 'absolute', top: 8, right: 8 }} />
                  )}
                </Pressable>
              ))}
            </View>

            <View style={styles.securityNote}>
              <Feather name="lock" size={12} color={COLORS.success} />
              <ThemedText variant="caption" color={COLORS.success} style={{ marginLeft: 6 }}>
                Secured by Stripe — your card details are never stored
              </ThemedText>
            </View>

            <View style={styles.modalActions}>
              <MysticButton
                onPress={handleAddCredits}
                label={addingCredits ? 'Processing...' : selectedAmount ? `Add $${selectedAmount}.00` : 'Select Amount'}
                variant="gold"
                loading={addingCredits}
              />
              <MysticButton
                onPress={() => { setShowAddCredits(false); setSelectedAmount(null); }}
                label="Cancel"
                variant="ghost"
              />
            </View>
          </View>
        </View>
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
  roleBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.accent + '22', borderWidth: 1, borderColor: COLORS.accent + '55',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, marginTop: 8,
  },
  balanceCard: {
    borderRadius: 20, padding: 20, borderWidth: 1, borderColor: COLORS.gold + '33',
  },
  balanceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  walletIcon: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: COLORS.gold + '22', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: COLORS.gold + '44',
  },
  freeBanner: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.gold + '44' },
  section: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.cardBorder },
  sectionTitle: { marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center' },
  infoLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  infoLinkBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  infoLinkLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoLinkIcon: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: COLORS.accent + '22', alignItems: 'center', justifyContent: 'center',
  },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  modalContent: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    padding: 24, paddingBottom: 40,
    overflow: 'hidden', alignItems: 'center',
    borderTopWidth: 1, borderColor: COLORS.cardBorder,
  },
  modalHandle: { width: 40, height: 4, backgroundColor: COLORS.border, borderRadius: 2, marginBottom: 24 },
  amountGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center', marginBottom: 16 },
  amountOption: {
    width: 130, paddingVertical: 20, borderRadius: 16,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border,
    alignItems: 'center', justifyContent: 'center',
  },
  amountSelected: { borderColor: COLORS.gold, backgroundColor: COLORS.gold + '15' },
  securityNote: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.success + '11',
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1, borderColor: COLORS.success + '33',
    marginBottom: 20,
  },
  modalActions: { width: '100%', gap: 10 },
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
