import React, { useEffect, useState } from 'react';
import {
  View, StyleSheet, FlatList, RefreshControl, Pressable, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';

interface Order {
  id: string;
  status: 'pending' | 'in_progress' | 'delivered' | 'expired' | 'cancelled';
  question_text: string | null;
  total_price: number;
  express_selected: boolean;
  paid: boolean;
  created_at: string;
  profiles: { display_name: string | null } | null;
  services: { title: string; slug: string } | null;
}

type Tab = 'pending' | 'in_progress' | 'delivered';

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'pending', label: 'Queue', icon: 'inbox' },
  { key: 'in_progress', label: 'In Progress', icon: 'clock' },
  { key: 'delivered', label: 'Delivered', icon: 'check-circle' },
];

const STATUS_COLOR: Record<string, string> = {
  pending: COLORS.warning,
  in_progress: COLORS.accent,
  delivered: COLORS.success,
};

function OrderCard({ order, onPress }: { order: Order; onPress: () => void }) {
  const clientName = (order.profiles as any)?.display_name ?? 'Client';
  const svcTitle = (order.services as any)?.title ?? 'Reading';
  const color = STATUS_COLOR[order.status] ?? COLORS.textSecondary;
  const timeAgo = (() => {
    const diff = Date.now() - new Date(order.created_at).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  })();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <LinearGradient colors={['#1A0A3A', '#130836']} style={StyleSheet.absoluteFill} borderRadius={16} />
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <ThemedText variant="h3" numberOfLines={1}>{clientName}</ThemedText>
          <ThemedText variant="bodySmall" color={COLORS.accent} numberOfLines={1} style={{ marginTop: 2 }}>
            {svcTitle}
          </ThemedText>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_700Bold', fontSize: 16 }}>
            ${order.total_price.toFixed(2)}
          </ThemedText>
          {order.express_selected && (
            <View style={styles.expressBadge}>
              <Feather name="zap" size={10} color={COLORS.gold} />
              <ThemedText variant="caption" color={COLORS.gold} style={{ marginLeft: 3, fontFamily: 'Inter_600SemiBold' }}>Express</ThemedText>
            </View>
          )}
        </View>
      </View>

      {order.question_text ? (
        <ThemedText variant="bodySmall" color={COLORS.textSecondary} numberOfLines={2} style={styles.question}>
          {order.question_text}
        </ThemedText>
      ) : null}

      <View style={styles.cardBottom}>
        <View style={[styles.paidBadge, {
          borderColor: order.paid ? COLORS.success + '55' : COLORS.warning + '55',
          backgroundColor: order.paid ? COLORS.success + '22' : COLORS.warning + '22',
        }]}>
          <Feather name={order.paid ? 'check' : 'clock'} size={10} color={order.paid ? COLORS.success : COLORS.warning} />
          <ThemedText variant="caption" color={order.paid ? COLORS.success : COLORS.warning} style={{ marginLeft: 4, fontFamily: 'Inter_600SemiBold' }}>
            {order.paid ? 'Paid' : 'Awaiting payment'}
          </ThemedText>
        </View>
        <ThemedText variant="caption" color={COLORS.textSecondary}>{timeAgo}</ThemedText>
        <Feather name="chevron-right" size={16} color={color} />
      </View>
    </Pressable>
  );
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<Tab>('pending');
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const load = async () => {
    const { data } = await supabase
      .from('orders')
      .select('*, profiles(display_name), services(title, slug)')
      .order('express_selected', { ascending: false })
      .order('created_at', { ascending: true });
    if (data) setAllOrders(data as any);
    setRefreshing(false);
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const channel = supabase
      .channel('advisor-dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const counts = {
    pending: allOrders.filter(o => o.status === 'pending').length,
    in_progress: allOrders.filter(o => o.status === 'in_progress').length,
    delivered: allOrders.filter(o => o.status === 'delivered').length,
  };

  const orders = allOrders.filter(o => o.status === tab);

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <LinearGradient colors={[COLORS.background, COLORS.surface, COLORS.background]} style={StyleSheet.absoluteFill} />

      <View style={styles.header}>
        <View>
          <ThemedText variant="h2">Dashboard</ThemedText>
          {counts.pending > 0 && (
            <ThemedText variant="bodySmall" color={COLORS.warning}>
              {counts.pending} new {counts.pending === 1 ? 'order' : 'orders'} waiting
            </ThemedText>
          )}
        </View>
        <LinearGradient colors={[COLORS.gold + '33', COLORS.gold + '11']} style={styles.advisorBadge}>
          <Feather name="star" size={12} color={COLORS.gold} />
          <ThemedText variant="caption" color={COLORS.gold} style={{ marginLeft: 4, fontFamily: 'Inter_600SemiBold' }}>ADVISOR</ThemedText>
        </LinearGradient>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        {TABS.map(t => {
          const active = tab === t.key;
          const count = counts[t.key];
          return (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[styles.tab, active && styles.tabActive]}
            >
              <ThemedText
                variant="label"
                color={active ? COLORS.accent : COLORS.textSecondary}
                style={{ fontFamily: active ? 'Inter_600SemiBold' : 'Inter_400Regular' }}
              >
                {t.label}
              </ThemedText>
              {count > 0 && (
                <View style={[styles.countBadge, {
                  backgroundColor: active ? COLORS.accent : COLORS.textSecondary,
                }]}>
                  <ThemedText style={{ color: '#fff', fontSize: 10, fontFamily: 'Inter_700Bold' }}>{count}</ThemedText>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={orders}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <OrderCard
            order={item}
            onPress={() => router.push({ pathname: '/(legacy)/orders/[id]', params: { id: item.id } })}
          />
        )}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: Platform.OS === 'web' ? 34 : insets.bottom + 20 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.gold} />
        }
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Feather name={tab === 'pending' ? 'inbox' : tab === 'in_progress' ? 'clock' : 'check-circle'} size={48} color={COLORS.textSecondary} />
            <ThemedText variant="h3" color={COLORS.textSecondary} style={{ marginTop: 16, textAlign: 'center' }}>
              {tab === 'pending' ? 'Queue is clear' : tab === 'in_progress' ? 'Nothing in progress' : 'No delivered orders yet'}
            </ThemedText>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 16,
  },
  advisorBadge: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 20, borderWidth: 1, borderColor: COLORS.gold + '44',
  },
  tabRow: {
    flexDirection: 'row', paddingHorizontal: 20, marginBottom: 12, gap: 8,
  },
  tab: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1, borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  tabActive: {
    borderColor: COLORS.accent + '88', backgroundColor: COLORS.accent + '22',
  },
  countBadge: {
    minWidth: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
  },
  list: { paddingHorizontal: 20, gap: 10 },
  card: {
    borderRadius: 16, padding: 16, overflow: 'hidden',
    borderWidth: 1, borderColor: COLORS.cardBorder, gap: 10,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  question: { borderLeftWidth: 2, borderLeftColor: COLORS.accent + '66', paddingLeft: 10 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  expressBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.gold + '22', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10,
  },
  paidBadge: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, borderWidth: 1, marginRight: 'auto',
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
});
