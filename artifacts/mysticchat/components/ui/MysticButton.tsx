import React from 'react';
import { Pressable, ActivityIndicator, StyleSheet, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import ThemedText from './ThemedText';
import { COLORS } from '@/constants/colors';

type Variant = 'primary' | 'secondary' | 'ghost' | 'gold' | 'danger';

interface MysticButtonProps {
  onPress: () => void;
  label: string;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  small?: boolean;
}

export default function MysticButton({
  onPress,
  label,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
  small = false,
}: MysticButtonProps) {
  const handlePress = () => {
    if (disabled || loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  const height = small ? 40 : 52;
  const fontSize = small ? 14 : 16;

  if (variant === 'primary') {
    return (
      <Pressable
        onPress={handlePress}
        disabled={disabled || loading}
        style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }, style]}
      >
        <LinearGradient
          colors={[COLORS.primary, '#4C1D95']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.base, { height, opacity: disabled ? 0.5 : 1 }]}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <ThemedText style={{ fontSize, fontFamily: 'Inter_600SemiBold', color: COLORS.white }}>
              {label}
            </ThemedText>
          )}
        </LinearGradient>
      </Pressable>
    );
  }

  if (variant === 'gold') {
    return (
      <Pressable
        onPress={handlePress}
        disabled={disabled || loading}
        style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }, style]}
      >
        <LinearGradient
          colors={[COLORS.gold, '#D97706']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.base, { height, opacity: disabled ? 0.5 : 1 }]}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <ThemedText style={{ fontSize, fontFamily: 'Inter_600SemiBold', color: COLORS.black }}>
              {label}
            </ThemedText>
          )}
        </LinearGradient>
      </Pressable>
    );
  }

  const bgColors: Record<string, string> = {
    secondary: COLORS.surface2,
    ghost: 'transparent',
    danger: COLORS.error,
  };

  const textColors: Record<string, string> = {
    secondary: COLORS.text,
    ghost: COLORS.accent,
    danger: COLORS.white,
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        {
          height,
          backgroundColor: bgColors[variant],
          borderWidth: variant === 'ghost' ? 1 : 0,
          borderColor: COLORS.accent,
          opacity: pressed ? 0.8 : disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={COLORS.accent} />
      ) : (
        <ThemedText style={{ fontSize, fontFamily: 'Inter_600SemiBold', color: textColors[variant] }}>
          {label}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
});
