import React, { useEffect, useState } from 'react';
import {
  View, StyleSheet, ScrollView, Alert, ActivityIndicator, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';
import MysticButton from '@/components/ui/MysticButton';

interface Order {
  id: string;
  status: 'pending' | 'in_progress' | 'delivered' | 'expired' | 'cancelled';
  question_text: string | null;
  total_price: number;
  express_selected: boolean;
  paid: boolean;
  created_at: string;
  delivered_video_url: string | null;
  services: { title: string; type: string; slug: string } | null;
  profiles: { display_name: string | null } | null;
}

export default function AdvisorOrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from('orders')
        .select('*, services(title, type, slug), profiles(display_name)')
        .eq('id', id)
        .single();
      if (data) setOrder(data as any);
      setLoading(false);
    };
    if (id) load();
  }, [id]);

  const updateStatus = async (status: Order['status']) => {
    setUpdating(true);
    const { error } = await supabase
      .from('orders')
      .update({ status, ...(status === 'delivered' ? { delivered_at: new Date().toISOString() } : {}) })
      .eq('id', id);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setOrder(prev => prev ? { ...prev, status } : null);
    }
    setUpdating(false);
  };

  const pickAndUploadVideo = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Not Available', 'Video upload is available on the mobile app only.');
      return;
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Allow access to your media library to upload a video.');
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

      const { error: dbError } = await supabase
        .from('orders')
        .update({
          status: 'delivered',
          delivered_at: new Date().toISOString(),
          delivered_video_url: publicUrl,
        })
        .eq('id', id);

      if (dbError) throw new Error(dbError.message);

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

  const clientName = (order.profiles as any)?.display_name ?? 'Client';
  const svc = order.services as any;
  const serviceType = svc?.type;
  const isBroomVideo = svc?.slug === 'broom-video-reading';

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <LinearGradient colors={[COLORS.background, COLORS.surface, COLORS.background]} style={StyleSheet.absoluteFill} />
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32 }]}
      >
        <View style={styles.nav}>
          <Feather name="arrow-left" size={24} color={COLORS.text} onPress={() => router.back()} />
          <ThemedText variant="h3">Manage Order</ThemedText>
          <View style={{ width: 24 }} />
        </View>

        <LinearGradient colors={['#2D1B69', '#1A0E3A']} style={styles.infoCard}>
          <ThemedText variant="label" color={COLORS.textSecondary}>CLIENT</ThemedText>
          <ThemedText variant="h2" style={{ marginTop: 4 }}>{clientName}</ThemedText>
          {svc && (
            <ThemedText variant="body" color={COLORS.accent} style={{ marginTop: 4 }}>{svc.title}</ThemedText>
          )}
          <View style={styles.tagRow}>
            {order.express_selected && (
              <View style={styles.expressBadge}>
                <Feather name="zap" size={11} color={COLORS.gold} />
                <ThemedText variant="caption" style={{ color: COLORS.gold, marginLeft: 3 }}>Express</ThemedText>
              </View>
            )}
            <View style={[styles.paidBadge, {
              borderColor: order.paid ? COLORS.success + '55' : COLORS.warning + '55',
              backgroundColor: order.paid ? COLORS.success + '22' : COLORS.warning + '22',
            }]}>
              <Feather name={order.paid ? 'check' : 'clock'} size={11} color={order.paid ? COLORS.success : COLORS.warning} />
              <ThemedText variant="caption" style={{ color: order.paid ? COLORS.success : COLORS.warning, marginLeft: 3 }}>
                {order.paid ? 'Paid' : 'Unpaid'}
              </ThemedText>
            </View>
            <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_700Bold' }}>${order.total_price.toFixed(2)}</ThemedText>
          </View>
        </LinearGradient>

        {order.question_text && (
          <View style={styles.section}>
            <ThemedText variant="label" color={COLORS.textSecondary} style={{ marginBottom: 8 }}>CLIENT QUESTION</ThemedText>
            <ThemedText variant="body">{order.question_text}</ThemedText>
          </View>
        )}

        {/* Actions */}
        <View style={styles.section}>
          <ThemedText variant="label" color={COLORS.textSecondary} style={{ marginBottom: 12 }}>ACTIONS</ThemedText>
          <View style={styles.actions}>
            {order.status === 'pending' && (
              <MysticButton onPress={() => updateStatus('in_progress')} label="Start Reading" loading={updating} />
            )}

            {order.status === 'in_progress' && !isBroomVideo && (
              <MysticButton onPress={() => updateStatus('delivered')} label="Mark Delivered" variant="gold" loading={updating} />
            )}

            {/* Broom video upload */}
            {order.status === 'in_progress' && isBroomVideo && (
              <View style={styles.uploadSection}>
                <View style={styles.uploadInfo}>
                  <Feather name="film" size={20} color={COLORS.accent} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <ThemedText variant="h3">Upload Broom Turning Video</ThemedText>
                    <ThemedText variant="bodySmall" color={COLORS.textSecondary} style={{ marginTop: 2 }}>
                      Record and upload the broom turning session. The client will receive a private link.
                    </ThemedText>
                  </View>
                </View>
                <MysticButton
                  onPress={pickAndUploadVideo}
                  label={uploading ? 'Uploading...' : 'Select & Upload Video'}
                  variant="gold"
                  loading={uploading}
                />
              </View>
            )}

            {/* Already delivered with video */}
            {order.status === 'delivered' && order.delivered_video_url && (
              <View style={styles.deliveredInfo}>
                <Feather name="check-circle" size={20} color={COLORS.success} />
                <ThemedText variant="body" color={COLORS.success} style={{ marginLeft: 8 }}>
                  Video delivered to client
                </ThemedText>
              </View>
            )}

            {['pending', 'in_progress'].includes(order.status) && (
              <MysticButton onPress={() => updateStatus('cancelled')} label="Cancel Order" variant="danger" loading={updating} />
            )}
          </View>
        </View>

        <MysticButton
          onPress={() => router.push({ pathname: '/(legacy)/messages/[orderId]', params: { orderId: id } })}
          label="Message Client"
          variant="ghost"
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { paddingHorizontal: 20, gap: 16 },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  infoCard: { borderRadius: 20, padding: 20, borderWidth: 1, borderColor: COLORS.cardBorder, gap: 2 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  expressBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.gold + '22', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20,
  },
  paidBadge: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20, borderWidth: 1,
  },
  section: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.cardBorder },
  actions: { gap: 10 },
  uploadSection: { gap: 12 },
  uploadInfo: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: COLORS.surface2, borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: COLORS.cardBorder,
  },
  deliveredInfo: { flexDirection: 'row', alignItems: 'center', padding: 12 },
});
