import React, { useEffect, useState, useRef } from 'react';
import {
  View, StyleSheet, FlatList, RefreshControl, Alert, Platform,
  Pressable, Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { Audio } from 'expo-av';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  } as any),
});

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
  const { user } = useAuth();
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [acting, setActing] = useState<string | null>(null);
  const [incomingSession, setIncomingSession] = useState<LiveSession | null>(null);
  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const soundRef = useRef<Audio.Sound | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const knownIds = useRef<Set<string>>(new Set());

  // Register push notifications and store token
  useEffect(() => {
    const registerPush = async () => {
      if (Platform.OS === 'web') return;
      try {
        const { status: existing } = await Notifications.getPermissionsAsync();
        let finalStatus = existing;
        if (existing !== 'granted') {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }
        if (finalStatus !== 'granted') return;
        const tokenData = await Notifications.getExpoPushTokenAsync();
        const token = tokenData.data;
        if (user?.id && token) {
          await supabase.from('profiles').update({ push_token: token }).eq('id', user.id);
        }
      } catch (e) {
        console.log('Push registration skipped:', e);
      }
    };
    registerPush();
  }, [user?.id]);

  // Pulse animation for incoming call
  useEffect(() => {
    if (incomingSession) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.08, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [incomingSession]);

  const playRingtone = async () => {
    if (Platform.OS === 'web') return;
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true, staysActiveInBackground: true });
      const { sound } = await Audio.Sound.createAsync(
        require('@/assets/ringtone.mp3'),
        { isLooping: true, volume: 1.0 }
      );
      soundRef.current = sound;
      await sound.playAsync();
    } catch (e) {
      console.log('Ringtone error:', e);
    }
  };

  const stopRingtone = async () => {
    try {
      if (soundRef.current) {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    } catch (_) {}
  };

  const loadSessions = async () => {
    const { data } = await supabase
      .from('live_chat_sessions')
      .select('*, profiles(display_name)')
      .in('status', ['pending', 'accepted'])
      .order('created_at', { ascending: true });
    if (data) {
      const list = data as LiveSession[];
      setSessions(list);

      // Detect new pending sessions
      const newPending = list.find(s => s.status === 'pending' && !knownIds.current.has(s.id));
      if (newPending) {
        knownIds.current.add(newPending.id);
        setIncomingSession(newPending);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        playRingtone();
      }
      // Clear incoming if no longer pending
      if (incomingSession && !list.find(s => s.id === incomingSession.id && s.status === 'pending')) {
        setIncomingSession(null);
        stopRingtone();
      }
    }
    setRefreshing(false);
  };

  useEffect(() => {
    loadSessions();
    const channel = supabase
      .channel('live-chat-queue')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_chat_sessions' }, loadSessions)
      .subscribe();

    // Deep-link: when advisor taps push notification while app is closed/backgrounded,
    // navigate to the live chat queue so incoming call overlay shows
    let notifSub: any;
    if (Platform.OS !== 'web') {
      notifSub = Notifications.addNotificationResponseReceivedListener((response) => {
        const sessionId = response.notification.request.content.data?.sessionId as string | undefined;
        if (sessionId) {
          // Reload so the incoming call overlay appears for this session
          loadSessions();
        }
      });
    }

    return () => {
      supabase.removeChannel(channel);
      stopRingtone();
      notifSub?.remove?.();
    };
  }, []);

  const acceptSession = async (session: LiveSession) => {
    setActing(session.id);
    stopRingtone();
    setIncomingSession(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const endsAt = new Date(Date.now() + session.minutes_purchased * 60 * 1000);
    const { error } = await supabase
      .from('live_chat_sessions')
      .update({ status: 'accepted', started_at: new Date().toISOString(), ends_at: endsAt.toISOString() })
      .eq('id', session.id);
    if (error) Alert.alert('Error', error.message);
    else router.push({ pathname: '/(legacy)/live-chat/[sessionId]', params: { sessionId: session.id } });
    setActing(null);
  };

  const declineSession = async (id: string) => {
    setActing(id);
    stopRingtone();
    setIncomingSession(null);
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
            <ThemedText variant="caption" color={COLORS.textSecondary}>
              {timeAgo} min ago • {item.minutes_purchased} min session
            </ThemedText>
          </View>
          <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_700Bold' }}>
            ${item.total_paid.toFixed(2)}
          </ThemedText>
        </View>

        {!isAccepted ? (
          <View style={styles.sessionActions}>
            <MysticButton onPress={() => acceptSession(item)} label="Accept" small style={{ flex: 1 }} loading={acting === item.id} />
            <MysticButton onPress={() => declineSession(item.id)} label="Decline" variant="danger" small style={{ flex: 1 }} />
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
        contentContainerStyle={[styles.list, { paddingBottom: Platform.OS === 'web' ? 34 : insets.bottom + 20 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadSessions(); }} tintColor={COLORS.gold} />}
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

      {/* Incoming call overlay */}
      {incomingSession && (
        <View style={styles.callOverlay}>
          <LinearGradient colors={['#1A0A3A', '#0F0A1E']} style={StyleSheet.absoluteFill} />
          <View style={styles.callContent}>
            <ThemedText variant="bodySmall" color={COLORS.textSecondary} style={{ letterSpacing: 2 }}>INCOMING LIVE CHAT</ThemedText>

            <Animated.View style={[styles.callAvatar, { transform: [{ scale: pulseAnim }] }]}>
              <LinearGradient colors={[COLORS.primary, '#4C1D95']} style={styles.callAvatarGrad}>
                <ThemedText style={{ fontSize: 36, fontFamily: 'Inter_700Bold', color: COLORS.white }}>
                  {((incomingSession.profiles as any)?.display_name ?? 'C')[0].toUpperCase()}
                </ThemedText>
              </LinearGradient>
              <View style={styles.callRipple1} />
              <View style={styles.callRipple2} />
            </Animated.View>

            <ThemedText variant="h2" style={{ marginTop: 20 }}>
              {(incomingSession.profiles as any)?.display_name ?? 'Client'}
            </ThemedText>
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ marginTop: 4 }}>
              {incomingSession.minutes_purchased} min · ${incomingSession.total_paid.toFixed(2)}
            </ThemedText>

            <View style={styles.callActions}>
              <Pressable style={[styles.callBtn, styles.declineBtn]} onPress={() => declineSession(incomingSession.id)}>
                <Feather name="phone-off" size={28} color={COLORS.white} />
              </Pressable>
              <Pressable style={[styles.callBtn, styles.acceptBtn]} onPress={() => acceptSession(incomingSession)}>
                <Feather name="phone" size={28} color={COLORS.white} />
              </Pressable>
            </View>

            <View style={styles.callLabels}>
              <ThemedText variant="caption" color={COLORS.textSecondary} style={{ width: 72, textAlign: 'center' }}>Decline</ThemedText>
              <View style={{ width: 72 }} />
              <ThemedText variant="caption" color={COLORS.textSecondary} style={{ width: 72, textAlign: 'center' }}>Accept</ThemedText>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, gap: 12 },
  countBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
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
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start',
    backgroundColor: COLORS.success + '22', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20,
  },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.success },
  sessionHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  clientAvatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: COLORS.surface2, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: COLORS.cardBorder,
  },
  sessionActions: { flexDirection: 'row', gap: 10 },
  // Incoming call overlay
  callOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  callContent: { alignItems: 'center', gap: 4 },
  callAvatar: { marginTop: 32, alignItems: 'center', justifyContent: 'center', width: 120, height: 120 },
  callAvatarGrad: {
    width: 120, height: 120, borderRadius: 60,
    alignItems: 'center', justifyContent: 'center', zIndex: 2,
  },
  callRipple1: {
    position: 'absolute', width: 160, height: 160, borderRadius: 80,
    borderWidth: 1, borderColor: COLORS.primary + '55', zIndex: 1,
  },
  callRipple2: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    borderWidth: 1, borderColor: COLORS.primary + '33', zIndex: 0,
  },
  callActions: { flexDirection: 'row', gap: 48, marginTop: 48 },
  callLabels: { flexDirection: 'row', gap: 48, marginTop: 12 },
  callBtn: {
    width: 72, height: 72, borderRadius: 36,
    alignItems: 'center', justifyContent: 'center',
  },
  declineBtn: { backgroundColor: COLORS.error },
  acceptBtn: { backgroundColor: COLORS.success },
});
