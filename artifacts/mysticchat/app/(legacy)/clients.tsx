import React, { useEffect, useState } from 'react';
import {
  View, StyleSheet, FlatList, RefreshControl,
  Pressable, Alert, TextInput, Modal, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';

interface Client {
  id: string;
  display_name: string | null;
  created_at: string;
  is_blocked: boolean;
  is_deactivated: boolean;
  blocked_reason: string | null;
  email?: string;
  order_count?: number;
  total_spent?: number;
}

function ClientCard({ client, onAction }: { client: Client; onAction: (c: Client, action: 'block' | 'deactivate' | 'reactivate') => void }) {
  const isRestricted = client.is_blocked || client.is_deactivated;
  const statusLabel = client.is_blocked ? 'Blocked' : client.is_deactivated ? 'Deactivated' : 'Active';
  const statusColor = client.is_blocked ? '#EF4444' : client.is_deactivated ? COLORS.warning : COLORS.success;

  return (
    <View style={cardStyles.card}>
      <View style={cardStyles.top}>
        <View style={[cardStyles.avatar, { backgroundColor: isRestricted ? '#EF444422' : COLORS.accent + '22' }]}>
          <Feather name="user" size={18} color={isRestricted ? '#EF4444' : COLORS.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <ThemedText variant="h3" numberOfLines={1}>{client.display_name ?? 'Unknown'}</ThemedText>
          <ThemedText variant="caption" color={COLORS.textSecondary}>
            Joined {new Date(client.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </ThemedText>
          {client.blocked_reason && (
            <ThemedText variant="caption" color="#EF4444" numberOfLines={1} style={{ marginTop: 2 }}>
              Reason: {client.blocked_reason}
            </ThemedText>
          )}
        </View>
        <View style={[cardStyles.statusBadge, { borderColor: statusColor + '55', backgroundColor: statusColor + '22' }]}>
          <ThemedText variant="caption" color={statusColor} style={{ fontFamily: 'Inter_600SemiBold' }}>{statusLabel}</ThemedText>
        </View>
      </View>

      <View style={cardStyles.stats}>
        <View style={cardStyles.stat}>
          <Feather name="shopping-bag" size={12} color={COLORS.textSecondary} />
          <ThemedText variant="caption" color={COLORS.textSecondary} style={{ marginLeft: 4 }}>
            {client.order_count ?? 0} orders
          </ThemedText>
        </View>
        <View style={cardStyles.stat}>
          <Feather name="dollar-sign" size={12} color={COLORS.gold} />
          <ThemedText variant="caption" color={COLORS.gold} style={{ marginLeft: 4 }}>
            ${(client.total_spent ?? 0).toFixed(2)} spent
          </ThemedText>
        </View>
      </View>

      <View style={cardStyles.actions}>
        {isRestricted ? (
          <Pressable
            onPress={() => onAction(client, 'reactivate')}
            style={[cardStyles.btn, { borderColor: COLORS.success + '55', backgroundColor: COLORS.success + '22' }]}
          >
            <Feather name="user-check" size={13} color={COLORS.success} />
            <ThemedText variant="caption" color={COLORS.success} style={{ marginLeft: 6, fontFamily: 'Inter_600SemiBold' }}>Reactivate</ThemedText>
          </Pressable>
        ) : (
          <>
            <Pressable
              onPress={() => onAction(client, 'deactivate')}
              style={[cardStyles.btn, { borderColor: COLORS.warning + '55', backgroundColor: COLORS.warning + '22' }]}
            >
              <Feather name="pause-circle" size={13} color={COLORS.warning} />
              <ThemedText variant="caption" color={COLORS.warning} style={{ marginLeft: 6, fontFamily: 'Inter_600SemiBold' }}>Deactivate</ThemedText>
            </Pressable>
            <Pressable
              onPress={() => onAction(client, 'block')}
              style={[cardStyles.btn, { borderColor: '#EF444455', backgroundColor: '#EF444422' }]}
            >
              <Feather name="slash" size={13} color="#EF4444" />
              <ThemedText variant="caption" color="#EF4444" style={{ marginLeft: 6, fontFamily: 'Inter_600SemiBold' }}>Block</ThemedText>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const cardStyles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: COLORS.cardBorder,
    marginBottom: 12, gap: 12,
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
  },
  statusBadge: {
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 10, borderWidth: 1,
    alignSelf: 'flex-start',
  },
  stats: {
    flexDirection: 'row', gap: 16,
    borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10,
  },
  stat: { flexDirection: 'row', alignItems: 'center' },
  actions: { flexDirection: 'row', gap: 8 },
  btn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 8, borderRadius: 10, borderWidth: 1,
  },
});

export default function ClientsScreen() {
  const insets = useSafeAreaInsets();
  const [clients, setClients] = useState<Client[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [reasonModal, setReasonModal] = useState<{ client: Client; action: 'block' | 'deactivate' } | null>(null);
  const [reason, setReason] = useState('');
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const load = async () => {
    // Get all client profiles
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, display_name, created_at, is_blocked, is_deactivated, blocked_reason')
      .eq('role', 'client')
      .order('created_at', { ascending: false });

    if (!profiles) { setRefreshing(false); return; }

    // Get order stats per client
    const ids = profiles.map(p => p.id);
    const { data: orders } = await supabase
      .from('orders')
      .select('client_id, total_price')
      .in('client_id', ids)
      .eq('paid', true);

    const statsMap: Record<string, { count: number; total: number }> = {};
    (orders ?? []).forEach(o => {
      if (!statsMap[o.client_id]) statsMap[o.client_id] = { count: 0, total: 0 };
      statsMap[o.client_id].count += 1;
      statsMap[o.client_id].total += o.total_price ?? 0;
    });

    setClients(profiles.map(p => ({
      ...p,
      is_blocked: p.is_blocked ?? false,
      is_deactivated: p.is_deactivated ?? false,
      order_count: statsMap[p.id]?.count ?? 0,
      total_spent: statsMap[p.id]?.total ?? 0,
    })));
    setRefreshing(false);
  };

  useEffect(() => { load(); }, []);

  const applyAction = async (client: Client, action: 'block' | 'deactivate' | 'reactivate', actionReason?: string) => {
    let updates: any = {};
    if (action === 'block') updates = { is_blocked: true, blocked_reason: actionReason || null };
    else if (action === 'deactivate') updates = { is_deactivated: true, blocked_reason: actionReason || null };
    else updates = { is_blocked: false, is_deactivated: false, blocked_reason: null };

    const { error } = await supabase.from('profiles').update(updates).eq('id', client.id);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setClients(prev => prev.map(c => c.id === client.id ? { ...c, ...updates } : c));
    }
  };

  const handleAction = (client: Client, action: 'block' | 'deactivate' | 'reactivate') => {
    if (action === 'reactivate') {
      Alert.alert('Reactivate Account', `Reactivate ${client.display_name ?? 'this client'}?`, [
        { text: 'Cancel' },
        { text: 'Reactivate', onPress: () => applyAction(client, 'reactivate') },
      ]);
      return;
    }
    setReason('');
    setReasonModal({ client, action });
  };

  const confirmAction = () => {
    if (!reasonModal) return;
    applyAction(reasonModal.client, reasonModal.action, reason);
    setReasonModal(null);
  };

  const filtered = clients.filter(c =>
    !search || (c.display_name ?? '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <LinearGradient colors={[COLORS.background, COLORS.surface, COLORS.background]} style={StyleSheet.absoluteFill} />
      <View style={styles.header}>
        <ThemedText variant="h2">Clients</ThemedText>
        <View style={[styles.badge, { backgroundColor: COLORS.accent + '22', borderColor: COLORS.accent + '44' }]}>
          <ThemedText variant="caption" color={COLORS.accent} style={{ fontFamily: 'Inter_600SemiBold' }}>
            {clients.length} TOTAL
          </ThemedText>
        </View>
      </View>

      <View style={styles.searchRow}>
        <Feather name="search" size={16} color={COLORS.textSecondary} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search clients..."
          placeholderTextColor={COLORS.textSecondary}
          style={styles.searchInput}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={c => c.id}
        renderItem={({ item }) => <ClientCard client={item} onAction={handleAction} />}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: Platform.OS === 'web' ? 80 : insets.bottom + 80 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.gold} />
        }
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Feather name="users" size={48} color={COLORS.textSecondary} />
            <ThemedText variant="h3" color={COLORS.textSecondary} style={{ marginTop: 16, textAlign: 'center' }}>
              {search ? 'No matching clients' : 'No clients yet'}
            </ThemedText>
          </View>
        )}
      />

      {/* Block/Deactivate reason modal */}
      <Modal visible={!!reasonModal} transparent animationType="slide" onRequestClose={() => setReasonModal(null)}>
        <Pressable style={styles.overlay} onPress={() => setReasonModal(null)}>
          <Pressable style={styles.bottomSheet} onPress={() => {}}>
            <LinearGradient colors={['#1A0A3A', '#0F0A1E']} style={StyleSheet.absoluteFill} />
            <View style={styles.sheetHandle} />
            <ThemedText variant="h3" style={{ marginBottom: 8 }}>
              {reasonModal?.action === 'block' ? 'Block' : 'Deactivate'} {reasonModal?.client.display_name ?? 'Client'}
            </ThemedText>
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ marginBottom: 16 }}>
              {reasonModal?.action === 'block'
                ? 'This client will not be able to login, order, message, or start live chat.'
                : 'This client account will be disabled and they cannot place new orders.'}
            </ThemedText>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Reason (optional)"
              placeholderTextColor={COLORS.textSecondary}
              style={styles.reasonInput}
              multiline
              maxLength={200}
            />
            <View style={styles.sheetButtons}>
              <Pressable onPress={() => setReasonModal(null)} style={[styles.sheetBtn, { borderColor: COLORS.border }]}>
                <ThemedText variant="body">Cancel</ThemedText>
              </Pressable>
              <Pressable
                onPress={confirmAction}
                style={[styles.sheetBtn, {
                  backgroundColor: reasonModal?.action === 'block' ? '#EF444433' : COLORS.warning + '33',
                  borderColor: reasonModal?.action === 'block' ? '#EF444466' : COLORS.warning + '66',
                }]}
              >
                <ThemedText variant="body" color={reasonModal?.action === 'block' ? '#EF4444' : COLORS.warning} style={{ fontFamily: 'Inter_600SemiBold' }}>
                  {reasonModal?.action === 'block' ? 'Block Account' : 'Deactivate Account'}
                </ThemedText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 20, borderWidth: 1,
  },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginHorizontal: 20, marginBottom: 12,
    backgroundColor: COLORS.surface, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: COLORS.border,
  },
  searchInput: {
    flex: 1, color: COLORS.text,
    fontFamily: 'Inter_400Regular', fontSize: 15,
  },
  list: { paddingHorizontal: 20 },
  empty: { alignItems: 'center', paddingVertical: 80 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  bottomSheet: {
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, overflow: 'hidden',
    borderWidth: 1, borderColor: COLORS.cardBorder,
  },
  sheetHandle: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: COLORS.border, alignSelf: 'center', marginBottom: 20,
  },
  reasonInput: {
    backgroundColor: COLORS.surface2, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 10,
    color: COLORS.text, fontFamily: 'Inter_400Regular', fontSize: 15,
    borderWidth: 1, borderColor: COLORS.border, marginBottom: 16, minHeight: 80,
  },
  sheetButtons: { flexDirection: 'row', gap: 12 },
  sheetBtn: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 12, borderRadius: 12, borderWidth: 1,
  },
});
