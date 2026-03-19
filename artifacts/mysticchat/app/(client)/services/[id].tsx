import React, { useEffect, useState } from 'react';
import {
  View, StyleSheet, ScrollView, Switch, TextInput,
  Alert, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';

const EXPRESS_FEE = 10;
const STANDARD_HOURS = 15;
const EXPRESS_MINUTES = 59;

interface Service {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  base_price: number;
  type: 'order' | 'live' | 'video';
}

interface LivePricing {
  id: string;
  minutes: number;
  price: number;
}

export default function ServiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, user } = useAuth();
  const insets = useSafeAreaInsets();

  const [service, setService] = useState<Service | null>(null);
  const [livePricing, setLivePricing] = useState<LivePricing[]>([]);
  const [question, setQuestion] = useState('');
  const [expressSelected, setExpressSelected] = useState(false);
  const [selectedMinutes, setSelectedMinutes] = useState<LivePricing | null>(null);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);

  const freeAvailable = profile?.has_used_free_reading === false;

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.from('services').select('*').eq('id', id).single();
      if (data) setService(data);
      if (data?.type === 'live') {
        const { data: pricing } = await supabase
          .from('pricing_livechat')
          .select('*')
          .order('minutes');
        if (pricing) {
          setLivePricing(pricing);
          setSelectedMinutes(pricing[0] ?? null);
        }
      }
      setLoading(false);
    };
    if (id) load();
  }, [id]);

  if (loading || !service) {
    return (
      <View style={[styles.center, { backgroundColor: COLORS.background }]}>
        <ActivityIndicator color={COLORS.accent} size="large" />
      </View>
    );
  }

  const expressFee = expressSelected ? EXPRESS_FEE : 0;
  const totalPrice = service.type === 'live'
    ? (selectedMinutes?.price ?? 0)
    : service.base_price + expressFee;
  const isFree = freeAvailable && service.type === 'order';
  const finalPrice = isFree ? 0 : totalPrice;

  const deliveryLabel = expressSelected
    ? `Delivered in ${EXPRESS_MINUTES} minutes`
    : `Delivered within ${STANDARD_HOURS} hours`;

  const handleBook = async () => {
    if (service.type !== 'live' && !question.trim()) {
      Alert.alert('Question Required', 'Please enter your question for the reading.');
      return;
    }
    setBooking(true);
    try {
      const now = new Date();
      const dueAt = expressSelected
        ? new Date(now.getTime() + EXPRESS_MINUTES * 60 * 1000)
        : new Date(now.getTime() + STANDARD_HOURS * 60 * 60 * 1000);

      if (service.type === 'live') {
        const { data: sess, error } = await supabase
          .from('live_chat_sessions')
          .insert({
            client_id: user!.id,
            status: 'pending',
            minutes_purchased: selectedMinutes!.minutes,
            total_paid: finalPrice,
            paid: isFree,
          })
          .select()
          .single();
        if (error) throw new Error(error.message);
        if (finalPrice > 0) {
          router.push({ pathname: '/(client)/checkout', params: { kind: 'live_chat', id: sess.id } });
        } else {
          router.push({ pathname: '/(client)/live-chat/connecting', params: { sessionId: sess.id } });
        }
      } else {
        const { data: order, error } = await supabase
          .from('orders')
          .insert({
            client_id: user!.id,
            service_id: service.id,
            status: 'pending',
            question_text: question.trim(),
            base_price: service.base_price,
            express_fee: expressFee,
            total_price: finalPrice,
            express_selected: expressSelected,
            paid: isFree,
            due_at: dueAt.toISOString(),
          })
          .select()
          .single();
        if (error) throw new Error(error.message);
        if (finalPrice > 0) {
          router.push({ pathname: '/(client)/checkout', params: { kind: 'order', id: order.id } });
        } else {
          router.replace('/(client)/orders');
        }
      }
    } catch (err: any) {
      Alert.alert('Booking Failed', err.message);
    } finally {
      setBooking(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <LinearGradient
        colors={[COLORS.background, COLORS.surface, COLORS.background]}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Feather
          name="arrow-left"
          size={24}
          color={COLORS.text}
          onPress={() => router.back()}
          style={{ marginBottom: 16 }}
        />

        {/* Service header */}
        <LinearGradient
          colors={['#2D1B69', '#1A0E3A']}
          style={styles.serviceHeader}
        >
          <View style={[styles.typeIcon, { backgroundColor: COLORS.primary + '33' }]}>
            <Feather
              name={service.type === 'live' ? 'message-circle' : service.type === 'video' ? 'video' : 'star'}
              size={28}
              color={COLORS.accent}
            />
          </View>
          <ThemedText variant="h2" style={{ textAlign: 'center', marginTop: 12 }}>{service.title}</ThemedText>
          {service.description && (
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 8, lineHeight: 22 }}>
              {service.description}
            </ThemedText>
          )}
          {isFree && (
            <View style={styles.freePill}>
              <Feather name="gift" size={14} color={COLORS.gold} />
              <ThemedText variant="bodySmall" style={{ color: COLORS.gold, fontFamily: 'Inter_600SemiBold', marginLeft: 6 }}>
                Your FREE reading!
              </ThemedText>
            </View>
          )}
        </LinearGradient>

        {/* Live chat pricing */}
        {service.type === 'live' && livePricing.length > 0 && (
          <View style={styles.section}>
            <ThemedText variant="h3" style={{ marginBottom: 12 }}>Select Duration</ThemedText>
            <View style={styles.pricingGrid}>
              {livePricing.map((p) => (
                <View
                  key={p.id}
                  style={[
                    styles.pricingOption,
                    selectedMinutes?.id === p.id && styles.pricingSelected,
                  ]}
                >
                  <Feather
                    name="check-circle"
                    size={16}
                    color={selectedMinutes?.id === p.id ? COLORS.accent : 'transparent'}
                    style={{ position: 'absolute', top: 8, right: 8 }}
                    onPress={() => setSelectedMinutes(p)}
                  />
                  <Feather name="clock" size={20} color={selectedMinutes?.id === p.id ? COLORS.accent : COLORS.textSecondary} />
                  <ThemedText variant="h3" color={selectedMinutes?.id === p.id ? COLORS.text : COLORS.textSecondary} style={{ marginTop: 4 }}>
                    {p.minutes} min
                  </ThemedText>
                  <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_600SemiBold', marginTop: 2 }}>
                    ${p.price.toFixed(2)}
                  </ThemedText>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Question input */}
        {service.type !== 'live' && (
          <View style={styles.section}>
            <ThemedText variant="h3" style={{ marginBottom: 12 }}>Your Question</ThemedText>
            <TextInput
              value={question}
              onChangeText={setQuestion}
              multiline
              numberOfLines={4}
              placeholder="What would you like to know? Be as specific as possible..."
              placeholderTextColor={COLORS.textSecondary}
              style={styles.questionInput}
            />
          </View>
        )}

        {/* Express option */}
        {service.type !== 'live' && !isFree && (
          <View style={styles.section}>
            <View style={styles.expressRow}>
              <View style={{ flex: 1 }}>
                <View style={styles.expressHeader}>
                  <Feather name="zap" size={16} color={COLORS.gold} />
                  <ThemedText variant="h3" style={{ marginLeft: 6 }}>Express Delivery</ThemedText>
                </View>
                <ThemedText variant="bodySmall" color={COLORS.textSecondary} style={{ marginTop: 2 }}>
                  +$10.00 — delivered in {EXPRESS_MINUTES} minutes
                </ThemedText>
              </View>
              <Switch
                value={expressSelected}
                onValueChange={setExpressSelected}
                trackColor={{ false: COLORS.border, true: COLORS.primary }}
                thumbColor={COLORS.white}
              />
            </View>
          </View>
        )}

        {/* Delivery window */}
        {service.type !== 'live' && (
          <View style={styles.deliveryBanner}>
            <Feather
              name={expressSelected ? 'zap' : 'clock'}
              size={15}
              color={expressSelected ? COLORS.gold : COLORS.textSecondary}
            />
            <ThemedText
              variant="bodySmall"
              color={expressSelected ? COLORS.gold : COLORS.textSecondary}
              style={{ marginLeft: 8, fontFamily: 'Inter_500Medium' }}
            >
              {deliveryLabel}
            </ThemedText>
          </View>
        )}

        {/* Price summary */}
        <View style={styles.priceSummary}>
          {service.type !== 'live' && (
            <View style={styles.priceRow}>
              <ThemedText variant="body" color={COLORS.textSecondary}>Base price</ThemedText>
              <ThemedText variant="body">${service.base_price.toFixed(2)}</ThemedText>
            </View>
          )}
          {expressFee > 0 && (
            <View style={styles.priceRow}>
              <ThemedText variant="body" color={COLORS.gold}>Express fee</ThemedText>
              <ThemedText variant="body" color={COLORS.gold}>+${expressFee.toFixed(2)}</ThemedText>
            </View>
          )}
          <View style={[styles.priceRow, { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 12, marginTop: 2 }]}>
            <ThemedText variant="h3">Total</ThemedText>
            {isFree ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ThemedText style={{ textDecorationLine: 'line-through', color: COLORS.textSecondary }}>
                  ${totalPrice.toFixed(2)}
                </ThemedText>
                <ThemedText style={{ color: COLORS.success, fontFamily: 'Inter_700Bold', fontSize: 18 }}>FREE</ThemedText>
              </View>
            ) : (
              <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_700Bold', fontSize: 18 }}>
                ${finalPrice.toFixed(2)}
              </ThemedText>
            )}
          </View>
        </View>

        <MysticButton
          onPress={handleBook}
          label={finalPrice === 0 ? 'Book Free Reading' : 'Continue to Payment'}
          loading={booking}
          style={{ marginTop: 8 }}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { paddingHorizontal: 20, gap: 20 },
  serviceHeader: {
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  typeIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  freePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gold + '22',
    borderWidth: 1,
    borderColor: COLORS.gold + '55',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 12,
  },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  pricingGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pricingOption: {
    flex: 1,
    minWidth: '28%',
    backgroundColor: COLORS.surface2,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pricingSelected: { borderColor: COLORS.accent, backgroundColor: COLORS.primary + '22' },
  questionInput: {
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    color: COLORS.text,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    minHeight: 120,
    textAlignVertical: 'top',
  },
  expressRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  expressHeader: { flexDirection: 'row', alignItems: 'center' },
  deliveryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  priceSummary: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
