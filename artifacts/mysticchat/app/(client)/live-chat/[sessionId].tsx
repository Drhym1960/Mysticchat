import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, StyleSheet, FlatList, TextInput, Pressable,
  Image, Platform, Alert, KeyboardAvoidingView, Modal, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { createPaymentIntent } from '@/lib/api';
import { usePaymentSheet } from '@/hooks/usePaymentSheet';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MessageBubble from '@/components/ui/MessageBubble';
import MysticButton from '@/components/ui/MysticButton';

const advisorImage = require('@/assets/service-live.png');

const GRACE_SECONDS = 35;

const EXTENSION_OPTIONS = [
  { minutes: 5, price: 8.99 },
  { minutes: 10, price: 14.99 },
  { minutes: 15, price: 19.99 },
  { minutes: 30, price: 34.99 },
  { minutes: 45, price: 44.99 },
  { minutes: 60, price: 59.99 },
];

interface Message {
  id: string;
  session_id: string;
  sender_role: 'client' | 'legacy';
  message_text: string;
  created_at: string;
}

export default function LiveChatScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { profile } = useAuth();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const graceRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const graceStarted = useRef(false);

  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [inGrace, setInGrace] = useState(false);
  const [graceLeft, setGraceLeft] = useState(GRACE_SECONDS);

  // Add-time modal state
  const [showAddTime, setShowAddTime] = useState(false);
  const [selectedExtension, setSelectedExtension] = useState(EXTENSION_OPTIONS[0]);
  const [paying, setPaying] = useState(false);
  const { initPaymentSheet, presentPaymentSheet } = usePaymentSheet();

  const clearAllTimers = useCallback(() => {
    timerRef.current && clearInterval(timerRef.current);
    graceRef.current && clearInterval(graceRef.current);
  }, []);

  const endSession = useCallback(async () => {
    clearAllTimers();
    setSessionEnded(true);
    setInGrace(false);
    await supabase
      .from('live_chat_sessions')
      .update({ status: 'ended' })
      .eq('id', sessionId);
  }, [sessionId, clearAllTimers]);

  const startGrace = useCallback(() => {
    if (graceStarted.current) return;
    graceStarted.current = true;
    clearAllTimers();
    setInGrace(true);
    setGraceLeft(GRACE_SECONDS);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

    graceRef.current = setInterval(() => {
      setGraceLeft(prev => {
        const next = prev - 1;
        if (next <= 0) {
          clearInterval(graceRef.current!);
          endSession();
          return 0;
        }
        return next;
      });
    }, 1000);
  }, [clearAllTimers, endSession]);

  const resumeFromGrace = useCallback((newEndsAt: Date) => {
    graceStarted.current = false;
    clearAllTimers();
    setInGrace(false);
    setEndsAt(newEndsAt);
    const newLeft = Math.max(0, Math.floor((newEndsAt.getTime() - Date.now()) / 1000));
    setTimeLeft(newLeft);
  }, [clearAllTimers]);

  useEffect(() => {
    const load = async () => {
      const [{ data: msgs }, { data: sess }] = await Promise.all([
        supabase
          .from('live_chat_messages')
          .select('*')
          .eq('session_id', sessionId)
          .order('created_at', { ascending: false }),
        supabase
          .from('live_chat_sessions')
          .select('ends_at, status')
          .eq('id', sessionId)
          .single(),
      ]);
      if (msgs) setMessages(msgs);
      if (sess?.status === 'ended') {
        setSessionEnded(true);
      } else if (sess?.ends_at) {
        const end = new Date(sess.ends_at);
        setEndsAt(end);
        const left = Math.max(0, Math.floor((end.getTime() - Date.now()) / 1000));
        setTimeLeft(left);
        if (left === 0) startGrace();
      }
    };
    load();

    const msgChannel = supabase
      .channel(`live-chat-${sessionId}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public',
        table: 'live_chat_messages',
        filter: `session_id=eq.${sessionId}`,
      }, (payload) => {
        setMessages(prev => [payload.new as Message, ...prev]);
      })
      .subscribe();

    const sessChannel = supabase
      .channel(`live-session-${sessionId}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public',
        table: 'live_chat_sessions',
        filter: `id=eq.${sessionId}`,
      }, (payload) => {
        const updated = payload.new;
        if (updated.status === 'ended' || updated.status === 'expired') {
          clearAllTimers();
          setSessionEnded(true);
          setInGrace(false);
          return;
        }
        // Client added time → session extended
        if (updated.ends_at && updated.status === 'accepted') {
          const newEnd = new Date(updated.ends_at);
          const newLeft = Math.max(0, Math.floor((newEnd.getTime() - Date.now()) / 1000));
          if (newLeft > 0) {
            resumeFromGrace(newEnd);
          }
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(msgChannel);
      supabase.removeChannel(sessChannel);
      clearAllTimers();
    };
  }, [sessionId]);

  // Main countdown
  useEffect(() => {
    if (!endsAt || inGrace || sessionEnded) return;
    timerRef.current = setInterval(() => {
      const left = Math.max(0, Math.floor((endsAt.getTime() - Date.now()) / 1000));
      setTimeLeft(left);
      if (left === 0) {
        clearInterval(timerRef.current!);
        startGrace();
      }
    }, 1000);
    return () => { timerRef.current && clearInterval(timerRef.current); };
  }, [endsAt, inGrace, sessionEnded]);

  const handleSend = async () => {
    if (!text.trim() || sending || sessionEnded || inGrace) return;
    const msg = text.trim();
    setText('');
    setSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await supabase.from('live_chat_messages').insert({
        session_id: sessionId,
        sender_role: profile!.role,
        message_text: msg,
      });
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  // Pay for session extension during grace
  const handlePayExtension = async () => {
    setPaying(true);
    try {
      const data = await createPaymentIntent({
        kind: 'live_chat_extension',
        sessionId,
        additionalMinutes: selectedExtension.minutes,
      });

      const { error: initError } = await initPaymentSheet({
        paymentIntentClientSecret: data.paymentIntentClientSecret,
        merchantDisplayName: 'MysticChat',
        style: 'alwaysDark',
        appearance: {
          colors: {
            primary: '#8B5CF6',
            background: '#1A0A3A',
            componentBackground: '#2D1B69',
            componentBorder: '#7C3AED4D',
            componentDivider: '#2D1F4E',
            primaryText: '#F5F3FF',
            secondaryText: '#A89EC4',
            componentText: '#F5F3FF',
            placeholderText: '#A89EC4',
            icon: '#A89EC4',
            error: '#EF4444',
          },
        },
      });

      if (initError) {
        Alert.alert('Payment Setup Failed', initError.message);
        return;
      }

      const { error: presentError } = await presentPaymentSheet();
      if (presentError) {
        if ((presentError as any).code !== 'Canceled') {
          Alert.alert('Payment Failed', presentError.message);
        }
        return;
      }

      // Payment succeeded — extend session in DB
      const newEndsAt = new Date(Date.now() + selectedExtension.minutes * 60 * 1000);
      const { error: updateErr } = await supabase
        .from('live_chat_sessions')
        .update({
          ends_at: newEndsAt.toISOString(),
          status: 'accepted',
          minutes_purchased: selectedExtension.minutes,
          total_paid: selectedExtension.price,
        })
        .eq('id', sessionId);

      if (updateErr) {
        Alert.alert('Error', 'Payment succeeded but could not extend session. Contact support.');
        return;
      }

      setShowAddTime(false);
      resumeFromGrace(newEndsAt);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not process extension payment.');
    } finally {
      setPaying(false);
    }
  };

  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const urgency = timeLeft < 60 && !inGrace;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <LinearGradient colors={[COLORS.background, COLORS.surface]} style={StyleSheet.absoluteFill} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={COLORS.text} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <View style={styles.advisorRow}>
            <Image source={advisorImage} style={styles.headerAvatar} />
            <View>
              <ThemedText variant="h3">Live Reading</ThemedText>
              {!sessionEnded && !inGrace && (
                <View style={styles.liveIndicator}>
                  <View style={styles.liveDot} />
                  <ThemedText variant="caption" color="#10B981" style={{ fontFamily: 'Inter_600SemiBold' }}>LIVE</ThemedText>
                </View>
              )}
              {inGrace && (
                <View style={styles.liveIndicator}>
                  <View style={[styles.liveDot, { backgroundColor: COLORS.warning }]} />
                  <ThemedText variant="caption" color={COLORS.warning} style={{ fontFamily: 'Inter_600SemiBold' }}>PAUSED</ThemedText>
                </View>
              )}
              {sessionEnded && (
                <ThemedText variant="caption" color={COLORS.textSecondary}>Ended</ThemedText>
              )}
            </View>
          </View>
          {endsAt && !sessionEnded && !inGrace && (
            <View style={[styles.timer, { borderColor: urgency ? COLORS.error + '88' : COLORS.accent + '88' }]}>
              <Feather name="clock" size={12} color={urgency ? COLORS.error : COLORS.accent} />
              <ThemedText
                variant="caption"
                style={{ color: urgency ? COLORS.error : COLORS.accent, fontFamily: 'Inter_700Bold', marginLeft: 4 }}
              >
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </ThemedText>
            </View>
          )}
        </View>
        <View style={{ width: 36 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          inverted
          renderItem={({ item }) => (
            <MessageBubble
              text={item.message_text}
              senderRole={item.sender_role}
              createdAt={item.created_at}
              isOwn={item.sender_role === profile?.role}
            />
          )}
          contentContainerStyle={{ paddingVertical: 12 }}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={() => (
            <View style={styles.emptyChat}>
              <Feather name="message-circle" size={36} color={COLORS.textSecondary} />
              <ThemedText variant="body" color={COLORS.textSecondary} style={{ marginTop: 12, textAlign: 'center' }}>
                Session is live.{'\n'}Start your reading!
              </ThemedText>
            </View>
          )}
        />

        {/* Grace period overlay */}
        {inGrace && !sessionEnded && (
          <View style={styles.graceOverlay}>
            <LinearGradient colors={['rgba(15,10,30,0.97)', 'rgba(15,10,30,0.99)']} style={StyleSheet.absoluteFill} />
            <View style={styles.graceContent}>
              <View style={styles.graceIcon}>
                <Feather name="clock" size={32} color={COLORS.warning} />
              </View>
              <ThemedText variant="h2" style={{ marginTop: 16, textAlign: 'center' }}>
                Time's Up!
              </ThemedText>
              <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 8, paddingHorizontal: 24 }}>
                Add more time to continue your reading
              </ThemedText>
              <View style={styles.graceTimer}>
                <ThemedText style={{ fontFamily: 'Inter_700Bold', fontSize: 48, color: graceLeft <= 10 ? COLORS.error : COLORS.warning }}>
                  {graceLeft}
                </ThemedText>
                <ThemedText variant="body" color={COLORS.textSecondary}>seconds to add time</ThemedText>
              </View>
              <MysticButton
                onPress={() => setShowAddTime(true)}
                label="Add More Time"
                style={{ width: '80%', marginTop: 8 }}
              />
              <MysticButton
                onPress={endSession}
                label="End Session"
                variant="danger"
                style={{ width: '80%', marginTop: 10 }}
              />
            </View>
          </View>
        )}

        {sessionEnded ? (
          <View style={[styles.endedBanner, { paddingBottom: insets.bottom + 8 }]}>
            <Feather name="check-circle" size={16} color={COLORS.textSecondary} />
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ marginLeft: 8 }}>
              This session has ended
            </ThemedText>
          </View>
        ) : !inGrace ? (
          <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
            <TextInput
              ref={inputRef}
              value={text}
              onChangeText={setText}
              placeholder="Ask anything..."
              placeholderTextColor={COLORS.textSecondary}
              style={styles.textInput}
              multiline
              maxLength={500}
            />
            <Pressable
              onPress={handleSend}
              disabled={!text.trim() || sending}
              style={({ pressed }) => [styles.sendBtn, { opacity: pressed || !text.trim() ? 0.5 : 1 }]}
            >
              <LinearGradient colors={[COLORS.primary, '#4C1D95']} style={styles.sendGradient}>
                <Feather name="send" size={18} color={COLORS.white} />
              </LinearGradient>
            </Pressable>
          </View>
        ) : null}
      </KeyboardAvoidingView>

      {/* Add More Time modal */}
      <Modal
        visible={showAddTime}
        transparent
        animationType="slide"
        onRequestClose={() => !paying && setShowAddTime(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <LinearGradient colors={['#1A0A3A', '#0F0A1E']} style={StyleSheet.absoluteFill} />
            <View style={styles.modalHandle} />

            <ThemedText variant="h2" style={{ textAlign: 'center', marginTop: 8 }}>Add More Time</ThemedText>
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 6, marginBottom: 20 }}>
              Select a duration to continue your reading
            </ThemedText>

            <View style={styles.extGrid}>
              {EXTENSION_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.minutes}
                  onPress={() => setSelectedExtension(opt)}
                  style={[
                    styles.extOption,
                    selectedExtension.minutes === opt.minutes && styles.extSelected,
                  ]}
                >
                  <Feather
                    name="clock"
                    size={18}
                    color={selectedExtension.minutes === opt.minutes ? COLORS.accent : COLORS.textSecondary}
                  />
                  <ThemedText
                    variant="h3"
                    color={selectedExtension.minutes === opt.minutes ? COLORS.text : COLORS.textSecondary}
                    style={{ marginTop: 4 }}
                  >
                    {opt.minutes} min
                  </ThemedText>
                  <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_600SemiBold', marginTop: 2, fontSize: 13 }}>
                    ${opt.price.toFixed(2)}
                  </ThemedText>
                </Pressable>
              ))}
            </View>

            <View style={styles.extSummary}>
              <ThemedText variant="body" color={COLORS.textSecondary}>You're adding</ThemedText>
              <ThemedText variant="h3" color={COLORS.gold}>
                {selectedExtension.minutes} min · ${selectedExtension.price.toFixed(2)}
              </ThemedText>
            </View>

            {paying ? (
              <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                <ActivityIndicator color={COLORS.accent} size="large" />
                <ThemedText variant="body" color={COLORS.textSecondary} style={{ marginTop: 12 }}>Processing payment...</ThemedText>
              </View>
            ) : (
              <>
                <MysticButton
                  onPress={handlePayExtension}
                  label={`Pay $${selectedExtension.price.toFixed(2)} & Continue`}
                  style={{ marginTop: 12 }}
                />
                <MysticButton
                  onPress={() => setShowAddTime(false)}
                  label="Cancel"
                  variant="ghost"
                  style={{ marginTop: 8 }}
                />
              </>
            )}
            <View style={{ height: Math.max(insets.bottom, 16) }} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: 8,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  advisorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerAvatar: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: '#10B981' + '88' },
  liveIndicator: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' },
  timer: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 12, borderWidth: 1, marginTop: 2,
  },
  emptyChat: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 8,
    borderTopWidth: 1, borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface, paddingTop: 8, paddingHorizontal: 12,
  },
  textInput: {
    flex: 1, backgroundColor: COLORS.surface2,
    borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10,
    color: COLORS.text, fontFamily: 'Inter_400Regular', fontSize: 15,
    maxHeight: 100, borderWidth: 1, borderColor: COLORS.border,
  },
  sendBtn: { marginBottom: 2 },
  sendGradient: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  endedBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderTopWidth: 1, borderTopColor: COLORS.border,
    padding: 16, backgroundColor: COLORS.surface,
  },
  graceOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100, alignItems: 'center', justifyContent: 'center',
  },
  graceContent: { alignItems: 'center', width: '100%', paddingHorizontal: 24 },
  graceIcon: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: COLORS.warning + '22',
    borderWidth: 1, borderColor: COLORS.warning + '55',
    alignItems: 'center', justifyContent: 'center',
  },
  graceTimer: { alignItems: 'center', marginVertical: 20 },
  // Add time modal
  modalOverlay: {
    flex: 1, justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  modalSheet: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: 24, paddingTop: 8, overflow: 'hidden',
    borderWidth: 1, borderBottomWidth: 0, borderColor: COLORS.cardBorder,
  },
  modalHandle: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: COLORS.border,
    alignSelf: 'center', marginBottom: 16,
  },
  extGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  extOption: {
    flex: 1, minWidth: '28%',
    backgroundColor: COLORS.surface2,
    borderRadius: 12, padding: 14,
    alignItems: 'center',
    borderWidth: 1, borderColor: COLORS.border,
  },
  extSelected: { borderColor: COLORS.accent, backgroundColor: COLORS.primary + '22' },
  extSummary: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12, padding: 14, marginTop: 16,
    borderWidth: 1, borderColor: COLORS.cardBorder,
  },
});
