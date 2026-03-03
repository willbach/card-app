import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tag } from '../types/card';
import { colors, spacing, borderRadius, fonts } from '../constants/theme';

interface TagChipProps {
  tag: Tag;
  onRemove?: () => void;
}

export function TagChip({ tag, onRemove }: TagChipProps) {
  const chipColor = tag.color || colors.primary;

  return (
    <View style={[styles.chip, { borderColor: chipColor }]}>
      <View style={[styles.dot, { backgroundColor: chipColor }]} />
      <Text style={styles.label}>{tag.name}</Text>
      {onRemove && (
        <Pressable onPress={onRemove} hitSlop={6}>
          <Ionicons name="close" size={14} color={colors.textSecondary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: borderRadius.full,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    gap: spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: fonts.sizes.xs,
    color: colors.textPrimary,
    fontWeight: '500',
  },
});
