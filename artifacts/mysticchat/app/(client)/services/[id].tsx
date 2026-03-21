import React, { useEffect, useState } from 'react';
import {
  View, StyleSheet, ScrollView, Switch, TextInput,
  Alert, ActivityIndicator, Image,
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
import { getServiceLocalData } from '@/constants/servicesData';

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
  const { profile, user, refreshProfile } = useAuth();
  const insets = useSafeAreaInsets();

  const [service, setService] = useState<Service | null>(null);
  const [livePricing, setLivePricing] = useState<LivePricing[]>([]);
  const [question, setQuestion] = useState('');
  const [expressSelected, setExpressSelected] = useState(false);
  const [selectedMinutes, setSelectedMinutes] = useState<LivePricing | null>(null);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);
  const [advisorAvailable, setAdvisorAvailable] = useState(true);

  const freeAvailable = profile?.has_used_free_reading === false;

  useEffect(() => {
    // Reset form state every time we navigate to a different service
    setQuestion('');
    setExpressSelected(false);
    setSelectedMinutes(null);
    setService(null);
    setLoading(true);

    const load = async () => {
      const [{ data }, { data: statusData }] = await Promise.all([
        supabase.from('services').select('*').eq('id', id).single(),
        supabase.rpc('get_advisor_status'),
      ]);
      if (data) setService(data);
      if (statusData) setAdvisorAvailable((statusData as any).advisor_available ?? false);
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

  const local = getServiceLocalData(service.slug);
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
    if (service.type === 'live' && !advisorAvailable) {
      Alert.alert('Advisor Offline', 'The advisor is currently offline. Please check back later.');
      return;
    }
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
          // Free reading used — mark the flag immediately so it never shows again
          await supabase
            .from('profiles')
            .update({ has_used_free_reading: true })
            .eq('id', user!.id);
          await refreshProfile();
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
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Hero image */}
        <View style={styles.heroWrapper}>
          {local?.hero ? (
            <Image source={local.hero} style={styles.heroImage} resizeMode="cover" />
          ) : (
            <LinearGradient colors={['#2D1B69', '#1A0E3A']} style={styles.heroPlaceholder}>
              <Feather
                name={service.type === 'live' ? 'message-circle' : service.type === 'video' ? 'video' : 'star'}
                size={48}
                color={COLORS.accent}
              />
            </LinearGradient>
          )}
          {/* Dark fade at bottom of hero */}
          <LinearGradient
            colors={['transparent', COLORS.background]}
            style={styles.heroFade}
          />
          {/* Back button */}
          <View style={[styles.backBtn, { top: insets.top + 12 }]}>
            <Feather name="arrow-left" size={22} color={COLORS.text} onPress={() => router.back()} />
          </View>
          {isFree && (
            <View style={styles.freePill}>
              <Feather name="gift" size={13} color={COLORS.gold} />
              <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_600SemiBold', marginLeft: 5, fontSize: 13 }}>
                Your FREE reading!
              </ThemedText>
            </View>
          )}
        </View>

        {/* Title + full description */}
        <View style={styles.titleBlock}>
          <ThemedText variant="h2">{service.title}</ThemedText>
          <ThemedText
            variant="body"
            color={COLORS.textSecondary}
            style={{ marginTop: 10, lineHeight: 24 }}
          >
            {local?.fullDescription ?? service.description ?? ''}
          </ThemedText>
        </View>

        {/* Advisor offline warning for live chat */}
        {service.type === 'live' && !advisorAvailable && (
          <View style={styles.offlineBanner}>
            <Feather name="wifi-off" size={18} color={COLORS.textSecondary} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <ThemedText variant="label" color={COLORS.textSecondary} style={{ fontFamily: 'Inter_600SemiBold' }}>
                Advisor is Offline
              </ThemedText>
              <ThemedText variant="bodySmall" color={COLORS.textSecondary}>
                Live chat is unavailable right now. Check back later.
              </ThemedText>
            </View>
          </View>
        )}

        {/* Live chat pricing */}
        {service.type === 'live' && livePricing.length > 0 && (
          <View style={styles.section}>
            <ThemedText variant="h3" style={{ marginBottom: 12 }}>Select Duration</ThemedText>
            <View style={styles.pricingGrid}>
              {livePricing.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => setSelectedMinutes(p)}
                  style={[
                    styles.pricingOption,
                    selectedMinutes?.id === p.id && styles.pricingSelected,
                  ]}
                >
                  {selectedMinutes?.id === p.id && (
                    <Feather
                      name="check-circle"
                      size={16}
                      color={COLORS.accent}
                      style={{ position: 'absolute', top: 8, right: 8 }}
                    />
                  )}
                  <Feather name="clock" size={20} color={selectedMinutes?.id === p.id ? COLORS.accent : COLORS.textSecondary} />
                  <ThemedText variant="h3" color={selectedMinutes?.id === p.id ? COLORS.text : COLORS.textSecondary} style={{ marginTop: 4 }}>
                    {p.minutes} min
                  </ThemedText>
                  <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_600SemiBold', marginTop: 2 }}>
                    ${p.price.toFixed(2)}
                  </ThemedText>
                </Pressable>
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
          label={
            service.type === 'live' && !advisorAvailable
              ? 'Advisor Currently Offline'
              : finalPrice === 0
              ? 'Book Free Reading'
              : 'Continue to Payment'
          }
          loading={booking}
          disabled={service.type === 'live' && !advisorAvailable}
          style={{ marginTop: 8, opacity: service.type === 'live' && !advisorAvailable ? 0.5 : 1 }}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { gap: 16 },
  heroWrapper: {
    height: 320,
    position: 'relative',
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroFade: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 100,
  },
  backBtn: {
    position: 'absolute',
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  freePill: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderWidth: 1,
    borderColor: COLORS.gold + '88',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  titleBlock: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginHorizontal: 16,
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
    marginHorizontal: 16,
  },
  priceSummary: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginHorizontal: 16,
  },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginHorizontal: 16,
  },
});
