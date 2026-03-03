import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { colors, spacing, borderRadius, fonts } from '../constants/theme';

type SortOption = 'recent' | 'sender_asc';

interface SortSelectorProps {
  selected: SortOption;
  onSelect: (sort: SortOption) => void;
}

export function SortSelector({ selected, onSelect }: SortSelectorProps) {
  return (
    <View style={styles.container}>
      <Pressable
        style={[styles.option, selected === 'recent' && styles.optionActive]}
        onPress={() => onSelect('recent')}
      >
        <Text style={[styles.optionText, selected === 'recent' && styles.optionTextActive]}>
          Recent Date
        </Text>
      </Pressable>
      <Pressable
        style={[styles.option, selected === 'sender_asc' && styles.optionActive]}
        onPress={() => onSelect('sender_asc')}
      >
        <Text style={[styles.optionText, selected === 'sender_asc' && styles.optionTextActive]}>
          Sender A-Z
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  option: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  optionActive: {
    backgroundColor: colors.primary,
  },
  optionText: {
    fontSize: fonts.sizes.sm,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  optionTextActive: {
    color: '#FFFFFF',
  },
});
