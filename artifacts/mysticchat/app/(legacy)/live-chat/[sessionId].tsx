import React, { useEffect, useState, useRef } from 'react';
import {
  View, StyleSheet, FlatList, TextInput, Pressable,
  Alert, Platform,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MessageBubble from '@/components/ui/MessageBubble';

const GRACE_SECONDS = 35;

interface Message {
  id: string;
  session_id: string;
  sender_role: 'client' | 'legacy';
  message_text: string;
  created_at: string;
}

export default function AdvisorLiveChatScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const graceRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [inGrace, setInGrace] = useState(false);
  const [graceLeft, setGraceLeft] = useState(GRACE_SECONDS);

  const clearAllTimers = () => {
    timerRef.current && clearInterval(timerRef.current);
    graceRef.current && clearInterval(graceRef.current);
  };

  const startGrace = () => {
    clearAllTimers();
    setInGrace(true);
    setGraceLeft(GRACE_SECONDS);

    graceRef.current = setInterval(() => {
      setGraceLeft(prev => {
        const next = prev - 1;
        if (next <= 0) {
          clearInterval(graceRef.current!);
          forceEndSession();
          return 0;
        }
        return next;
      });
    }, 1000);
  };

  const forceEndSession = async () => {
    clearAllTimers();
    setSessionEnded(true);
    setInGrace(false);
    await supabase
      .from('live_chat_sessions')
      .update({ status: 'ended' })
      .eq('id', sessionId);
  };

  const endSessionManually = () => {
    Alert.alert('End Session', 'End this live chat session now?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'End Session',
        style: 'destructive',
        onPress: async () => {
          clearAllTimers();
          await supabase.from('live_chat_sessions').update({ status: 'ended' }).eq('id', sessionId);
          setSessionEnded(true);
          router.back();
        },
      },
    ]);
  };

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
      .channel(`advisor-live-${sessionId}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public',
        table: 'live_chat_messages',
        filter: `session_id=eq.${sessionId}`,
      }, (payload) => {
        setMessages(prev => [payload.new as Message, ...prev]);
      })
      .subscribe();

    const sessChannel = supabase
      .channel(`advisor-session-watch-${sessionId}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public',
        table: 'live_chat_sessions',
        filter: `id=eq.${sessionId}`,
      }, (payload) => {
        if (payload.new.status === 'ended') {
          clearAllTimers();
          setSessionEnded(true);
          setInGrace(false);
        }
        // Client extended the session
        if (payload.new.ends_at && payload.new.status === 'accepted') {
          const newEnd = new Date(payload.new.ends_at);
          const newLeft = Math.max(0, Math.floor((newEnd.getTime() - Date.now()) / 1000));
          if (newLeft > 0) {
            clearAllTimers();
            setInGrace(false);
            setEndsAt(newEnd);
            setTimeLeft(newLeft);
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
    return () => { timerRef.current && clearInterval(timerRef.current!); };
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
        sender_role: 'legacy',
        message_text: msg,
      });
    } finally {
      setSending(false);
      inputRef.current?.focus();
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
          <ThemedText variant="h3">Live Session</ThemedText>
          {inGrace && !sessionEnded && (
            <View style={[styles.graceTimerPill, { borderColor: COLORS.warning + '88' }]}>
              <Feather name="pause-circle" size={12} color={COLORS.warning} />
              <ThemedText variant="caption" style={{ color: COLORS.warning, fontFamily: 'Inter_700Bold', marginLeft: 4 }}>
                PAUSED · Client has {graceLeft}s to extend
              </ThemedText>
            </View>
          )}
          {endsAt && !sessionEnded && !inGrace && (
            <View style={[styles.timer, { borderColor: urgency ? COLORS.error + '88' : COLORS.gold + '88' }]}>
              <Feather name="clock" size={12} color={urgency ? COLORS.error : COLORS.gold} />
              <ThemedText variant="caption" style={{ color: urgency ? COLORS.error : COLORS.gold, fontFamily: 'Inter_700Bold', marginLeft: 4 }}>
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </ThemedText>
            </View>
          )}
        </View>
        {!sessionEnded && (
          <Pressable onPress={endSessionManually} style={styles.endBtn}>
            <Feather name="x-circle" size={22} color={COLORS.error} />
          </Pressable>
        )}
        {sessionEnded && <View style={{ width: 36 }} />}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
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
              isOwn={item.sender_role === 'legacy'}
            />
          )}
          contentContainerStyle={{ paddingVertical: 12 }}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={() => (
            <View style={styles.emptyChat}>
              <Feather name="message-circle" size={36} color={COLORS.textSecondary} />
              <ThemedText variant="body" color={COLORS.textSecondary} style={{ marginTop: 12, textAlign: 'center' }}>
                Session active.{'\n'}Reply to your client below.
              </ThemedText>
            </View>
          )}
        />

        {/* Grace period banner for advisor */}
        {inGrace && !sessionEnded && (
          <View style={styles.graceBanner}>
            <Feather name="pause-circle" size={18} color={COLORS.warning} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <ThemedText variant="label" color={COLORS.warning} style={{ fontFamily: 'Inter_600SemiBold' }}>
                Session Paused
              </ThemedText>
              <ThemedText variant="caption" color={COLORS.textSecondary}>
                Client has {graceLeft} seconds to add more time
              </ThemedText>
            </View>
            <Pressable onPress={endSessionManually} style={styles.endNowBtn}>
              <ThemedText variant="caption" color={COLORS.error} style={{ fontFamily: 'Inter_600SemiBold' }}>End Now</ThemedText>
            </Pressable>
          </View>
        )}

        {sessionEnded ? (
          <View style={[styles.endedBanner, { paddingBottom: insets.bottom + 8 }]}>
            <Feather name="check-circle" size={16} color={COLORS.textSecondary} />
            <ThemedText variant="body" color={COLORS.textSecondary} style={{ marginLeft: 8 }}>
              Session ended
            </ThemedText>
          </View>
        ) : (
          <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
            <TextInput
              ref={inputRef}
              value={text}
              onChangeText={setText}
              placeholder={inGrace ? 'Session paused...' : 'Reply to client...'}
              placeholderTextColor={COLORS.textSecondary}
              style={[styles.textInput, inGrace && { opacity: 0.5 }]}
              multiline
              maxLength={500}
              editable={!inGrace && !sessionEnded}
            />
            <Pressable
              onPress={handleSend}
              disabled={!text.trim() || sending || inGrace}
              style={({ pressed }) => [styles.sendBtn, { opacity: pressed || !text.trim() || inGrace ? 0.5 : 1 }]}
            >
              <LinearGradient colors={[COLORS.gold, '#D97706']} style={styles.sendGradient}>
                <Feather name="send" size={18} color={COLORS.black} />
              </LinearGradient>
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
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
  endBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 2,
  },
  graceTimerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 2,
    backgroundColor: COLORS.warning + '11',
  },
  emptyChat: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  graceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warning + '11',
    borderTopWidth: 1,
    borderTopColor: COLORS.warning + '33',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  endNowBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.error + '22',
    borderWidth: 1,
    borderColor: COLORS.error + '44',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingTop: 8,
    paddingHorizontal: 12,
  },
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
  sendGradient: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  endedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    padding: 16,
    backgroundColor: COLORS.surface,
  },
});
