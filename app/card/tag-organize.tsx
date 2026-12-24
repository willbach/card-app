import {FormScrollView} from '../../src/components/KeyboardViewport';
import {userMessage} from '../../src/lib/userErrors';
import {LoadError,RetryMessage} from '../../src/components/LoadError';
import {useAndroidBack} from '../../src/fold/useAndroidBack';
import {confirmBack} from '../../src/fold/confirmBack';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PrivateImage } from '../../src/components/PrivateImage';
import { cardsApi, tagsApi } from '../../src/lib/api';
import { useCard, useTags } from '../../src/hooks/useApi';
import { useToast } from '../../src/context/ToastContext';
import { OccasionSelector } from '../../src/components/OccasionSelector';
import { SenderInput } from '../../src/components/SenderInput';
import { DatePicker } from '../../src/components/DatePicker';
import { TagInput } from '../../src/components/TagInput';
import { PageContainer } from '../../src/components/PageContainer';
import { Tag } from '../../src/types/card';
import { colors, spacing, borderRadius, fonts } from '../../src/constants/theme';

export default function TagOrganizeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data: card, isLoading: cardLoading, error, refetch } = useCard(id);
  const { data: allTags, error: tagError, refetch: refetchTags } = useTags();

  const [occasion, setOccasion] = useState<string | null>(null);
  const [senderName, setSenderName] = useState('');
  const [receivedDate, setReceivedDate] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<Tag[]>([]);
  const [saving, setSaving] = useState(false);
  const leave=()=>router.canGoBack()?router.back():router.replace('/collection');
  const interceptBack=()=>saving||confirmBack(!!card && (occasion!==card.occasion || senderName!==(card.senderName??'') ||
      receivedDate!==card.receivedDate || selectedTags.length!==card.tags.length ||
      selectedTags.some(tag=>!card.tags.some(original=>original.id===tag.id))),leave);
  useAndroidBack(interceptBack);

  // Populate form when card loads
  useEffect(() => {
    if (card) {
      setOccasion(card.occasion);
      setSenderName(card.senderName || '');
      setReceivedDate(card.receivedDate);
      setSelectedTags(card.tags);
    }
  }, [card]);

  const handleAddTag = (tag: Tag) => {
    setSelectedTags((prev) => [...prev, tag]);
  };

  const handleRemoveTag = (tagId: string) => {
    setSelectedTags((prev) => prev.filter((t) => t.id !== tagId));
  };

  const handleCreateTag = async (name: string) => {
    try {
      const newTag = await tagsApi.create({ name });
      setSelectedTags((prev) => [...prev, newTag]);
      refetchTags();
    } catch (err) {
      toast.error(userMessage(err,'We couldn’t create this tag. Please try again.'));
    }
  };

  const handleSave = async () => {
    if (!card) return;
    setSaving(true);
    try {
      // Update card fields
      await cardsApi.update(card.id, {
        occasion: occasion || undefined,
        senderName: senderName.trim() || undefined,
        receivedDate: receivedDate || undefined,
      });

      // Sync tags: remove old, add new
      const currentTagIds = new Set(card.tags.map((t) => t.id));
      const newTagIds = new Set(selectedTags.map((t) => t.id));

      for (const tagId of currentTagIds) {
        if (!newTagIds.has(tagId)) {
          await cardsApi.removeTag(card.id, tagId);
        }
      }
      for (const tagId of newTagIds) {
        if (!currentTagIds.has(tagId)) {
          await cardsApi.addTag(card.id, tagId);
        }
      }

      toast.success('Card updated');
      router.back();
    } catch (err) {
      toast.error(userMessage(err,'We couldn’t save your changes. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  if(error)return <LoadError message={error} retry={refetch}/>;
  if (cardLoading || !card) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const frontImage = card.images.find((img) => img.imageType === 'front');

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <PageContainer>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => {if(!interceptBack())leave();}} hitSlop={8}>
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>Tag & Organize</Text>
          <View style={{ width: 24 }} />
        </View>

        <FormScrollView
          style={styles.form}
          contentContainerStyle={styles.formContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Card thumbnail */}
          <View style={styles.thumbnailRow}>
            <View style={styles.thumbnail}>
              {frontImage ? (
                <PrivateImage path={frontImage.imageUrl} style={styles.thumbnailImage} contentFit="cover" />
              ) : (
                <Ionicons name="image-outline" size={24} color={colors.border} />
              )}
            </View>
            <Text style={styles.cardTitle} numberOfLines={2}>{card.title}</Text>
          </View>

          {/* Occasion */}
          <OccasionSelector value={occasion} onChange={setOccasion} />

          {/* Sender */}
          <SenderInput value={senderName} onChange={setSenderName} />

          {/* Date */}
          <DatePicker value={receivedDate} onChange={setReceivedDate} />

          {/* Tags */}
          {tagError&&<RetryMessage message="We couldn’t load your tags." retry={refetchTags}/>}
          <TagInput
            selectedTags={selectedTags}
            availableTags={allTags || []}
            onAddTag={handleAddTag}
            onRemoveTag={handleRemoveTag}
            onCreateTag={handleCreateTag}
          />

          {/* Save Button */}
          <Pressable
            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>Save Changes</Text>
            )}
          </Pressable>
        </FormScrollView>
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
  headerTitle: {
    fontSize: fonts.sizes.lg,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  form: {
    flex: 1,
  },
  formContent: {
    padding: spacing.md,
    paddingBottom: spacing.xl * 2,
  },
  thumbnailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  thumbnail: {
    width: 60,
    height: 80,
    borderRadius: borderRadius.md,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  cardTitle: {
    flex: 1,
    fontSize: fonts.sizes.lg,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  saveButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: fonts.sizes.md,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
