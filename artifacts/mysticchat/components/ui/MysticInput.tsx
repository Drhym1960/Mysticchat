import React, { forwardRef } from 'react';
import { TextInput, TextInputProps, View, StyleSheet } from 'react-native';
import ThemedText from './ThemedText';
import { COLORS } from '@/constants/colors';

interface MysticInputProps extends TextInputProps {
  label?: string;
  error?: string;
}

const MysticInput = forwardRef<TextInput, MysticInputProps>(
  ({ label, error, style, ...props }, ref) => {
    return (
      <View style={styles.container}>
        {label && (
          <ThemedText variant="label" color={COLORS.textSecondary} style={styles.label}>
            {label}
          </ThemedText>
        )}
        <TextInput
          ref={ref}
          style={[
            styles.input,
            error ? { borderColor: COLORS.error } : {},
            style,
          ]}
          placeholderTextColor={COLORS.textSecondary}
          {...props}
        />
        {error && (
          <ThemedText variant="caption" color={COLORS.error} style={styles.error}>
            {error}
          </ThemedText>
        )}
      </View>
    );
  }
);

MysticInput.displayName = 'MysticInput';

export default MysticInput;

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  label: {
    marginLeft: 2,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: COLORS.text,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
  error: {
    marginLeft: 2,
  },
});
