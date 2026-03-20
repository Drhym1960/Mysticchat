import React, { useEffect, useState } from 'react';
import {
  View, StyleSheet, ScrollView, RefreshControl, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';

interface EarningsRow {
  date: string;
  total: number;
  count: number;
}

interface ServiceEarning {
  title: string;
  total: number;
  count: number;
}

interface DeliveredOrder {
  id: string;
  total_price: number;
  delivered_at: string | null;
  created_at: string;
  services: { title: string } | null;
}

function StatCard({ label, value, icon, color }: { label: string; value: string; icon: string; color: string }) {
  return (
    <LinearGradient colors={[color + '22', color + '11']} style={statStyles.card}>
      <View style={[statStyles.iconRing, { borderColor: color + '44' }]}>
        <Feather name={icon as any} size={20} color={color} />
      </View>
      <ThemedText variant="h2" style={{ color, marginTop: 8 }}>{value}</ThemedText>
      <ThemedText variant="caption" color={COLORS.textSecondary} style={{ marginTop: 2 }}>{label}</ThemedText>
    </LinearGradient>
  );
}

const statStyles = StyleSheet.create({
  card: {
    flex: 1, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: COLORS.cardBorder,
    alignItems: 'center',
  },
  iconRing: {
    width: 44, height: 44, borderRadius: 22,
    borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
});

export default function EarningsScreen() {
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<DeliveredOrder[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const load = async () => {
    const { data } = await supabase
      .from('orders')
      .select('id, total_price, delivered_at, created_at, services(title)')
      .eq('status', 'delivered')
      .eq('paid', true)
      .order('created_at', { ascending: false });
    if (data) setOrders(data as any);
    setRefreshing(false);
  };

  useEffect(() => { load(); }, []);

  // Totals
  const totalEarnings = orders.reduce((s, o) => s + (o.total_price ?? 0), 0);

  // This week
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 6);
  weekStart.setHours(0, 0, 0, 0);
  const weekOrders = orders.filter(o => {
    const d = new Date(o.delivered_at ?? o.created_at);
    return d >= weekStart;
  });
  const weekTotal = weekOrders.reduce((s, o) => s + (o.total_price ?? 0), 0);

  // By service
  const byService: Record<string, ServiceEarning> = {};
  orders.forEach(o => {
    const title = (o.services as any)?.title ?? 'Unknown';
    if (!byService[title]) byService[title] = { title, total: 0, count: 0 };
    byService[title].total += o.total_price ?? 0;
    byService[title].count += 1;
  });
  const serviceList = Object.values(byService).sort((a, b) => b.total - a.total);

  // Last 7 days breakdown
  const dayMap: Record<string, EarningsRow> = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    dayMap[key] = { date: key, total: 0, count: 0 };
  }
  orders.forEach(o => {
    const d = new Date(o.delivered_at ?? o.created_at);
    if (d >= weekStart) {
      const key = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      if (dayMap[key]) {
        dayMap[key].total += o.total_price ?? 0;
        dayMap[key].count += 1;
      }
    }
  });
  const days = Object.values(dayMap).reverse();
  const maxDay = Math.max(...days.map(d => d.total), 1);

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <LinearGradient colors={[COLORS.background, COLORS.surface, COLORS.background]} style={StyleSheet.absoluteFill} />
      <View style={styles.header}>
        <ThemedText variant="h2">Earnings</ThemedText>
        <LinearGradient colors={[COLORS.gold + '33', COLORS.gold + '11']} style={styles.badge}>
          <Feather name="trending-up" size={12} color={COLORS.gold} />
          <ThemedText variant="caption" color={COLORS.gold} style={{ marginLeft: 4, fontFamily: 'Inter_600SemiBold' }}>{orders.length} DELIVERED</ThemedText>
        </LinearGradient>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Platform.OS === 'web' ? 80 : insets.bottom + 80 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.gold} />}
      >
        {/* Stat Cards */}
        <View style={styles.statRow}>
          <StatCard label="This Week" value={`$${weekTotal.toFixed(2)}`} icon="calendar" color={COLORS.accent} />
          <StatCard label="All Time" value={`$${totalEarnings.toFixed(2)}`} icon="dollar-sign" color={COLORS.gold} />
        </View>

        {/* 7-day bar chart */}
        <View style={styles.section}>
          <ThemedText variant="label" color={COLORS.textSecondary} style={styles.sectionTitle}>LAST 7 DAYS</ThemedText>
          <View style={styles.chartArea}>
            {days.map((d) => (
              <View key={d.date} style={styles.barCol}>
                <ThemedText variant="caption" color={d.total > 0 ? COLORS.gold : COLORS.textSecondary} style={styles.barAmt}>
                  {d.total > 0 ? `$${d.total.toFixed(0)}` : ''}
                </ThemedText>
                <View style={styles.barTrack}>
                  <LinearGradient
                    colors={d.total > 0 ? [COLORS.gold, COLORS.primary] : [COLORS.border, COLORS.border]}
                    style={[styles.barFill, { height: Math.max(4, (d.total / maxDay) * 80) }]}
                  />
                </View>
                <ThemedText variant="caption" color={COLORS.textSecondary} style={styles.barLabel} numberOfLines={1}>
                  {d.date.split(',')[0]}
                </ThemedText>
                {d.count > 0 && (
                  <ThemedText variant="caption" color={COLORS.textSecondary} style={{ fontSize: 9, textAlign: 'center' }}>
                    {d.count}✓
                  </ThemedText>
                )}
              </View>
            ))}
          </View>
        </View>

        {/* By service */}
        {serviceList.length > 0 && (
          <View style={styles.section}>
            <ThemedText variant="label" color={COLORS.textSecondary} style={styles.sectionTitle}>BY SERVICE</ThemedText>
            {serviceList.map((s, i) => (
              <View key={s.title} style={[styles.serviceRow, i < serviceList.length - 1 && styles.rowBorder]}>
                <View style={styles.serviceIcon}>
                  <Feather name="star" size={14} color={COLORS.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText variant="body">{s.title}</ThemedText>
                  <ThemedText variant="caption" color={COLORS.textSecondary}>{s.count} {s.count === 1 ? 'reading' : 'readings'}</ThemedText>
                </View>
                <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_700Bold' }}>${s.total.toFixed(2)}</ThemedText>
              </View>
            ))}
          </View>
        )}

        {/* Recent deliveries */}
        {orders.length > 0 && (
          <View style={styles.section}>
            <ThemedText variant="label" color={COLORS.textSecondary} style={styles.sectionTitle}>RECENT DELIVERIES</ThemedText>
            {orders.slice(0, 10).map((o, i) => (
              <View key={o.id} style={[styles.serviceRow, i < Math.min(orders.length, 10) - 1 && styles.rowBorder]}>
                <View style={[styles.serviceIcon, { backgroundColor: COLORS.success + '22', borderColor: COLORS.success + '44' }]}>
                  <Feather name="check" size={14} color={COLORS.success} />
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText variant="body" numberOfLines={1}>{(o.services as any)?.title ?? 'Reading'}</ThemedText>
                  <ThemedText variant="caption" color={COLORS.textSecondary}>
                    {new Date(o.delivered_at ?? o.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </ThemedText>
                </View>
                <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_700Bold' }}>${(o.total_price ?? 0).toFixed(2)}</ThemedText>
              </View>
            ))}
          </View>
        )}

        {orders.length === 0 && (
          <View style={styles.empty}>
            <Feather name="dollar-sign" size={48} color={COLORS.textSecondary} />
            <ThemedText variant="h3" color={COLORS.textSecondary} style={{ marginTop: 16, textAlign: 'center' }}>
              No earnings yet
            </ThemedText>
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 8 }}>
              Deliver orders to see your earnings here.
            </ThemedText>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 16,
  },
  badge: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 20, borderWidth: 1, borderColor: COLORS.gold + '44',
  },
  content: { paddingHorizontal: 20, gap: 16 },
  statRow: { flexDirection: 'row', gap: 12 },
  section: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.cardBorder },
  sectionTitle: { marginBottom: 12 },
  chartArea: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 130 },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  barAmt: { fontSize: 9, textAlign: 'center' },
  barTrack: { width: 20, height: 80, justifyContent: 'flex-end' },
  barFill: { width: 20, borderRadius: 4 },
  barLabel: { fontSize: 10, textAlign: 'center' },
  serviceRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  serviceIcon: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: COLORS.gold + '22', borderWidth: 1, borderColor: COLORS.gold + '44',
    alignItems: 'center', justifyContent: 'center',
  },
  empty: { alignItems: 'center', paddingVertical: 60 },
});
