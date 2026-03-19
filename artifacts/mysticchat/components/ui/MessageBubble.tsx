import React from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import ThemedText from './ThemedText';
import { COLORS } from '@/constants/colors';

interface MessageBubbleProps {
  text: string;
  senderRole: 'client' | 'legacy';
  createdAt: string;
  isOwn: boolean;
}

export default function MessageBubble({ text, senderRole, createdAt, isOwn }: MessageBubbleProps) {
  const time = new Date(createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  return (
    <View style={[styles.container, isOwn ? styles.ownContainer : styles.otherContainer]}>
      {isOwn ? (
        <LinearGradient
          colors={[COLORS.primary, '#4C1D95']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.bubble, styles.ownBubble]}
        >
          <ThemedText style={styles.text}>{text}</ThemedText>
          <ThemedText style={styles.time}>{time}</ThemedText>
        </LinearGradient>
      ) : (
        <View style={[styles.bubble, styles.otherBubble]}>
          <View style={styles.advisorLabel}>
            <View style={styles.advisorDot} />
            <ThemedText variant="caption" color={COLORS.gold} style={{ fontFamily: 'Inter_600SemiBold' }}>
              Advisor
            </ThemedText>
          </View>
          <ThemedText style={styles.text}>{text}</ThemedText>
          <ThemedText style={styles.time}>{time}</ThemedText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
    paddingHorizontal: 16,
  },
  ownContainer: {
    alignItems: 'flex-end',
  },
  otherContainer: {
    alignItems: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    borderRadius: 18,
    padding: 12,
    paddingHorizontal: 14,
  },
  ownBubble: {
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    backgroundColor: COLORS.surface2,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  advisorLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  advisorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.gold,
  },
  text: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    color: COLORS.text,
    lineHeight: 22,
  },
  time: {
    fontSize: 10,
    fontFamily: 'Inter_400Regular',
    color: COLORS.textSecondary,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
});
