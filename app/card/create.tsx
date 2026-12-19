import {useAndroidBack} from '../../src/fold/useAndroidBack';
import {confirmBack} from '../../src/fold/confirmBack';
import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { cardsApi, cardImagesApi, tagsApi } from '../../src/lib/api';
import { useTags } from '../../src/hooks/useApi';
import { useImagePicker } from '../../src/hooks/useImagePicker';
import { useToast } from '../../src/context/ToastContext';
import { ImageCapture, CapturedImage } from '../../src/components/ImageCapture';
import { OccasionSelector } from '../../src/components/OccasionSelector';
import { SenderInput } from '../../src/components/SenderInput';
import { DatePicker } from '../../src/components/DatePicker';
import { TagInput } from '../../src/components/TagInput';
import { PageContainer } from '../../src/components/PageContainer';
import { Tag, CardImageType } from '../../src/types/card';
import { colors, spacing, borderRadius, fonts } from '../../src/constants/theme';

export default function CreateCardScreen() {
  const router = useRouter();
  const toast = useToast();
  const { pickFromGallery, takePhoto } = useImagePicker();
  const { data: allTags, refetch: refetchTags } = useTags();

  const [title, setTitle] = useState('');
  const [occasion, setOccasion] = useState<string | null>(null);
  const [senderName, setSenderName] = useState('');
  const [receivedDate, setReceivedDate] = useState<string | null>(null);
  const [images, setImages] = useState<CapturedImage[]>([]);
  const [selectedTags, setSelectedTags] = useState<Tag[]>([]);
  const [saving, setSaving] = useState(false);
  const leave=()=>router.canGoBack()?router.back():router.replace('/collection');
  const interceptBack=()=>saving||confirmBack(!!(title||occasion||senderName||receivedDate||images.length||selectedTags.length),leave);
  useAndroidBack(interceptBack);

  const handlePickFromGallery = async () => {
    try {
      const result = await pickFromGallery();
      if (result) {
        // Assign image type based on how many images we have
        const typeMap: CardImageType[] = ['front', 'back', 'inside_left', 'inside_right'];
        const nextType = typeMap[images.length] || 'front';
        setImages((prev) => [...prev, { uri: result.uri, type: nextType }]);
      }
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleTakePhoto = async () => {
    try {
      const result = await takePhoto();
      if (result) {
        const typeMap: CardImageType[] = ['front', 'back', 'inside_left', 'inside_right'];
        const nextType = typeMap[images.length] || 'front';
        setImages((prev) => [...prev, { uri: result.uri, type: nextType }]);
      }
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleRemoveImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleChangeImageType = (index: number, type: CardImageType) => {
    setImages((prev) => prev.map((img, i) => i === index ? { ...img, type } : img));
  };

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
    } catch (err: any) {
      toast.error(err.message || 'Failed to create tag');
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error('Please enter a card title');
      return;
    }

    setSaving(true);
    try {
      // 1. Create the card
      const card = await cardsApi.create({
        title: title.trim(),
        occasion: occasion || undefined,
        senderName: senderName.trim() || undefined,
        receivedDate: receivedDate || undefined,
      });

      // 2. Upload images
      for (const img of images) {
        try {
          await cardImagesApi.upload(card.id, img.uri, img.type);
        } catch (err) {
          console.error('Failed to upload image:', err);
        }
      }

      // 3. Add tags
      for (const tag of selectedTags) {
        try {
          await cardsApi.addTag(card.id, tag.id);
        } catch (err) {
          console.error('Failed to add tag:', err);
        }
      }

      toast.success('Card saved!');
      router.replace(`/card/${card.id}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save card');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <PageContainer>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => {if(!interceptBack())leave();}} hitSlop={8}>
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>New Card</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView
          style={styles.form}
          contentContainerStyle={styles.formContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Image Capture */}
          <ImageCapture
            images={images}
            onPickFromGallery={handlePickFromGallery}
            onTakePhoto={handleTakePhoto}
            onRemoveImage={handleRemoveImage}
            onChangeType={handleChangeImageType}
          />

          {/* Title */}
          <View style={styles.field}>
            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Name this card"
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          {/* Occasion */}
          <OccasionSelector value={occasion} onChange={setOccasion} />

          {/* Sender */}
          <SenderInput value={senderName} onChange={setSenderName} />

          {/* Date */}
          <DatePicker value={receivedDate} onChange={setReceivedDate} />

          {/* Tags */}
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
              <Text style={styles.saveButtonText}>Save Card</Text>
            )}
          </Pressable>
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
  field: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: fonts.sizes.sm,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    fontSize: fonts.sizes.md,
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
