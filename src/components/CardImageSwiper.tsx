import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Dimensions, Platform } from 'react-native';
import { PrivateImage } from './PrivateImage';
import { Ionicons } from '@expo/vector-icons';
import { CardImage, CardImageType } from '../types/card';
import { colors, spacing, borderRadius, fonts } from '../constants/theme';

const SCREEN_WIDTH = Dimensions.get('window').width;
const IMAGE_HEIGHT = SCREEN_WIDTH * 1.2;

const IMAGE_TYPE_LABELS: Record<CardImageType, string> = {
  front: 'Front',
  back: 'Back',
  inside_left: 'Inside L',
  inside_right: 'Inside R',
};

interface CardImageSwiperProps {
  images: CardImage[];
}

export function CardImageSwiper({ images }: CardImageSwiperProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  // Sort images by sortOrder
  const sortedImages = [...images].sort((a, b) => a.sortOrder - b.sortOrder);

  const scrollToIndex = (index: number) => {
    setActiveIndex(index);
    scrollRef.current?.scrollTo({ x: index * SCREEN_WIDTH, animated: true });
  };

  const handleScroll = (event: any) => {
    const contentOffset = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffset / SCREEN_WIDTH);
    if (index !== activeIndex && index >= 0 && index < sortedImages.length) {
      setActiveIndex(index);
    }
  };

  if (sortedImages.length === 0) {
    return (
      <View style={[styles.container, styles.placeholder]}>
        <Ionicons name="image-outline" size={60} color={colors.border} />
        <Text style={styles.placeholderText}>No images yet</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {sortedImages.map((image) => (
          <PrivateImage
            key={image.id}
            path={image.imageUrl}
            style={styles.image}
            contentFit="contain"
            transition={200}
          />
        ))}
      </ScrollView>

      {/* Dot indicators */}
      {sortedImages.length > 1 && (
        <View style={styles.dots}>
          {sortedImages.map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                index === activeIndex && styles.dotActive,
              ]}
            />
          ))}
        </View>
      )}

      {/* Image type tabs */}
      {sortedImages.length > 1 && (
        <View style={styles.tabs}>
          {sortedImages.map((image, index) => (
            <Pressable
              key={image.id}
              style={[
                styles.tab,
                index === activeIndex && styles.tabActive,
              ]}
              onPress={() => scrollToIndex(index)}
            >
              <Text
                style={[
                  styles.tabText,
                  index === activeIndex && styles.tabTextActive,
                ]}
              >
                {IMAGE_TYPE_LABELS[image.imageType] || image.imageType}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: SCREEN_WIDTH,
    height: IMAGE_HEIGHT,
    backgroundColor: colors.background,
  },
  placeholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: fonts.sizes.md,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  image: {
    width: SCREEN_WIDTH,
    height: IMAGE_HEIGHT - 80,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.xs + 2,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  dotActive: {
    backgroundColor: colors.primary,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  tabs: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  tab: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tabText: {
    fontSize: fonts.sizes.xs,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
});
