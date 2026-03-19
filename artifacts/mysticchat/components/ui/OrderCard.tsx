import React from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import ThemedText from './ThemedText';
import { COLORS } from '@/constants/colors';
import { Feather } from '@expo/vector-icons';

interface OrderCardProps {
  id: string;
  status: 'pending' | 'in_progress' | 'delivered' | 'expired' | 'cancelled';
  questionText: string | null;
  totalPrice: number;
  expressSelected: boolean;
  createdAt: string;
  serviceName?: string;
  onPress: () => void;
}

const statusConfig = {
  pending: { label: 'Pending', color: COLORS.warning, icon: 'clock' as const },
  in_progress: { label: 'In Progress', color: COLORS.accent, icon: 'loader' as const },
  delivered: { label: 'Delivered', color: COLORS.success, icon: 'check-circle' as const },
  expired: { label: 'Expired', color: COLORS.textSecondary, icon: 'x-circle' as const },
  cancelled: { label: 'Cancelled', color: COLORS.error, icon: 'x-circle' as const },
};

export default function OrderCard({ id, status, questionText, totalPrice, expressSelected, createdAt, serviceName, onPress }: OrderCardProps) {
  const cfg = statusConfig[status];
  const date = new Date(createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.9 : 1 }]}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <ThemedText variant="label" color={COLORS.textSecondary}>{date}</ThemedText>
          {serviceName && (
            <ThemedText variant="h3" numberOfLines={1} style={{ marginTop: 2 }}>{serviceName}</ThemedText>
          )}
        </View>
        <View style={[styles.statusBadge, { backgroundColor: cfg.color + '22', borderColor: cfg.color + '55' }]}>
          <Feather name={cfg.icon} size={12} color={cfg.color} />
          <ThemedText variant="caption" style={{ color: cfg.color, marginLeft: 4, fontFamily: 'Inter_600SemiBold' }}>
            {cfg.label}
          </ThemedText>
        </View>
      </View>
      {questionText && (
        <ThemedText variant="bodySmall" color={COLORS.textSecondary} numberOfLines={2} style={styles.question}>
          {questionText}
        </ThemedText>
      )}
      <View style={styles.footer}>
        <View style={styles.tags}>
          {expressSelected && (
            <View style={styles.expressTag}>
              <Feather name="zap" size={11} color={COLORS.gold} />
              <ThemedText variant="caption" style={{ color: COLORS.gold, marginLeft: 3, fontFamily: 'Inter_600SemiBold' }}>
                Express
              </ThemedText>
            </View>
          )}
        </View>
        <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_700Bold', fontSize: 15 }}>
          ${totalPrice.toFixed(2)}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    gap: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  question: {
    lineHeight: 20,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  tags: {
    flexDirection: 'row',
    gap: 6,
  },
  expressTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gold + '22',
    borderWidth: 1,
    borderColor: COLORS.gold + '55',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
});
