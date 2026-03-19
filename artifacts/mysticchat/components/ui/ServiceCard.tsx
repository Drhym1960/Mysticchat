import React from 'react';
import { Pressable, Image, StyleSheet, View, ImageSourcePropType } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import ThemedText from './ThemedText';
import { COLORS } from '@/constants/colors';
import { Feather } from '@expo/vector-icons';

interface ServiceCardProps {
  title: string;
  shortPreview: string;
  basePrice: number;
  priceLabel?: string;
  type: 'order' | 'live' | 'video';
  thumbnail?: ImageSourcePropType;
  cardGradient?: [string, string];
  onPress: () => void;
  freeAvailable?: boolean;
}

export default function ServiceCard({
  title,
  shortPreview,
  basePrice,
  priceLabel,
  type,
  thumbnail,
  cardGradient = ['#1A0A3A', '#2D1260'],
  onPress,
  freeAvailable,
}: ServiceCardProps) {
  const displayPrice = freeAvailable && type === 'order'
    ? 'FREE'
    : priceLabel ?? `From $${basePrice.toFixed(2)}${type === 'live' ? '/5min' : ''}`;

  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.88 : 1 }]}
    >
      <LinearGradient colors={cardGradient} style={styles.gradient}>
        {/* Left thumbnail */}
        <View style={styles.thumbnailContainer}>
          {thumbnail ? (
            <Image source={thumbnail} style={styles.thumbnail} resizeMode="cover" />
          ) : (
            <View style={styles.thumbnailPlaceholder}>
              <Feather
                name={type === 'live' ? 'message-circle' : type === 'video' ? 'video' : 'star'}
                size={28}
                color={COLORS.accent}
              />
            </View>
          )}
        </View>

        {/* Middle: title + preview + price */}
        <View style={styles.textBlock}>
          <View style={styles.titleRow}>
            <ThemedText style={styles.title} numberOfLines={1}>{title}</ThemedText>
            {freeAvailable && type === 'order' && (
              <View style={styles.freeBadge}>
                <ThemedText style={styles.freeBadgeText}>FREE</ThemedText>
              </View>
            )}
          </View>
          <ThemedText style={styles.preview} numberOfLines={2}>{shortPreview}</ThemedText>
          <ThemedText style={styles.price}>{displayPrice}</ThemedText>
        </View>

        {/* Right arrow */}
        <View style={styles.arrowButton}>
          <Feather name="arrow-right" size={16} color={COLORS.text} />
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  gradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 14,
  },
  thumbnailContainer: {
    width: 64,
    height: 64,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.1)',
    flexShrink: 0,
  },
  thumbnail: {
    width: 64,
    height: 64,
  },
  thumbnailPlaceholder: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  textBlock: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
    color: '#FFFFFF',
    flex: 1,
  },
  freeBadge: {
    backgroundColor: COLORS.gold,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  freeBadgeText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
    color: '#000',
  },
  preview: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: 'rgba(255,255,255,0.65)',
    lineHeight: 17,
  },
  price: {
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    color: COLORS.gold,
    marginTop: 2,
  },
  arrowButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
