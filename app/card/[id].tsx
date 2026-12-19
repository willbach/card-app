import {userMessage} from '../../src/lib/userErrors';
import {LoadError} from '../../src/components/LoadError';
import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useCard } from '../../src/hooks/useApi';
import { cardsApi } from '../../src/lib/api';
import { CardImageSwiper } from '../../src/components/CardImageSwiper';
import { TagChip } from '../../src/components/TagChip';
import { PageContainer } from '../../src/components/PageContainer';
import { useToast } from '../../src/context/ToastContext';
import { colors, spacing, borderRadius, fonts } from '../../src/constants/theme';
import { format } from 'date-fns';

export default function CardDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data: card, isLoading, error, refetch } = useCard(id);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  if(error)return <LoadError message={error} retry={refetch}/>;
  if (isLoading || !card) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const handleToggleFavorite = async () => {
    setActionLoading('favorite');
    try {
      await cardsApi.toggleFavorite(card.id);
      refetch();
    } catch (err) {
      toast.error(userMessage(err,'We couldn’t update your favorites. Please try again.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleArchive = async () => {
    setActionLoading('archive');
    try {
      await cardsApi.toggleArchive(card.id);
      toast.success(card.isArchived ? 'Card unarchived' : 'Card archived');
      refetch();
    } catch (err) {
      toast.error(userMessage(err,'We couldn’t update the archive. Please try again.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = () => {
    const doDelete = async () => {
      setActionLoading('delete');
      try {
        await cardsApi.delete(card.id);
        toast.success('Card deleted');
        router.back();
      } catch (err) {
        toast.error(userMessage(err,'We couldn’t delete this card. Please try again.'));
      } finally {
        setActionLoading(null);
      }
    };

    if (Platform.OS === 'web') {
      if (confirm('Are you sure you want to delete this card? This cannot be undone.')) {
        doDelete();
      }
    } else {
      Alert.alert(
        'Delete Card',
        'Are you sure you want to delete this card? This cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: doDelete },
        ]
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <PageContainer>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </Pressable>
          <Pressable onPress={() => router.push(`/card/tag-organize?id=${card.id}`)} hitSlop={8}>
            <Ionicons name="create-outline" size={24} color={colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Image Swiper */}
          <CardImageSwiper images={card.images} />

          {/* Card Info */}
          <View style={styles.info}>
            <Text style={styles.title}>{card.title}</Text>

            {card.senderName && (
              <View style={styles.row}>
                <Ionicons name="person-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.detail}>From {card.senderName}</Text>
              </View>
            )}

            {card.receivedDate && (
              <View style={styles.row}>
                <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.detail}>
                  {format(new Date(card.receivedDate), 'MMMM d, yyyy')}
                </Text>
              </View>
            )}

            {card.occasion && (
              <View style={styles.row}>
                <Ionicons name="gift-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.detail}>{card.occasion}</Text>
              </View>
            )}

            {card.description && (
              <Text style={styles.description}>{card.description}</Text>
            )}

            {/* Tags */}
            {card.tags.length > 0 && (
              <View style={styles.tags}>
                {card.tags.map((tag) => (
                  <TagChip key={tag.id} tag={tag} />
                ))}
              </View>
            )}
          </View>

          {/* Action Bar */}
          <View style={styles.actions}>
            <Pressable
              style={styles.actionButton}
              onPress={handleToggleFavorite}
              disabled={actionLoading === 'favorite'}
            >
              <Ionicons
                name={card.isFavorite ? 'heart' : 'heart-outline'}
                size={22}
                color={card.isFavorite ? colors.favorite : colors.textSecondary}
              />
              <Text style={styles.actionText}>
                {card.isFavorite ? 'Favorited' : 'Favorite'}
              </Text>
            </Pressable>

            <Pressable
              style={styles.actionButton}
              onPress={handleToggleArchive}
              disabled={actionLoading === 'archive'}
            >
              <Ionicons
                name={card.isArchived ? 'archive' : 'archive-outline'}
                size={22}
                color={card.isArchived ? colors.archived : colors.textSecondary}
              />
              <Text style={styles.actionText}>
                {card.isArchived ? 'Archived' : 'Archive'}
              </Text>
            </Pressable>

            <Pressable
              style={styles.actionButton}
              onPress={() => router.push(`/card/tag-organize?id=${card.id}`)}
            >
              <Ionicons name="pricetag-outline" size={22} color={colors.textSecondary} />
              <Text style={styles.actionText}>Edit</Text>
            </Pressable>

            <Pressable
              style={styles.actionButton}
              onPress={handleDelete}
              disabled={actionLoading === 'delete'}
            >
              <Ionicons name="trash-outline" size={22} color={colors.error} />
              <Text style={[styles.actionText, { color: colors.error }]}>Delete</Text>
            </Pressable>
          </View>
        </ScrollView>
      </PageContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  info: {
    padding: spacing.md,
  },
  title: {
    fontSize: fonts.sizes.xl,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  detail: {
    fontSize: fonts.sizes.sm,
    color: colors.textSecondary,
  },
  description: {
    fontSize: fonts.sizes.md,
    color: colors.textPrimary,
    lineHeight: 22,
    marginTop: spacing.sm,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: spacing.md,
    marginHorizontal: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  actionButton: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  actionText: {
    fontSize: fonts.sizes.xs,
    color: colors.textSecondary,
    fontWeight: '500',
  },
});
