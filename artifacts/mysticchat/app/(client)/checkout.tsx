import React, { useState } from 'react';
import {
  View, StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { createPaymentIntent } from '@/lib/api';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';

export default function CheckoutScreen() {
  const { kind, id } = useLocalSearchParams<{ kind: 'order' | 'live_chat'; id: string }>();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);

  const handlePay = async () => {
    setLoading(true);
    try {
      const data = await createPaymentIntent({ kind: kind as any, id });
      // In a full implementation with @stripe/stripe-react-native, 
      // we'd present the PaymentSheet here using:
      // await initPaymentSheet({ paymentIntentClientSecret: data.paymentIntentClientSecret, ... });
      // await presentPaymentSheet();
      // For now show a confirmation dialog
      Alert.alert(
        'Payment Ready',
        `Payment intent created. In the full build, this would open the Stripe PaymentSheet.\n\nPayment Intent: ${data.paymentIntentClientSecret?.substring(0, 20)}...`,
        [
          {
            text: 'Simulate Success',
            onPress: () => {
              if (kind === 'live_chat') {
                router.replace({ pathname: '/(client)/live-chat/connecting', params: { sessionId: id } });
              } else {
                router.replace('/(client)/orders');
              }
            },
          },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
    } catch (err: any) {
      Alert.alert('Payment Error', err.message || 'Could not initialize payment');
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
      <View style={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 32 }]}>
        <Feather name="arrow-left" size={24} color={COLORS.text} onPress={() => router.back()} />

        <View style={styles.center}>
          <LinearGradient
            colors={[COLORS.primary + '33', COLORS.primary + '11']}
            style={styles.iconCircle}
          >
            <Feather name="credit-card" size={40} color={COLORS.accent} />
          </LinearGradient>
          <ThemedText variant="h2" style={{ textAlign: 'center', marginTop: 20 }}>Secure Checkout</ThemedText>
          <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 8 }}>
            Your payment is encrypted and secure
          </ThemedText>

          <View style={styles.securityRow}>
            <Feather name="lock" size={14} color={COLORS.success} />
            <ThemedText variant="bodySmall" color={COLORS.success} style={{ marginLeft: 6 }}>
              Powered by Stripe
            </ThemedText>
          </View>
        </View>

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
  content: { flex: 1, paddingHorizontal: 24, gap: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
});
