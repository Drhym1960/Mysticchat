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
import OrderCard from '@/components/ui/OrderCard';

interface Order {
  id: string;
  status: 'pending' | 'in_progress' | 'delivered' | 'expired' | 'cancelled';
  question_text: string | null;
  total_price: number;
  express_selected: boolean;
  created_at: string;
  profiles: { display_name: string | null } | null;
  services: { title: string } | null;
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<Order[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'pending' | 'in_progress' | 'all'>('pending');
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const loadOrders = async () => {
    let query = supabase
      .from('orders')
      .select('*, profiles(display_name), services(title)')
      .order('express_selected', { ascending: false })
      .order('created_at', { ascending: true });

    if (filter !== 'all') {
      query = query.eq('status', filter);
    }

    const { data } = await query;
    if (data) setOrders(data as any);
    setRefreshing(false);
  };

  useEffect(() => { loadOrders(); }, [filter]);

  useEffect(() => {
    const channel = supabase
      .channel('dashboard-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        loadOrders();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [filter]);

  const pendingCount = orders.filter(o => o.status === 'pending').length;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <LinearGradient
        colors={[COLORS.background, COLORS.surface, COLORS.background]}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.header}>
        <View>
          <ThemedText variant="h2">Dashboard</ThemedText>
          {pendingCount > 0 && (
            <ThemedText variant="bodySmall" color={COLORS.warning}>
              {pendingCount} pending {pendingCount === 1 ? 'order' : 'orders'}
            </ThemedText>
          )}
        </View>
        <LinearGradient colors={[COLORS.gold + '33', COLORS.gold + '11']} style={styles.advisorBadge}>
          <Feather name="star" size={12} color={COLORS.gold} />
          <ThemedText variant="caption" color={COLORS.gold} style={{ marginLeft: 4, fontFamily: 'Inter_600SemiBold' }}>ADVISOR</ThemedText>
        </LinearGradient>
      </View>

      {/* Filter tabs */}
      <View style={styles.filterRow}>
        {(['pending', 'in_progress', 'all'] as const).map(f => (
          <Pressable
            key={f}
            onPress={() => setFilter(f)}
            style={[styles.filterBtn, filter === f && styles.filterActive]}
          >
            <ThemedText
              variant="label"
              color={filter === f ? COLORS.accent : COLORS.textSecondary}
            >
              {f === 'in_progress' ? 'In Progress' : f === 'pending' ? 'Pending' : 'All'}
            </ThemedText>
          </Pressable>
        ))}
      </View>

      <FlatList
        data={orders}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <OrderCard
            id={item.id}
            status={item.status}
            questionText={item.question_text}
            totalPrice={item.total_price}
            expressSelected={item.express_selected}
            createdAt={item.created_at}
            serviceName={
              ((item.profiles as any)?.display_name ?? 'Client') + ' — ' + ((item.services as any)?.title ?? '')
            }
            onPress={() => router.push({ pathname: '/(legacy)/orders/[id]', params: { id: item.id } })}
          />
        )}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: Platform.OS === 'web' ? 34 : insets.bottom + 20 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadOrders(); }} tintColor={COLORS.gold} />
        }
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Feather name="check-circle" size={48} color={COLORS.success} />
            <ThemedText variant="h3" color={COLORS.textSecondary} style={{ marginTop: 16, textAlign: 'center' }}>
              {filter === 'pending' ? 'No pending orders' : 'No orders'}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  advisorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.gold + '44',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 12,
    gap: 8,
  },
  filterBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  filterActive: {
    borderColor: COLORS.accent + '88',
    backgroundColor: COLORS.accent + '22',
  },
  list: { paddingHorizontal: 20 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
});
