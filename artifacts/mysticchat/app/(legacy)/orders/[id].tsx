import React, { useEffect, useState } from 'react';
import {
  View, StyleSheet, ScrollView, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';

interface Order {
  id: string;
  status: 'pending' | 'in_progress' | 'delivered' | 'expired' | 'cancelled';
  question_text: string | null;
  total_price: number;
  express_selected: boolean;
  paid: boolean;
  created_at: string;
  services: { title: string; type: string } | null;
  profiles: { display_name: string | null } | null;
}

export default function AdvisorOrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [videoUrl, setVideoUrl] = useState('');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from('orders')
        .select('*, services(title, type), profiles(display_name)')
        .eq('id', id)
        .single();
      if (data) setOrder(data as any);
      setLoading(false);
    };
    if (id) load();
  }, [id]);

  const updateStatus = async (status: Order['status']) => {
    setUpdating(true);
    const { error } = await supabase
      .from('orders')
      .update({ status, ...(status === 'delivered' ? { delivered_at: new Date().toISOString() } : {}) })
      .eq('id', id);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setOrder(prev => prev ? { ...prev, status } : null);
    }
    setUpdating(false);
  };

  const deliverWithVideo = async () => {
    if (!videoUrl.trim()) {
      Alert.alert('Video URL Required', 'Please enter a video URL to deliver');
      return;
    }
    setUpdating(true);
    const { error } = await supabase
      .from('orders')
      .update({ status: 'delivered', delivered_at: new Date().toISOString(), delivered_video_url: videoUrl.trim() })
      .eq('id', id);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setOrder(prev => prev ? { ...prev, status: 'delivered', delivered_video_url: videoUrl.trim() } : null);
    }
    setUpdating(false);
  };

  if (loading || !order) {
    return (
      <View style={[styles.center, { backgroundColor: COLORS.background }]}>
        <ActivityIndicator color={COLORS.gold} size="large" />
      </View>
    );
  }

  const clientName = (order.profiles as any)?.display_name ?? 'Client';
  const serviceType = (order.services as any)?.type;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <LinearGradient colors={[COLORS.background, COLORS.surface, COLORS.background]} style={StyleSheet.absoluteFill} />
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32 },
        ]}
      >
        <View style={styles.nav}>
          <Feather name="arrow-left" size={24} color={COLORS.text} onPress={() => router.back()} />
          <ThemedText variant="h3">Manage Order</ThemedText>
          <View style={{ width: 24 }} />
        </View>

        <LinearGradient colors={['#2D1B69', '#1A0E3A']} style={styles.infoCard}>
          <ThemedText variant="label" color={COLORS.textSecondary}>CLIENT</ThemedText>
          <ThemedText variant="h2" style={{ marginTop: 4 }}>{clientName}</ThemedText>
          {order.services && (
            <ThemedText variant="body" color={COLORS.accent} style={{ marginTop: 4 }}>
              {(order.services as any).title}
            </ThemedText>
          )}
          <View style={styles.tagRow}>
            {order.express_selected && (
              <View style={styles.expressBadge}>
                <Feather name="zap" size={11} color={COLORS.gold} />
                <ThemedText variant="caption" style={{ color: COLORS.gold, marginLeft: 3 }}>Express</ThemedText>
              </View>
            )}
            <View style={[styles.paidBadge, { borderColor: order.paid ? COLORS.success + '55' : COLORS.warning + '55', backgroundColor: order.paid ? COLORS.success + '22' : COLORS.warning + '22' }]}>
              <Feather name={order.paid ? 'check' : 'clock'} size={11} color={order.paid ? COLORS.success : COLORS.warning} />
              <ThemedText variant="caption" style={{ color: order.paid ? COLORS.success : COLORS.warning, marginLeft: 3 }}>
                {order.paid ? 'Paid' : 'Unpaid'}
              </ThemedText>
            </View>
            <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_700Bold' }}>${order.total_price.toFixed(2)}</ThemedText>
          </View>
        </LinearGradient>

        {order.question_text && (
          <View style={styles.section}>
            <ThemedText variant="label" color={COLORS.textSecondary} style={{ marginBottom: 8 }}>CLIENT QUESTION</ThemedText>
            <ThemedText variant="body">{order.question_text}</ThemedText>
          </View>
        )}

        {/* Actions */}
        <View style={styles.section}>
          <ThemedText variant="label" color={COLORS.textSecondary} style={{ marginBottom: 12 }}>ACTIONS</ThemedText>
          <View style={styles.actions}>
            {order.status === 'pending' && (
              <MysticButton
                onPress={() => updateStatus('in_progress')}
                label="Start Reading"
                loading={updating}
              />
            )}
            {order.status === 'in_progress' && serviceType !== 'video' && (
              <MysticButton
                onPress={() => updateStatus('delivered')}
                label="Mark Delivered"
                variant="gold"
                loading={updating}
              />
            )}
            {order.status === 'in_progress' && serviceType === 'video' && (
              <>
                <TextInput
                  value={videoUrl}
                  onChangeText={setVideoUrl}
                  placeholder="Paste video URL..."
                  placeholderTextColor={COLORS.textSecondary}
                  style={styles.videoInput}
                />
                <MysticButton
                  onPress={deliverWithVideo}
                  label="Deliver Video"
                  variant="gold"
                  loading={updating}
                />
              </>
            )}
            {['pending', 'in_progress'].includes(order.status) && (
              <MysticButton
                onPress={() => updateStatus('cancelled')}
                label="Cancel Order"
                variant="danger"
                loading={updating}
              />
            )}
          </View>
        </View>

        <MysticButton
          onPress={() => router.push({ pathname: '/(legacy)/messages/[orderId]', params: { orderId: id } })}
          label="Message Client"
          variant="ghost"
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { paddingHorizontal: 20, gap: 16 },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  infoCard: {
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    gap: 2,
  },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  expressBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gold + '22',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
  },
  paidBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  actions: { gap: 10 },
  videoInput: {
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
  },
});
