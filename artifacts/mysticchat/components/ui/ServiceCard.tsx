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
          /*
           * Anchor image to top so faces/subjects are always visible.
           * The image extends beyond the container height and is clipped
           * by the card's overflow:hidden. This prevents the default
           * center-crop that cuts off faces in portrait photos.
           */
          <Image
            source={image}
            style={styles.image}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.imagePlaceholder, { backgroundColor: COLORS.surface2 }]}>
            <Feather name={config.icon} size={32} color={COLORS.accent} />
          </View>
        )}

        {/* Gradient fades from transparent at top to dark at bottom */}
        <LinearGradient
          colors={['rgba(15,10,30,0.1)', 'rgba(15,10,30,0.75)']}
          locations={[0.4, 1]}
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

        {/* Title overlay at bottom of image */}
        <View style={styles.imageFooter}>
          <ThemedText variant="h3" numberOfLines={1} style={styles.imageTitle}>{title}</ThemedText>
          <ThemedText style={styles.imagePrice}>${basePrice.toFixed(2)}</ThemedText>
        </View>
      </View>

      {description && (
        <View style={styles.content}>
          <ThemedText variant="bodySmall" color={COLORS.textSecondary} numberOfLines={2}>
            {description}
          </ThemedText>
          <View style={styles.footer}>
            <View style={styles.arrowBadge}>
              <Feather name="arrow-right" size={14} color={COLORS.accent} />
            </View>
          </View>
        </View>
      )}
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
    height: 220,
    position: 'relative',
    overflow: 'hidden',
  },
  image: {
    /*
     * Position from top: 0 so the subject's face/head is always shown.
     * Width fills the card; height is large enough that the image fills
     * the container from the top down without centering.
     */
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 400,
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  freeBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: COLORS.gold,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
  },
  imageFooter: {
    position: 'absolute',
    bottom: 12,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  imageTitle: {
    flex: 1,
    fontFamily: 'Inter_700Bold',
    fontSize: 17,
    color: '#FFFFFF',
  },
  imagePrice: {
    color: COLORS.gold,
    fontFamily: 'Inter_700Bold',
    fontSize: 17,
    marginLeft: 8,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 6,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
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
