import React, { useEffect, useState } from 'react';
import {
  View, StyleSheet, FlatList, RefreshControl, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Platform } from 'react-native';

import { useAuth } from '@/context/AuthContext';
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
  services: { title: string } | null;
}

export default function OrdersScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const loadOrders = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('orders')
      .select('id, status, question_text, total_price, express_selected, created_at, services(title)')
      .eq('client_id', user.id)
      .order('created_at', { ascending: false });
    if (data) setOrders(data as any);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => { loadOrders(); }, [user]);

  const onRefresh = () => { setRefreshing(true); loadOrders(); };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <LinearGradient
        colors={[COLORS.background, COLORS.surface, COLORS.background]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.header}>
        <ThemedText variant="h2">My Orders</ThemedText>
        <ThemedText variant="bodySmall" color={COLORS.textSecondary}>
          {orders.length} {orders.length === 1 ? 'reading' : 'readings'}
        </ThemedText>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.accent} size="large" />
        </View>
      ) : (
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
              serviceName={(item.services as any)?.title}
              onPress={() => router.push({ pathname: '/(client)/orders/[id]', params: { id: item.id } })}
            />
          )}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: Platform.OS === 'web' ? 34 : insets.bottom + 20 },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.accent} />
          }
          ListEmptyComponent={() => (
            <View style={styles.empty}>
              <Feather name="inbox" size={48} color={COLORS.textSecondary} />
              <ThemedText variant="h3" color={COLORS.textSecondary} style={{ marginTop: 16 }}>
                No orders yet
              </ThemedText>
              <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 8 }}>
                Book your first reading to get started
              </ThemedText>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingHorizontal: 20, paddingVertical: 16 },
  list: { paddingHorizontal: 20, paddingTop: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
});
