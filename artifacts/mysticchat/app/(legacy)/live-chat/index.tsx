import React, { useEffect, useState } from 'react';
import {
  View, StyleSheet, FlatList, RefreshControl, Pressable, Alert, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';

interface LiveSession {
  id: string;
  status: 'pending' | 'accepted' | 'declined' | 'ended' | 'timeout';
  minutes_purchased: number;
  total_paid: number;
  created_at: string;
  profiles: { display_name: string | null } | null;
}

export default function LiveChatQueueScreen() {
  const insets = useSafeAreaInsets();
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [acting, setActing] = useState<string | null>(null);
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const loadSessions = async () => {
    const { data } = await supabase
      .from('live_chat_sessions')
      .select('*, profiles(display_name)')
      .in('status', ['pending', 'accepted'])
      .order('created_at', { ascending: true });
    if (data) setSessions(data as any);
    setRefreshing(false);
  };

  useEffect(() => {
    loadSessions();
    const channel = supabase
      .channel('live-chat-queue')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_chat_sessions' }, loadSessions)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const acceptSession = async (session: LiveSession) => {
    setActing(session.id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const endsAt = new Date(Date.now() + session.minutes_purchased * 60 * 1000);
    const { error } = await supabase
      .from('live_chat_sessions')
      .update({
        status: 'accepted',
        started_at: new Date().toISOString(),
        ends_at: endsAt.toISOString(),
      })
      .eq('id', session.id);
    if (error) Alert.alert('Error', error.message);
    else router.push({ pathname: '/(legacy)/live-chat/[sessionId]', params: { sessionId: session.id } });
    setActing(null);
  };

  const declineSession = async (id: string) => {
    setActing(id);
    await supabase.from('live_chat_sessions').update({ status: 'declined' }).eq('id', id);
    setActing(null);
    loadSessions();
  };

  const renderSession = ({ item }: { item: LiveSession }) => {
    const clientName = (item.profiles as any)?.display_name ?? 'Client';
    const timeAgo = Math.floor((Date.now() - new Date(item.created_at).getTime()) / 1000 / 60);
    const isAccepted = item.status === 'accepted';

    return (
      <View style={[styles.sessionCard, isAccepted && { borderColor: COLORS.success + '55' }]}>
        {isAccepted && (
          <View style={styles.activeBadge}>
            <View style={styles.activeDot} />
            <ThemedText variant="caption" color={COLORS.success} style={{ fontFamily: 'Inter_600SemiBold', marginLeft: 4 }}>Active</ThemedText>
          </View>
        )}
        <View style={styles.sessionHeader}>
          <View style={styles.clientAvatar}>
            <ThemedText style={{ fontFamily: 'Inter_700Bold', color: COLORS.accent }}>
              {clientName[0]?.toUpperCase()}
            </ThemedText>
          </View>
          <View style={{ flex: 1 }}>
            <ThemedText variant="h3">{clientName}</ThemedText>
            <ThemedText variant="caption" color={COLORS.textSecondary}>{timeAgo} min ago • {item.minutes_purchased} min session</ThemedText>
          </View>
          <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_700Bold' }}>
            ${item.total_paid.toFixed(2)}
          </ThemedText>
        </View>

        {!isAccepted ? (
          <View style={styles.sessionActions}>
            <MysticButton
              onPress={() => acceptSession(item)}
              label="Accept"
              small
              style={{ flex: 1 }}
              loading={acting === item.id}
            />
            <MysticButton
              onPress={() => declineSession(item.id)}
              label="Decline"
              variant="danger"
              small
              style={{ flex: 1 }}
            />
          </View>
        ) : (
          <MysticButton
            onPress={() => router.push({ pathname: '/(legacy)/live-chat/[sessionId]', params: { sessionId: item.id } })}
            label="Join Session"
            variant="gold"
            small
          />
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <LinearGradient colors={[COLORS.background, COLORS.surface, COLORS.background]} style={StyleSheet.absoluteFill} />
      <View style={styles.header}>
        <ThemedText variant="h2">Live Chat Queue</ThemedText>
        <View style={[styles.countBadge, { backgroundColor: sessions.length > 0 ? COLORS.accent + '33' : COLORS.surface2 }]}>
          <ThemedText variant="label" color={sessions.length > 0 ? COLORS.accent : COLORS.textSecondary}>
            {sessions.length}
          </ThemedText>
        </View>
      </View>

      <FlatList
        data={sessions}
        keyExtractor={(item) => item.id}
        renderItem={renderSession}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: Platform.OS === 'web' ? 34 : insets.bottom + 20 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadSessions(); }} tintColor={COLORS.gold} />
        }
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Feather name="video-off" size={48} color={COLORS.textSecondary} />
            <ThemedText variant="h3" color={COLORS.textSecondary} style={{ marginTop: 16 }}>No active sessions</ThemedText>
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 8 }}>
              Live chat requests will appear here
            </ThemedText>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, gap: 12 },
  countBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { paddingHorizontal: 20 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
  sessionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    gap: 14,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: COLORS.success + '22',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.success,
  },
  sessionHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  clientAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  sessionActions: { flexDirection: 'row', gap: 10 },
});
