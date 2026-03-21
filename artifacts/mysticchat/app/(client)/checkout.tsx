import React, { useState } from 'react';
import {
  View, StyleSheet, Alert, ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { usePaymentSheet } from '@/hooks/usePaymentSheet';

import { createPaymentIntent } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';

export default function CheckoutScreen() {
  const { kind, id } = useLocalSearchParams<{ kind: 'order' | 'live_chat'; id: string }>();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const { initPaymentSheet, presentPaymentSheet } = usePaymentSheet();

  const handlePay = async () => {
    setLoading(true);
    try {
      const data = await createPaymentIntent({ kind: kind as 'order' | 'live_chat', id });

      const { error: initError } = await initPaymentSheet({
        paymentIntentClientSecret: data.paymentIntentClientSecret,
        merchantDisplayName: 'MysticChat',
        style: 'alwaysDark',
        appearance: {
          colors: {
            primary: '#8B5CF6',
            background: '#1A0A3A',
            componentBackground: '#2D1B69',
            componentBorder: '#7C3AED4D',
            componentDivider: '#2D1F4E',
            primaryText: '#F5F3FF',
            secondaryText: '#A89EC4',
            componentText: '#F5F3FF',
            placeholderText: '#A89EC4',
            icon: '#A89EC4',
            error: '#EF4444',
          },
        },
      });

      if (initError) {
        Alert.alert('Payment Setup Failed', initError.message);
        return;
      }

      const { error: presentError } = await presentPaymentSheet();

      if (presentError) {
        if ((presentError as any).code !== 'Canceled') {
          Alert.alert('Payment Failed', presentError.message);
        }
        return;
      }

      // Payment succeeded — mark as paid in DB immediately (webhook also does this)
      if (kind === 'order') {
        await supabase.from('orders').update({ paid: true }).eq('id', id);
        router.replace('/(client)/orders');
      } else {
        await supabase.from('live_chat_sessions').update({ paid: true }).eq('id', id);
        router.replace({ pathname: '/(client)/live-chat/connecting', params: { sessionId: id } });
      }
    } catch (err: any) {
      Alert.alert('Payment Error', err.message || 'Could not initialize payment. Check your connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: COLORS.background }]}>
      <LinearGradient
        colors={[COLORS.background, COLORS.surface, COLORS.background]}
        style={StyleSheet.absoluteFill}
      />

      {/* Header bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <Feather name="arrow-left" size={24} color={COLORS.text} onPress={() => router.back()} />
      </View>

      {/* Scrollable centre content */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.center}>
          <LinearGradient
            colors={[COLORS.primary + '33', COLORS.primary + '11']}
            style={styles.iconCircle}
          >
            <Feather name="credit-card" size={40} color={COLORS.accent} />
          </LinearGradient>
          <ThemedText variant="h2" style={{ textAlign: 'center', marginTop: 20 }}>Secure Checkout</ThemedText>
          <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 8 }}>
            Your payment is encrypted and processed securely by Stripe
          </ThemedText>

          <View style={styles.securityRow}>
            <Feather name="lock" size={14} color={COLORS.success} />
            <ThemedText variant="bodySmall" color={COLORS.success} style={{ marginLeft: 6 }}>
              Powered by Stripe
            </ThemedText>
          </View>
        </View>
      </ScrollView>

      {/* Sticky footer — always visible above home indicator */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        <MysticButton
          onPress={handlePay}
          label="Pay Now"
          loading={loading}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    paddingHorizontal: 24,
    paddingBottom: 8,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 300,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  securityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    backgroundColor: COLORS.success + '11',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.success + '44',
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
});
