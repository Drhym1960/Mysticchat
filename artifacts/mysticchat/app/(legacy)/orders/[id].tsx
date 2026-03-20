import React, { useEffect, useState, useRef } from 'react';
import {
  View, StyleSheet, FlatList, TextInput, Pressable,
  Alert, ActivityIndicator, Platform,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';

import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';

interface Order {
  id: string;
  status: 'pending' | 'in_progress' | 'delivered' | 'expired' | 'cancelled';
  question_text: string | null;
  total_price: number;
  express_selected: boolean;
  paid: boolean;
  created_at: string;
  delivered_at: string | null;
  delivered_video_url: string | null;
  services: { title: string; type: string; slug: string } | null;
  profiles: { display_name: string | null; id: string } | null;
}

interface Message {
  id: string;
  order_id: string;
  sender_role: 'client' | 'legacy';
  content: string;
  created_at: string;
}

const STATUS_COLOR: Record<string, string> = {
  pending: COLORS.warning,
  in_progress: COLORS.accent,
  delivered: COLORS.success,
  expired: COLORS.textSecondary,
  cancelled: '#EF4444',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  delivered: 'Delivered',
  expired: 'Expired',
  cancelled: 'Cancelled',
};

function MessageBubble({ msg }: { msg: Message }) {
  const isAdvisor = msg.sender_role === 'legacy';
  const time = new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <View style={[bubbleStyles.row, isAdvisor ? bubbleStyles.rowRight : bubbleStyles.rowLeft]}>
      <View style={[bubbleStyles.bubble, isAdvisor ? bubbleStyles.advisorBubble : bubbleStyles.clientBubble]}>
        <ThemedText style={[bubbleStyles.text, { color: isAdvisor ? '#fff' : COLORS.text }]}>
          {msg.content}
        </ThemedText>
        <ThemedText style={[bubbleStyles.time, { color: isAdvisor ? 'rgba(255,255,255,0.6)' : COLORS.textSecondary }]}>
          {isAdvisor ? 'You' : 'Client'} · {time}
        </ThemedText>
      </View>
    </View>
  );
}

const bubbleStyles = StyleSheet.create({
  row: { paddingHorizontal: 16, marginBottom: 6 },
  rowLeft: { alignItems: 'flex-start' },
  rowRight: { alignItems: 'flex-end' },
  bubble: { maxWidth: '80%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  advisorBubble: { backgroundColor: COLORS.primary, borderBottomRightRadius: 4 },
  clientBubble: { backgroundColor: COLORS.surface2, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: COLORS.border },
  text: { fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 21 },
  time: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 4 },
});

export default function AdvisorOrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<Order | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const listRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);

  const loadOrder = async () => {
    const { data } = await supabase
      .from('orders')
      .select('*, services(title, type, slug), profiles(display_name, id)')
      .eq('id', id)
      .single();
    if (data) setOrder(data as any);
  };

  const loadMessages = async () => {
    const { data } = await supabase
      .from('order_messages')
      .select('*')
      .eq('order_id', id)
      .order('created_at', { ascending: true });
    if (data) setMessages(data as Message[]);
    setLoading(false);
  };

  useEffect(() => {
    if (!id) return;
    loadOrder();
    loadMessages();

    const channel = supabase
      .channel(`advisor-order-${id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'order_messages',
        filter: `order_id=eq.${id}`,
      }, (payload) => {
        setMessages(prev => [...prev, payload.new as Message]);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'orders',
        filter: `id=eq.${id}`,
      }, (payload) => {
        setOrder(prev => prev ? { ...prev, ...payload.new } : null);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id]);

  const handleSend = async () => {
    if (!text.trim() || sending) return;
    const msg = text.trim();
    setText('');
    setSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await supabase.from('order_messages').insert({
        order_id: id,
        sender_role: 'legacy',
        content: msg,
      });
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setSending(false);
    }
  };

  const updateStatus = async (status: Order['status']) => {
    setUpdating(true);
    const updates: any = { status };
    if (status === 'delivered') updates.delivered_at = new Date().toISOString();
    const { error } = await supabase.from('orders').update(updates).eq('id', id);
    if (error) Alert.alert('Error', error.message);
    else setOrder(prev => prev ? { ...prev, ...updates } : null);
    setUpdating(false);
  };

  const pickAndUploadVideo = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Not Available', 'Video upload is only available on mobile.');
      return;
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Allow access to your media library.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      quality: 1,
      videoMaxDuration: 600,
    });
    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    const ext = asset.uri.split('.').pop() ?? 'mp4';
    const fileName = `${id}-${Date.now()}.${ext}`;

    setUploading(true);
    try {
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      const { error: uploadError } = await supabase.storage
        .from('order-videos')
        .upload(fileName, blob, { contentType: `video/${ext}`, upsert: true });
      if (uploadError) throw new Error(uploadError.message);

      const { data: urlData } = supabase.storage.from('order-videos').getPublicUrl(fileName);
      const publicUrl = urlData.publicUrl;

      await supabase.from('orders').update({
        status: 'delivered',
        delivered_at: new Date().toISOString(),
        delivered_video_url: publicUrl,
      }).eq('id', id);

      // Send video link as message too
      await supabase.from('order_messages').insert({
        order_id: id,
        sender_role: 'legacy',
        content: `🎥 Your broom turning video is ready! [View Video](${publicUrl})`,
      });

      setOrder(prev => prev ? { ...prev, status: 'delivered', delivered_video_url: publicUrl } : null);
      Alert.alert('Delivered!', 'Video uploaded and sent to the client.');
    } catch (err: any) {
      Alert.alert('Upload Failed', err.message);
    } finally {
      setUploading(false);
    }
  };

  if (loading || !order) {
    return (
      <View style={[styles.center, { backgroundColor: COLORS.background }]}>
        <ActivityIndicator color={COLORS.gold} size="large" />
      </View>
    );
  }

  const svc = order.services as any;
  const clientName = (order.profiles as any)?.display_name ?? 'Client';
  const isBroom = svc?.slug === 'broom-turning-reading';
  const isDelivered = order.status === 'delivered' || order.status === 'cancelled' || order.status === 'expired';
  const statusColor = STATUS_COLOR[order.status] ?? COLORS.textSecondary;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <LinearGradient colors={[COLORS.background, COLORS.surface, COLORS.background]} style={StyleSheet.absoluteFill} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={COLORS.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <ThemedText variant="h3" numberOfLines={1}>{clientName}</ThemedText>
          <ThemedText variant="caption" color={COLORS.textSecondary} numberOfLines={1}>
            {svc?.title ?? 'Order'} · <ThemedText variant="caption" color={statusColor}>{STATUS_LABEL[order.status]}</ThemedText>
          </ThemedText>
        </View>
        <View style={styles.headerRight}>
          {order.express_selected && (
            <View style={styles.expressBadge}>
              <Feather name="zap" size={10} color={COLORS.gold} />
              <ThemedText variant="caption" color={COLORS.gold} style={{ marginLeft: 3, fontFamily: 'Inter_600SemiBold' }}>Express</ThemedText>
            </View>
          )}
          <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_700Bold', fontSize: 15 }}>
            ${order.total_price.toFixed(2)}
          </ThemedText>
        </View>
      </View>

      {/* Client Question Banner */}
      {order.question_text ? (
        <View style={styles.questionBanner}>
          <Feather name="help-circle" size={14} color={COLORS.accent} />
          <ThemedText variant="bodySmall" color={COLORS.textSecondary} style={{ flex: 1, marginLeft: 8 }} numberOfLines={2}>
            {order.question_text}
          </ThemedText>
        </View>
      ) : null}

      {/* Action buttons for pending */}
      {order.status === 'pending' && (
        <View style={styles.actionBanner}>
          <Pressable
            onPress={() => updateStatus('in_progress')}
            disabled={updating}
            style={[styles.actionBtn, { backgroundColor: COLORS.accent + '22', borderColor: COLORS.accent + '55' }]}
          >
            {updating ? <ActivityIndicator size="small" color={COLORS.accent} /> : <Feather name="play" size={14} color={COLORS.accent} />}
            <ThemedText variant="label" color={COLORS.accent} style={{ marginLeft: 6 }}>Start Reading</ThemedText>
          </Pressable>
          <Pressable
            onPress={() => Alert.alert('Cancel Order', 'Cancel this order?', [
              { text: 'No' },
              { text: 'Yes', style: 'destructive', onPress: () => updateStatus('cancelled') },
            ])}
            disabled={updating}
            style={[styles.actionBtn, { backgroundColor: '#EF444422', borderColor: '#EF444455' }]}
          >
            <Feather name="x" size={14} color="#EF4444" />
            <ThemedText variant="label" color="#EF4444" style={{ marginLeft: 6 }}>Cancel</ThemedText>
          </Pressable>
        </View>
      )}

      {/* Broom video upload (when in_progress) */}
      {order.status === 'in_progress' && isBroom && (
        <View style={styles.actionBanner}>
          <Pressable
            onPress={pickAndUploadVideo}
            disabled={uploading}
            style={[styles.actionBtn, { flex: 1, backgroundColor: COLORS.gold + '22', borderColor: COLORS.gold + '55' }]}
          >
            {uploading
              ? <ActivityIndicator size="small" color={COLORS.gold} />
              : <Feather name="upload" size={14} color={COLORS.gold} />
            }
            <ThemedText variant="label" color={COLORS.gold} style={{ marginLeft: 6 }}>
              {uploading ? 'Uploading video...' : 'Upload & Send Broom Video'}
            </ThemedText>
          </Pressable>
        </View>
      )}

      {/* Mark Delivered (in_progress, non-broom) */}
      {order.status === 'in_progress' && !isBroom && (
        <View style={styles.actionBanner}>
          <Pressable
            onPress={() => Alert.alert('Mark Delivered', 'Mark this reading as delivered?', [
              { text: 'Not yet' },
              { text: 'Yes, Deliver', onPress: () => updateStatus('delivered') },
            ])}
            disabled={updating}
            style={[styles.actionBtn, { flex: 1, backgroundColor: COLORS.success + '22', borderColor: COLORS.success + '55' }]}
          >
            {updating ? <ActivityIndicator size="small" color={COLORS.success} /> : <Feather name="check-circle" size={14} color={COLORS.success} />}
            <ThemedText variant="label" color={COLORS.success} style={{ marginLeft: 6 }}>Mark as Delivered</ThemedText>
          </Pressable>
          <Pressable
            onPress={() => Alert.alert('Cancel Order', 'Cancel this order?', [
              { text: 'No' },
              { text: 'Yes', style: 'destructive', onPress: () => updateStatus('cancelled') },
            ])}
            disabled={updating}
            style={[styles.actionBtn, { backgroundColor: '#EF444422', borderColor: '#EF444455' }]}
          >
            <Feather name="x" size={14} color="#EF4444" />
          </Pressable>
        </View>
      )}

      {/* Delivered banner */}
      {order.status === 'delivered' && (
        <View style={[styles.actionBanner, { backgroundColor: COLORS.success + '11' }]}>
          <Feather name="check-circle" size={14} color={COLORS.success} />
          <ThemedText variant="label" color={COLORS.success} style={{ marginLeft: 8 }}>
            Reading delivered · You can still send follow-up messages
          </ThemedText>
        </View>
      )}

      {/* Message thread */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={0}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <MessageBubble msg={item} />}
          contentContainerStyle={{ paddingVertical: 12, flexGrow: 1 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={() => (
            <View style={styles.emptyChat}>
              <Feather name="message-square" size={36} color={COLORS.textSecondary} />
              <ThemedText variant="body" color={COLORS.textSecondary} style={{ marginTop: 12, textAlign: 'center' }}>
                No messages yet.{'\n'}Type your reading below.
              </ThemedText>
            </View>
          )}
        />

        {/* Input bar — advisor can always type */}
        <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
          <TextInput
            ref={inputRef}
            value={text}
            onChangeText={setText}
            placeholder={isDelivered ? 'Send a follow-up message...' : 'Type your reading here...'}
            placeholderTextColor={COLORS.textSecondary}
            style={styles.textInput}
            multiline
            maxLength={2000}
          />
          <Pressable
            onPress={handleSend}
            disabled={!text.trim() || sending}
            style={({ pressed }) => [styles.sendBtn, { opacity: pressed || !text.trim() ? 0.5 : 1 }]}
          >
            <LinearGradient colors={[COLORS.primary, '#4C1D95']} style={styles.sendGradient}>
              {sending
                ? <ActivityIndicator size="small" color="#fff" />
                : <Feather name="send" size={18} color="#fff" />
              }
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 10,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
    gap: 12,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  expressBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.gold + '22', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10,
  },
  questionBanner: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: COLORS.accent + '11',
    borderBottomWidth: 1, borderBottomColor: COLORS.accent + '22',
    paddingHorizontal: 16, paddingVertical: 10,
  },
  actionBanner: {
    flexDirection: 'row', gap: 8,
    paddingHorizontal: 12, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
    alignItems: 'center',
  },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 12, borderWidth: 1,
  },
  emptyChat: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 8,
    paddingHorizontal: 12, paddingTop: 8,
    borderTopWidth: 1, borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  textInput: {
    flex: 1,
    backgroundColor: COLORS.surface2,
    borderRadius: 20,
    paddingHorizontal: 16, paddingVertical: 10,
    color: COLORS.text,
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    maxHeight: 120,
    borderWidth: 1, borderColor: COLORS.border,
  },
  sendBtn: { marginBottom: 2 },
  sendGradient: {
    width: 42, height: 42, borderRadius: 21,
    alignItems: 'center', justifyContent: 'center',
  },
});
