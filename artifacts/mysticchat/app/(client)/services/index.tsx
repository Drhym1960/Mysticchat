import React, { useEffect, useState } from 'react';
import {
  View, StyleSheet, ScrollView, RefreshControl,
  ActivityIndicator, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import ServiceCard from '@/components/ui/ServiceCard';
import { getServiceLocalData } from '@/constants/servicesData';

const SLUG_ORDER = [
  'psychic-reading',
  'tarot-reading',
  'telepathy-mind-reading',
  'live-chat',
  'broom-turning-reading',
];

interface Service {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  base_price: number;
  type: 'order' | 'live' | 'video';
  is_active: boolean;
}

interface AdvisorStatus {
  advisor_available: boolean;
  is_online: boolean;
}

export default function ServicesScreen() {
  const { profile, user, refreshProfile } = useAuth();
  const insets = useSafeAreaInsets();
  const [services, setServices] = useState<Service[]>([]);
  const [advisorStatus, setAdvisorStatus] = useState<AdvisorStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const freeAvailable = profile?.has_used_free_reading === false;

  // Self-healing: if the profile flag is wrong, fix it by checking actual orders
  const healFreeReadingFlag = async () => {
    if (!user || profile?.has_used_free_reading === true) return;
    const { data } = await supabase
      .from('orders')
      .select('id')
      .eq('client_id', user.id)
      .eq('total_price', 0)
      .limit(1);
    if (data && data.length > 0) {
      // Client already has a free order — fix the stale flag
      await supabase
        .from('profiles')
        .update({ has_used_free_reading: true })
        .eq('id', user.id);
      await refreshProfile();
    }
  };

  const loadData = async () => {
    const [{ data: svcData }, { data: statusData }] = await Promise.all([
      supabase.from('services').select('*').eq('is_active', true).order('type'),
      supabase.rpc('get_advisor_status'),
    ]);
    if (svcData) {
      const sorted = [...svcData].sort((a, b) => {
        const ai = SLUG_ORDER.indexOf(a.slug);
        const bi = SLUG_ORDER.indexOf(b.slug);
        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
      });
      setServices(sorted);
    }
    if (statusData) setAdvisorStatus(statusData as any);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    loadData();
    healFreeReadingFlag();

    // Realtime: update advisor status instantly when advisor toggles availability
    const channel = supabase
      .channel('advisor-status-watch')
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'profiles',
      }, async () => {
        const { data } = await supabase.rpc('get_advisor_status');
        if (data) setAdvisorStatus(data as any);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const onRefresh = () => { setRefreshing(true); loadData(); };

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <LinearGradient
        colors={[COLORS.background, COLORS.surface, COLORS.background]}
        style={StyleSheet.absoluteFill}
      />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <ThemedText variant="h2">MysticChat</ThemedText>
          <ThemedText variant="bodySmall" color={COLORS.textSecondary}>
            Choose your reading
          </ThemedText>
        </View>
        <View style={[styles.statusIndicator, { borderColor: advisorStatus?.advisor_available ? COLORS.success : COLORS.textSecondary + '55' }]}>
          <View style={[styles.statusDot, { backgroundColor: advisorStatus?.advisor_available ? COLORS.success : COLORS.textSecondary }]} />
          <ThemedText variant="caption" color={advisorStatus?.advisor_available ? COLORS.success : COLORS.textSecondary}>
            {advisorStatus?.advisor_available ? 'Online' : 'Offline'}
          </ThemedText>
        </View>
      </View>

      {/* Free reading banner */}
      {freeAvailable && (
        <View style={styles.freeBanner}>
          <Feather name="gift" size={16} color={COLORS.gold} />
          <ThemedText variant="bodySmall" color={COLORS.gold} style={{ fontFamily: 'Inter_600SemiBold', marginLeft: 8 }}>
            You have 1 FREE reading waiting!
          </ThemedText>
        </View>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.accent} size="large" />
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.accent}
            />
          }
        >
          {services.length === 0 ? (
            <View style={styles.empty}>
              <Feather name="moon" size={40} color={COLORS.textSecondary} />
              <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 12 }}>
                No services available right now
              </ThemedText>
            </View>
          ) : (
            services.map((service) => {
              const local = getServiceLocalData(service.slug);
              return (
                <ServiceCard
                  key={service.id}
                  title={service.title}
                  shortPreview={local?.shortPreview ?? (service.description ? service.description.slice(0, 110) + '...' : '')}
                  basePrice={service.base_price}
                  type={service.type}
                  thumbnail={local?.thumbnail}
                  cardGradient={local?.cardGradient}
                  freeAvailable={freeAvailable && service.type === 'order'}
                  onPress={() => {
                    router.push({ pathname: '/(client)/services/[id]', params: { id: service.id } });
                  }}
                />
              );
            })
          )}
          <View style={{ height: Platform.OS === 'web' ? 34 : insets.bottom + 16 }} />
        </ScrollView>
      )}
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
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  freeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gold + '22',
    borderWidth: 1,
    borderColor: COLORS.gold + '55',
    marginHorizontal: 20,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingTop: 60 },
});
