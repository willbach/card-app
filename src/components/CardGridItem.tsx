import React from 'react';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import { PrivateImage } from './PrivateImage';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Card } from '../types/card';
import { colors, spacing, borderRadius, fonts } from '../constants/theme';
import { format } from 'date-fns';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CARD_GAP = spacing.sm;
const CARD_WIDTH = (SCREEN_WIDTH - spacing.md * 2 - CARD_GAP) / 2;

interface CardGridItemProps {
  card: Card;
  onPress?: () => void;
}

export function CardGridItem({ card, onPress }: CardGridItemProps) {
  const router = useRouter();
  const frontImage = card.images.find((img) => img.imageType === 'front');

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      router.push(`/card/${card.id}`);
    }
  };

  const formattedDate = card.receivedDate
    ? format(new Date(card.receivedDate), 'MMM yyyy')
    : null;

  return (
    <Pressable style={styles.container} onPress={handlePress}>
      <View style={styles.imageContainer}>
        {frontImage ? (
          <PrivateImage
            path={frontImage.imageUrl}
            style={styles.image}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons name="image-outline" size={40} color={colors.border} />
          </View>
        )}
        {card.isFavorite && (
          <View style={styles.favoriteIcon}>
            <Ionicons name="heart" size={18} color={colors.favorite} />
          </View>
        )}
      </View>
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={1}>{card.title}</Text>
        {card.senderName && (
          <Text style={styles.sender} numberOfLines={1}>From {card.senderName}</Text>
        )}
        {formattedDate && (
          <Text style={styles.date}>{formattedDate}</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    width: CARD_WIDTH,
    marginBottom: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  imageContainer: {
    width: '100%',
    aspectRatio: 3 / 4,
    backgroundColor: colors.background,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  favoriteIcon: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: borderRadius.full,
    width: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  info: {
    padding: spacing.sm,
  },
  title: {
    fontSize: fonts.sizes.sm,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  sender: {
    fontSize: fonts.sizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  date: {
    fontSize: fonts.sizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
