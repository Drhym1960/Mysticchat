import React from 'react';
import { Pressable, Image, StyleSheet, View, ImageSourcePropType } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import ThemedText from './ThemedText';
import { COLORS } from '@/constants/colors';
import { Feather } from '@expo/vector-icons';

interface ServiceCardProps {
  title: string;
  description: string | null;
  basePrice: number;
  type: 'order' | 'live' | 'video';
  image?: ImageSourcePropType;
  onPress: () => void;
  freeAvailable?: boolean;
}

const typeConfig = {
  order: { icon: 'star' as const, label: 'Reading', color: COLORS.accent },
  live: { icon: 'message-circle' as const, label: 'Live Chat', color: '#10B981' },
  video: { icon: 'video' as const, label: 'Video', color: COLORS.gold },
};

export default function ServiceCard({ title, description, basePrice, type, image, onPress, freeAvailable }: ServiceCardProps) {
  const config = typeConfig[type];

  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.9 : 1 }]}
    >
      <View style={styles.imageContainer}>
        {image ? (
          <Image source={image} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={[styles.imagePlaceholder, { backgroundColor: COLORS.surface2 }]}>
            <Feather name={config.icon} size={32} color={COLORS.accent} />
          </View>
        )}
        <LinearGradient
          colors={['transparent', 'rgba(15,10,30,0.9)']}
          style={StyleSheet.absoluteFill}
        />
        {freeAvailable && (
          <View style={styles.freeBadge}>
            <ThemedText variant="caption" style={{ color: COLORS.black, fontFamily: 'Inter_700Bold' }}>
              FREE
            </ThemedText>
          </View>
        )}
        <View style={[styles.typeBadge, { backgroundColor: config.color + '33', borderColor: config.color + '66' }]}>
          <Feather name={config.icon} size={11} color={config.color} />
          <ThemedText variant="caption" style={{ color: config.color, fontFamily: 'Inter_600SemiBold', marginLeft: 3 }}>
            {config.label}
          </ThemedText>
        </View>
      </View>
      <View style={styles.content}>
        <ThemedText variant="h3" numberOfLines={1}>{title}</ThemedText>
        {description && (
          <ThemedText variant="bodySmall" color={COLORS.textSecondary} numberOfLines={2} style={{ marginTop: 3 }}>
            {description}
          </ThemedText>
        )}
        <View style={styles.footer}>
          <ThemedText style={{ color: COLORS.gold, fontFamily: 'Inter_700Bold', fontSize: 16 }}>
            ${basePrice.toFixed(2)}
          </ThemedText>
          <View style={styles.arrowBadge}>
            <Feather name="arrow-right" size={14} color={COLORS.accent} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginBottom: 16,
  },
  imageContainer: {
    height: 160,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  freeBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: COLORS.gold,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
  },
  content: {
    padding: 14,
    gap: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  arrowBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
