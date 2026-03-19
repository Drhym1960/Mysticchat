import React, { useEffect, useState, useRef } from 'react';
import {
  View, StyleSheet, ScrollView, ActivityIndicator, Alert,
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
  due_at: string | null;
  delivered_at: string | null;
  delivered_video_url: string | null;
  services: { title: string; type: string } | null;
}

const statusConfig = {
  pending: { label: 'Pending Review', color: COLORS.warning, icon: 'clock' as const },
  in_progress: { label: 'In Progress', color: COLORS.accent, icon: 'loader' as const },
  delivered: { label: 'Delivered', color: COLORS.success, icon: 'check-circle' as const },
  expired: { label: 'Expired', color: COLORS.textSecondary, icon: 'x-circle' as const },
  cancelled: { label: 'Cancelled', color: COLORS.error, icon: 'x-circle' as const },
};

function useCountdown(dueAt: string | null) {
  const [timeLeft, setTimeLeft] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!dueAt) return;
    const update = () => {
      const left = Math.max(0, Math.floor((new Date(dueAt).getTime() - Date.now()) / 1000));
      setTimeLeft(left);
    };
    update();
    timerRef.current = setInterval(update, 1000);
    return () => { timerRef.current && clearInterval(timerRef.current); };
  }, [dueAt]);

  return timeLeft;
}

function formatCountdown(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`;
  return `${String(s).padStart(2, '0')}s`;
}

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from('orders')
        .select('*, services(title, type)')
        .eq('id', id)
        .single();
      if (data) setOrder(data as any);
      setLoading(false);
    };
    if (id) load();

    const channel = supabase
      .channel(`order-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${id}` }, (payload) => {
        setOrder(prev => prev ? { ...prev, ...payload.new } : null);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id]);

  const timeLeft = useCountdown(order?.due_at ?? null);

  if (loading || !order) {
    return (
      <View style={[styles.center, { backgroundColor: COLORS.background }]}>
        <ActivityIndicator color={COLORS.accent} size="large" />
      </View>
    );
  }

  const cfg = statusConfig[order.status];
  const date = new Date(order.created_at).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const isActive = order.status === 'pending' || order.status === 'in_progress';
  const isOverdue = isActive && order.due_at && timeLeft === 0;
  const urgency = isActive && timeLeft > 0 && timeLeft < 600; // under 10 min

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
      >
        <View style={styles.nav}>
          <Feather name="arrow-left" size={24} color={COLORS.text} onPress={() => router.back()} />
          <ThemedText variant="h3">Order Details</ThemedText>
          <View style={{ width: 24 }} />
        </View>

        {/* Status card */}
        <LinearGradient
          colors={['#2D1B69', '#1A0E3A']}
          style={styles.statusCard}
        >
          <View style={[styles.statusBadge, { backgroundColor: cfg.color + '22', borderColor: cfg.color + '55' }]}>
            <Feather name={cfg.icon} size={16} color={cfg.color} />
            <ThemedText variant="label" style={{ color: cfg.color, marginLeft: 6, fontFamily: 'Inter_600SemiBold' }}>
              {cfg.label}
            </ThemedText>
          </View>
          {order.services && (
            <ThemedText variant="h2" style={{ textAlign: 'center', marginTop: 12 }}>
              {(order.services as any).title}
            </ThemedText>
          )}
          <ThemedText variant="bodySmall" color={COLORS.textSecondary} style={{ marginTop: 4 }}>
            {date}
          </ThemedText>
        </LinearGradient>

        {/* Delivery countdown */}
        {isActive && order.due_at && (
          <View style={[styles.countdownCard, {
            borderColor: isOverdue ? COLORS.error + '55' : urgency ? COLORS.warning + '55' : COLORS.cardBorder,
            backgroundColor: isOverdue ? COLORS.error + '11' : urgency ? COLORS.warning + '11' : COLORS.surface,
          }]}>
            <View style={styles.countdownRow}>
              <View style={{ flex: 1 }}>
                <ThemedText variant="label" color={COLORS.textSecondary}>
                  {order.express_selected ? 'EXPRESS DELIVERY' : 'STANDARD DELIVERY'}
                </ThemedText>
                <ThemedText variant="bodySmall" color={isOverdue ? COLORS.error : urgency ? COLORS.warning : COLORS.textSecondary} style={{ marginTop: 2 }}>
                  {isOverdue ? 'Overdue — advisor notified' : 'Time remaining for delivery'}
                </ThemedText>
              </View>
              <View style={styles.timerBox}>
                {order.express_selected && (
                  <Feather name="zap" size={13} color={COLORS.gold} style={{ marginBottom: 2 }} />
                )}
                {isOverdue ? (
                  <ThemedText style={{ color: COLORS.error, fontFamily: 'Inter_700Bold', fontSize: 20 }}>--:--</ThemedText>
                ) : (
                  <ThemedText style={{
                    color: urgency ? COLORS.warning : COLORS.accent,
                    fontFamily: 'Inter_700Bold',
                    fontSize: 20,
                  }}>
                    {formatCountdown(timeLeft)}
                  </ThemedText>
                )}
              </View>
            </View>
          </View>
        )}

        {/* Question */}
        {order.question_text && (
          <View style={styles.section}>
            <ThemedText variant="label" color={COLORS.textSecondary} style={{ marginBottom: 8 }}>YOUR QUESTION</ThemedText>
            <ThemedText variant="body">{order.question_text}</ThemedText>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.row}>
            <ThemedText variant="label" color={COLORS.textSecondary}>Total Paid</ThemedText>
            <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_700Bold', fontSize: 16 }}>
              ${order.total_price.toFixed(2)}
            </ThemedText>
          </View>
          {order.express_selected && (
            <View style={[styles.row, { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border }]}>
              <ThemedText variant="label" color={COLORS.textSecondary}>Delivery</ThemedText>
              <View style={styles.expressBadge}>
                <Feather name="zap" size={11} color={COLORS.gold} />
                <ThemedText variant="caption" style={{ color: COLORS.gold, fontFamily: 'Inter_600SemiBold', marginLeft: 3 }}>
                  Express · 59 min
                </ThemedText>
              </View>
            </View>
          )}
          {!order.express_selected && (
            <View style={[styles.row, { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border }]}>
              <ThemedText variant="label" color={COLORS.textSecondary}>Delivery</ThemedText>
              <View style={styles.standardBadge}>
                <Feather name="clock" size={11} color={COLORS.textSecondary} />
                <ThemedText variant="caption" style={{ color: COLORS.textSecondary, marginLeft: 3 }}>
                  Standard · 15 hrs
                </ThemedText>
              </View>
            </View>
          )}
        </View>

        {/* Video delivery */}
        {order.status === 'delivered' && order.delivered_video_url && (
          <View style={styles.section}>
            <ThemedText variant="h3" style={{ marginBottom: 12 }}>Your Reading</ThemedText>
            <MysticButton
              onPress={() => Alert.alert('Video', 'Video player would open here with expo-av')}
              label="Watch Video Reading"
              variant="gold"
            />
          </View>
        )}

        <View style={styles.actions}>
          <MysticButton
            onPress={() => router.push({ pathname: '/(client)/messages/[orderId]', params: { orderId: id } })}
            label="Message Advisor"
            variant="ghost"
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { paddingHorizontal: 20, gap: 16 },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  statusCard: {
    borderRadius: 20, padding: 24, alignItems: 'center',
    borderWidth: 1, borderColor: COLORS.cardBorder, gap: 4,
  },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1,
  },
  countdownCard: {
    borderRadius: 16, padding: 16, borderWidth: 1,
  },
  countdownRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  timerBox: { alignItems: 'center' },
  section: {
    backgroundColor: COLORS.surface, borderRadius: 16,
    padding: 16, borderWidth: 1, borderColor: COLORS.cardBorder,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  expressBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.gold + '22',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
  },
  standardBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.surface2,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
  },
  actions: { gap: 12 },
});
