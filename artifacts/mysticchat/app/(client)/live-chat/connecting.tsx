import React, { useEffect, useState, useRef } from 'react';
import {
  View, StyleSheet, ActivityIndicator, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withTiming,
} from 'react-native-reanimated';

import { supabase } from '@/lib/supabase';
import { notifyLiveChat } from '@/lib/api';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';

const TIMEOUT_SECONDS = 120;

export default function ConnectingScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<'pending' | 'accepted' | 'declined' | 'timeout'>('pending');
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pulse = useSharedValue(1);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: pulse.value,
  }));

  useEffect(() => {
    pulse.value = withRepeat(withTiming(0.6, { duration: 1000 }), -1, true);

    // Notify advisor
    notifyLiveChat(sessionId).catch(console.error);

    // Poll/subscribe session status
    const channel = supabase
      .channel(`session-status-${sessionId}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'live_chat_sessions',
        filter: `id=eq.${sessionId}`,
      }, (payload) => {
        const newStatus = payload.new.status;
        setStatus(newStatus);
        if (newStatus === 'accepted') {
          router.replace({ pathname: '/(client)/live-chat/[sessionId]', params: { sessionId } });
        } else if (newStatus === 'declined') {
          timerRef.current && clearInterval(timerRef.current);
        }
      })
      .subscribe();

    // Countdown
    timerRef.current = setInterval(() => {
      setElapsed(e => {
        if (e + 1 >= TIMEOUT_SECONDS) {
          clearInterval(timerRef.current!);
          setStatus('timeout');
          return e + 1;
        }
        return e + 1;
      });
    }, 1000);

    return () => {
      supabase.removeChannel(channel);
      timerRef.current && clearInterval(timerRef.current);
    };
  }, [sessionId]);

  const remaining = Math.max(0, TIMEOUT_SECONDS - elapsed);
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;

  const handleCancel = async () => {
    await supabase.from('live_chat_sessions').update({ status: 'cancelled' }).eq('id', sessionId);
    router.back();
  };

  return (
    <View style={[styles.container, { backgroundColor: COLORS.background }]}>
      <LinearGradient
        colors={[COLORS.background, COLORS.surface, COLORS.background]}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.content, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }]}>
        {status === 'declined' ? (
          <View style={styles.center}>
            <Feather name="x-circle" size={64} color={COLORS.error} />
            <ThemedText variant="h2" style={{ textAlign: 'center', marginTop: 20 }}>Session Declined</ThemedText>
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 8 }}>
              The advisor is unavailable right now. Try again later.
            </ThemedText>
            <MysticButton onPress={() => router.replace('/(client)/services')} label="Back to Services" style={{ marginTop: 32, width: '80%' }} />
          </View>
        ) : status === 'timeout' ? (
          <View style={styles.center}>
            <Feather name="clock" size={64} color={COLORS.warning} />
            <ThemedText variant="h2" style={{ textAlign: 'center', marginTop: 20 }}>Session Timed Out</ThemedText>
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 8 }}>
              The advisor didn't respond in time. You won't be charged.
            </ThemedText>
            <MysticButton onPress={() => router.replace('/(client)/services')} label="Back to Services" style={{ marginTop: 32, width: '80%' }} />
          </View>
        ) : (
          <View style={styles.center}>
            <View style={styles.pulseContainer}>
              <Animated.View style={[styles.pulseRing, { borderColor: COLORS.accent + '40' }, pulseStyle]} />
              <View style={styles.iconCircle}>
                <Feather name="moon" size={40} color={COLORS.accent} />
              </View>
            </View>
            <ThemedText variant="h2" style={{ textAlign: 'center', marginTop: 32 }}>
              Connecting...
            </ThemedText>
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 8 }}>
              Waiting for your advisor to accept the session
            </ThemedText>
            <View style={styles.timerBox}>
              <ThemedText variant="h1" style={{ color: COLORS.accent, fontFamily: 'Inter_700Bold', fontSize: 36 }}>
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </ThemedText>
              <ThemedText variant="bodySmall" color={COLORS.textSecondary}>time remaining</ThemedText>
            </View>
            <MysticButton onPress={handleCancel} label="Cancel" variant="ghost" style={{ marginTop: 16, width: '60%' }} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pulseContainer: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 2,
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: COLORS.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  timerBox: {
    alignItems: 'center',
    marginTop: 32,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    paddingHorizontal: 32,
    paddingVertical: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    gap: 4,
  },
});
