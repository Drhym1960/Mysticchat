import React, { useEffect, useState, useRef } from 'react';
import { View, StyleSheet, FlatList, TextInput, Pressable, Image } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MessageBubble from '@/components/ui/MessageBubble';

const advisorImage = require('@/assets/service-live.png');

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
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [sessionEnded, setSessionEnded] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const load = async () => {
      const [{ data: msgs }, { data: sess }] = await Promise.all([
        supabase.from('live_chat_messages').select('*').eq('session_id', sessionId).order('created_at', { ascending: false }),
        supabase.from('live_chat_sessions').select('ends_at, status').eq('id', sessionId).single(),
      ]);
      if (msgs) setMessages(msgs);
      if (sess?.ends_at) {
        const end = new Date(sess.ends_at);
        setEndsAt(end);
        const left = Math.max(0, Math.floor((end.getTime() - Date.now()) / 1000));
        setTimeLeft(left);
      }
      if (sess?.status === 'ended') setSessionEnded(true);
    };
    load();

    // Realtime messages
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

    // Session status watch
    const sessChannel = supabase
      .channel(`live-session-${sessionId}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public',
        table: 'live_chat_sessions',
        filter: `id=eq.${sessionId}`,
      }, (payload) => {
        if (payload.new.status === 'ended') setSessionEnded(true);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(msgChannel);
      supabase.removeChannel(sessChannel);
      timerRef.current && clearInterval(timerRef.current);
    };
  }, [sessionId]);

  useEffect(() => {
    if (!endsAt) return;
    timerRef.current = setInterval(() => {
      const left = Math.max(0, Math.floor((endsAt.getTime() - Date.now()) / 1000));
      setTimeLeft(left);
      if (left === 0) {
        clearInterval(timerRef.current!);
        setSessionEnded(true);
      }
    }, 1000);
    return () => { timerRef.current && clearInterval(timerRef.current!); };
  }, [endsAt]);

  const handleSend = async () => {
    if (!text.trim() || sending || sessionEnded) return;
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

  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const urgency = timeLeft < 60;

  return (
    <View style={[styles.container, { backgroundColor: COLORS.background }]}>
      <LinearGradient colors={[COLORS.background, COLORS.surface]} style={StyleSheet.absoluteFill} />

      {/* Header with timer */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={COLORS.text} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <View style={styles.advisorRow}>
            <Image source={advisorImage} style={styles.headerAvatar} />
            <View>
              <ThemedText variant="h3">Live Reading</ThemedText>
              <View style={styles.liveIndicator}>
                <View style={styles.liveDot} />
                <ThemedText variant="caption" color="#10B981" style={{ fontFamily: 'Inter_600SemiBold' }}>LIVE</ThemedText>
              </View>
            </View>
          </View>
          {endsAt && !sessionEnded && (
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
          {sessionEnded && (
            <ThemedText variant="caption" color={COLORS.error}>Session ended</ThemedText>
          )}
        </View>
        <View style={{ width: 36 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={0}>
        <FlatList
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
        />

        {sessionEnded ? (
          <View style={[styles.endedBanner, { paddingBottom: insets.bottom + 8 }]}>
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ textAlign: 'center' }}>
              This session has ended
            </ThemedText>
          </View>
        ) : (
          <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
            <View style={styles.inputRow}>
              <TextInput
                ref={inputRef}
                value={text}
                onChangeText={setText}
                placeholder="Ask anything..."
                placeholderTextColor={COLORS.textSecondary}
                style={styles.textInput}
                multiline
                maxLength={500}
                editable={!sessionEnded}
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
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 8,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  advisorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerAvatar: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: '#10B981' + '88' },
  liveIndicator: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 2,
  },
  inputBar: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingTop: 8,
    paddingHorizontal: 12,
  },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  textInput: {
    flex: 1,
    backgroundColor: COLORS.surface2,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: COLORS.text,
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sendBtn: { marginBottom: 2 },
  sendGradient: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  endedBanner: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    padding: 16,
    backgroundColor: COLORS.surface,
  },
});
