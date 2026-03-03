import React from 'react';
import { StyleSheet, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius, fonts } from '../constants/theme';

interface FABProps {
  onPress: () => void;
  label?: string;
}

export function FAB({ onPress, label = 'Add New Card' }: FABProps) {
  return (
    <Pressable style={styles.fab} onPress={onPress}>
      <Ionicons name="add" size={24} color="#FFFFFF" />
      {label && <Text style={styles.label}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: spacing.lg,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: borderRadius.full,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  label: {
    fontSize: fonts.sizes.sm,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
