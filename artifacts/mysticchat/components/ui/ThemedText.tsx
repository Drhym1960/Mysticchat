import React from 'react';
import { Text, TextProps, StyleSheet } from 'react-native';
import { COLORS } from '@/constants/colors';

type Variant = 'h1' | 'h2' | 'h3' | 'body' | 'bodySmall' | 'caption' | 'label';

interface ThemedTextProps extends TextProps {
  variant?: Variant;
  color?: string;
  bold?: boolean;
}

const variantStyles: Record<Variant, object> = {
  h1: { fontSize: 28, fontFamily: 'Inter_700Bold', lineHeight: 36 },
  h2: { fontSize: 22, fontFamily: 'Inter_700Bold', lineHeight: 30 },
  h3: { fontSize: 18, fontFamily: 'Inter_600SemiBold', lineHeight: 26 },
  body: { fontSize: 15, fontFamily: 'Inter_400Regular', lineHeight: 22 },
  bodySmall: { fontSize: 13, fontFamily: 'Inter_400Regular', lineHeight: 20 },
  caption: { fontSize: 11, fontFamily: 'Inter_400Regular', lineHeight: 16 },
  label: { fontSize: 13, fontFamily: 'Inter_500Medium', lineHeight: 18 },
};

export default function ThemedText({ variant = 'body', color, bold, style, ...props }: ThemedTextProps) {
  return (
    <Text
      style={[
        { color: color ?? COLORS.text },
        variantStyles[variant],
        bold && { fontFamily: 'Inter_700Bold' },
        style,
      ]}
      {...props}
    />
  );
}
