import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { CardImageType } from '../types/card';
import { colors, spacing, borderRadius, fonts } from '../constants/theme';

const IMAGE_TYPE_LABELS: Record<CardImageType, string> = {
  front: 'Front',
  back: 'Back',
  inside_left: 'Inside L',
  inside_right: 'Inside R',
};

const IMAGE_TYPES: CardImageType[] = ['front', 'back', 'inside_left', 'inside_right'];

export interface CapturedImage {
  uri: string;
  type: CardImageType;
}

interface ImageCaptureProps {
  images: CapturedImage[];
  onPickFromGallery: () => void;
  onTakePhoto: () => void;
  onRemoveImage: (index: number) => void;
  onChangeType: (index: number, type: CardImageType) => void;
}

export function ImageCapture({
  images,
  onPickFromGallery,
  onTakePhoto,
  onRemoveImage,
  onChangeType,
}: ImageCaptureProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>Photos</Text>

      {/* Action buttons */}
      <View style={styles.buttonRow}>
        {Platform.OS !== 'web' && (
          <Pressable style={styles.actionButton} onPress={onTakePhoto}>
            <Ionicons name="camera" size={22} color={colors.primary} />
            <Text style={styles.actionText}>Camera</Text>
          </Pressable>
        )}
        <Pressable style={styles.actionButton} onPress={onPickFromGallery}>
          <Ionicons name="images" size={22} color={colors.primary} />
          <Text style={styles.actionText}>Gallery</Text>
        </Pressable>
      </View>

      {/* Image previews */}
      {images.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.previews}>
          {images.map((img, index) => (
            <View key={index} style={styles.previewCard}>
              <Image source={{ uri: img.uri }} style={styles.previewImage} contentFit="cover" />

              {/* Remove button */}
              <Pressable
                style={styles.removeButton}
                onPress={() => onRemoveImage(index)}
                hitSlop={4}
              >
                <Ionicons name="close-circle" size={22} color={colors.error} />
              </Pressable>

              {/* Type selector */}
              <View style={styles.typeSelector}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {IMAGE_TYPES.map((type) => (
                    <Pressable
                      key={type}
                      style={[
                        styles.typeChip,
                        img.type === type && styles.typeChipActive,
                      ]}
                      onPress={() => onChangeType(index, type)}
                    >
                      <Text
                        style={[
                          styles.typeChipText,
                          img.type === type && styles.typeChipTextActive,
                        ]}
                      >
                        {IMAGE_TYPE_LABELS[type]}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {images.length === 0 && (
        <View style={styles.emptyPreview}>
          <Ionicons name="image-outline" size={32} color={colors.border} />
          <Text style={styles.emptyText}>Add photos of your card</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: fonts.sizes.sm,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  actionText: {
    fontSize: fonts.sizes.sm,
    fontWeight: '500',
    color: colors.primary,
  },
  previews: {
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  previewCard: {
    width: 140,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  previewImage: {
    width: '100%',
    height: 160,
  },
  removeButton: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: borderRadius.full,
  },
  typeSelector: {
    padding: spacing.xs,
  },
  typeChip: {
    paddingVertical: 2,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background,
    marginRight: spacing.xs,
  },
  typeChipActive: {
    backgroundColor: colors.primary,
  },
  typeChipText: {
    fontSize: 10,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  typeChipTextActive: {
    color: '#FFFFFF',
  },
  emptyPreview: {
    height: 120,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  emptyText: {
    fontSize: fonts.sizes.sm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
});
