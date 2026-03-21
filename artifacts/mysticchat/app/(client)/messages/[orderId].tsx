import React, { useEffect, useState, useRef } from 'react';
import {
  View, StyleSheet, FlatList, TextInput, Pressable, ActivityIndicator,
  KeyboardAvoidingView, Platform,
} from 'react-native';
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

interface Message {
  id: string;
  order_id: string;
  sender_role: 'client' | 'legacy';
  content: string;
  created_at: string;
}

interface Order {
  id: string;
  status: string;
  services: { title: string } | null;
}

export default function OrderMessagesScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { profile } = useAuth();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([]);
  const [order, setOrder] = useState<Order | null>(null);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const listRef = useRef<FlatList>(null);

  const isDelivered = order?.status === 'delivered' || order?.status === 'cancelled' || order?.status === 'expired';
  const isAdvisor = profile?.role === 'legacy';
  // Client cannot send messages after delivery; advisor always can
  const canSend = isAdvisor || !isDelivered;

  useEffect(() => {
    const loadAll = async () => {
      const [msgRes, orderRes] = await Promise.all([
        supabase.from('order_messages').select('*').eq('order_id', orderId).order('created_at', { ascending: true }),
        supabase.from('orders').select('id, status, services(title)').eq('id', orderId).single(),
      ]);
      if (msgRes.data) setMessages(msgRes.data as Message[]);
      if (orderRes.data) setOrder(orderRes.data as any);
      setLoading(false);
    };
    loadAll();

    const channel = supabase
      .channel(`order-messages-${orderId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'order_messages',
        filter: `order_id=eq.${orderId}`,
      }, (payload) => {
        setMessages(prev => [...prev, payload.new as Message]);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'orders',
        filter: `id=eq.${orderId}`,
      }, (payload) => {
        setOrder(prev => prev ? { ...prev, ...payload.new } : null);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [orderId]);

  const handleSend = async () => {
    if (!text.trim() || sending || !canSend) return;
    const msg = text.trim();
    setText('');
    setSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await supabase.from('order_messages').insert({
        order_id: orderId,
        sender_role: profile!.role,
        content: msg,
      });
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
      if (canSend) inputRef.current?.focus();
    }
  };

  const serviceTitle = (order?.services as any)?.title ?? 'Order Thread';

  return (
    <View style={[styles.container, { backgroundColor: COLORS.background }]}>
      <LinearGradient colors={[COLORS.background, COLORS.surface, COLORS.background]} style={StyleSheet.absoluteFill} />
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={COLORS.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <ThemedText variant="h3">{serviceTitle}</ThemedText>
          <ThemedText variant="caption" color={isDelivered ? COLORS.success : COLORS.textSecondary}>
            {isDelivered ? 'Reading delivered' : 'Order thread'}
          </ThemedText>
        </View>
        {isDelivered && <Feather name="check-circle" size={18} color={COLORS.success} />}
      </View>

      {/* Delivered notice for client */}
      {isDelivered && !isAdvisor && (
        <View style={styles.deliveredBanner}>
          <Feather name="lock" size={13} color={COLORS.success} />
          <ThemedText variant="bodySmall" color={COLORS.success} style={{ marginLeft: 8 }}>
            Your reading has been delivered. Messaging is now closed.
          </ThemedText>
        </View>
      )}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={COLORS.accent} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <MessageBubble
                text={item.content}
                senderRole={item.sender_role}
                createdAt={item.created_at}
                isOwn={item.sender_role === profile?.role}
              />
            )}
            contentContainerStyle={{ paddingVertical: 16, flexGrow: 1 }}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            showsVerticalScrollIndicator={false}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={() => (
              <View style={styles.center}>
                <Feather name="message-circle" size={40} color={COLORS.textSecondary} />
                <ThemedText variant="body" color={COLORS.textSecondary} style={{ marginTop: 12, textAlign: 'center' }}>
                  No messages yet.{'\n'}Your reading will appear here.
                </ThemedText>
              </View>
            )}
          />
        )}

        {canSend ? (
          <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
            <View style={styles.inputRow}>
              <TextInput
                ref={inputRef}
                value={text}
                onChangeText={setText}
                placeholder={isAdvisor ? 'Type your reading...' : 'Type a message...'}
                placeholderTextColor={COLORS.textSecondary}
                style={styles.textInput}
                multiline
                maxLength={1000}
                returnKeyType="send"
                onSubmitEditing={handleSend}
              />
              <Pressable
                onPress={handleSend}
                disabled={!text.trim() || sending}
                style={({ pressed }) => [styles.sendBtn, { opacity: pressed || !text.trim() ? 0.6 : 1 }]}
              >
                <LinearGradient colors={[COLORS.primary, '#4C1D95']} style={styles.sendGradient}>
                  <Feather name="send" size={18} color={COLORS.white} />
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={[styles.closedBar, { paddingBottom: insets.bottom + 8 }]}>
            <Feather name="lock" size={14} color={COLORS.textSecondary} />
            <ThemedText variant="bodySmall" color={COLORS.textSecondary} style={{ marginLeft: 8 }}>
              Messaging closed after delivery
            </ThemedText>
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: 12,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  deliveredBanner: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.success + '11',
    borderBottomWidth: 1, borderBottomColor: COLORS.success + '22',
    paddingHorizontal: 16, paddingVertical: 10,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  inputBar: {
    borderTopWidth: 1, borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface, paddingTop: 8, paddingHorizontal: 12,
  },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  textInput: {
    flex: 1, backgroundColor: COLORS.surface2,
    borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10,
    color: COLORS.text, fontFamily: 'Inter_400Regular', fontSize: 15,
    maxHeight: 120, borderWidth: 1, borderColor: COLORS.border,
  },
  sendBtn: { marginBottom: 2 },
  sendGradient: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  closedBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderTopWidth: 1, borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface, paddingTop: 14, paddingHorizontal: 12,
  },
});
