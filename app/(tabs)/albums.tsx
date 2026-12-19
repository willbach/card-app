import React, { useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, Pressable, RefreshControl, TextInput, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useAlbums } from '../../src/hooks/useApi';
import { albumsApi } from '../../src/lib/api';
import { Album } from '../../src/types/card';
import { EmptyState } from '../../src/components/EmptyState';
import { PageContainer } from '../../src/components/PageContainer';
import { useToast } from '../../src/context/ToastContext';
import { colors, spacing, borderRadius, fonts } from '../../src/constants/theme';

export default function AlbumsScreen() {
  const router = useRouter();
  const toast = useToast();
  const { data: albums, isLoading, refetch } = useAlbums();
  const [showCreate, setShowCreate] = useState(false);
  const [newAlbumName, setNewAlbumName] = useState('');
  const [creating, setCreating] = useState(false);

  const handleCreateAlbum = async () => {
    if (!newAlbumName.trim()) return;
    setCreating(true);
    try {
      await albumsApi.create({ name: newAlbumName.trim() });
      toast.success('Album created');
      setNewAlbumName('');
      setShowCreate(false);
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to create album');
    } finally {
      setCreating(false);
    }
  };

  const renderAlbum = useCallback(({ item }: { item: Album }) => (
    <Pressable style={styles.albumCard} onPress={() => router.push(`/album/${item.id}`)}>
      <View style={styles.albumCover}>
        {item.coverImageUrl ? (
          <Image source={{ uri: item.coverImageUrl }} style={styles.coverImage} contentFit="cover" />
        ) : (
          <Ionicons name="folder-open-outline" size={32} color={colors.border} />
        )}
      </View>
      <View style={styles.albumInfo}>
        <Text style={styles.albumName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.albumCount}>{item.cardCount ?? 0} cards</Text>
      </View>
    </Pressable>
  ), [router]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <PageContainer>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Albums</Text>
          <Pressable style={styles.addButton} onPress={() => setShowCreate(true)}>
            <Ionicons name="add" size={24} color={colors.primary} />
          </Pressable>
        </View>

        <FlatList
          data={albums || []}
          renderItem={renderAlbum}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isLoading}
              onRefresh={refetch}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            !isLoading ? (
              <EmptyState
                icon="folder-outline"
                title="No albums yet"
                subtitle="Create an album to organize your cards into groups."
              />
            ) : null
          }
        />

        {/* Create Album Modal */}
        <Modal visible={showCreate} transparent animationType="fade" onRequestClose={() => setShowCreate(false)}>
          <Pressable style={styles.backdrop} onPress={() => setShowCreate(false)}>
            <View style={styles.modal}>
              <Text style={styles.modalTitle}>New Album</Text>
              <TextInput
                style={styles.input}
                value={newAlbumName}
                onChangeText={setNewAlbumName}
                placeholder="e.g. Birthday cards 2026"
                placeholderTextColor={colors.textSecondary}
                autoFocus
              />
              <View style={styles.modalButtons}>
                <Pressable style={styles.cancelButton} onPress={() => setShowCreate(false)}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.createButton, !newAlbumName.trim() && styles.createButtonDisabled]}
                  onPress={handleCreateAlbum}
                  disabled={!newAlbumName.trim() || creating}
                >
                  <Text style={styles.createText}>{creating ? 'Creating...' : 'Create'}</Text>
                </Pressable>
              </View>
            </View>
          </Pressable>
        </Modal>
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
    paddingVertical: spacing.md,
  },
  headerTitle: {
    fontSize: fonts.sizes.xl,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
  },
  albumCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  albumCover: {
    width: 80,
    height: 80,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  albumInfo: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.md,
  },
  albumName: {
    fontSize: fonts.sizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  albumCount: {
    fontSize: fonts.sizes.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  modal: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    width: '100%',
    maxWidth: 360,
  },
  modalTitle: {
    fontSize: fonts.sizes.lg,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    fontSize: fonts.sizes.md,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  cancelButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  cancelText: {
    fontSize: fonts.sizes.sm,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  createButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
  },
  createButtonDisabled: {
    opacity: 0.5,
  },
  createText: {
    fontSize: fonts.sizes.sm,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
