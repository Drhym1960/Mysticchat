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

const SERVICE_IMAGES_BY_SLUG: Record<string, any> = {
  'psychic-reading': require('@/assets/service-reading.png'),
  'tarot-reading': require('@/assets/service-tarot.png'),
  'telepathy-mind-reading': require('@/assets/service-cleansing.png'),
  'love-chat': require('@/assets/service-live.png'),
  'live-chat': require('@/assets/service-live.png'),
  'broom-video-reading': require('@/assets/service-video.png'),
};

const SERVICE_IMAGES_BY_TYPE: Record<string, any> = {
  'live': require('@/assets/service-live.png'),
  'video': require('@/assets/service-video.png'),
  'order': require('@/assets/service-reading.png'),
};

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
  const { profile } = useAuth();
  const insets = useSafeAreaInsets();
  const [services, setServices] = useState<Service[]>([]);
  const [advisorStatus, setAdvisorStatus] = useState<AdvisorStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const freeAvailable = profile?.has_used_free_reading === false;

  const loadData = async () => {
    const [{ data: svcData }, { data: statusData }] = await Promise.all([
      supabase.from('services').select('*').eq('is_active', true).order('type'),
      supabase.rpc('get_advisor_status'),
    ]);
    if (svcData) setServices(svcData);
    if (statusData) setAdvisorStatus(statusData as any);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => { loadData(); }, []);

  const onRefresh = () => { setRefreshing(true); loadData(); };

  const getImageForService = (service: Service) => {
    return SERVICE_IMAGES_BY_SLUG[service.slug] ?? SERVICE_IMAGES_BY_TYPE[service.type] ?? undefined;
  };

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
          <ThemedText variant="h2">Services</ThemedText>
          <ThemedText variant="bodySmall" color={COLORS.textSecondary}>
            Choose your reading
          </ThemedText>
        </View>
        <View style={[styles.statusIndicator, { borderColor: advisorStatus?.is_online ? COLORS.success : COLORS.textSecondary + '55' }]}>
          <View style={[styles.statusDot, { backgroundColor: advisorStatus?.is_online ? COLORS.success : COLORS.textSecondary }]} />
          <ThemedText variant="caption" color={advisorStatus?.is_online ? COLORS.success : COLORS.textSecondary}>
            {advisorStatus?.is_online ? 'Online' : 'Offline'}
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
            services.map((service) => (
              <ServiceCard
                key={service.id}
                title={service.title}
                description={service.description}
                basePrice={service.base_price}
                type={service.type}
                image={getImageForService(service)}
                freeAvailable={freeAvailable && service.type === 'order'}
                onPress={() => {
                  if (service.type === 'live' && !advisorStatus?.advisor_available) {
                    return;
                  }
                  router.push({ pathname: '/(client)/services/[id]', params: { id: service.id } });
                }}
              />
            ))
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
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingTop: 60 },
});
