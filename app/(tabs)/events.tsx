import React, { useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, Pressable, RefreshControl, TextInput, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useEvents } from '../../src/hooks/useApi';
import { eventsApi } from '../../src/lib/api';
import { CardEvent } from '../../src/types/card';
import { EmptyState } from '../../src/components/EmptyState';
import { PageContainer } from '../../src/components/PageContainer';
import { useToast } from '../../src/context/ToastContext';
import { colors, spacing, borderRadius, fonts } from '../../src/constants/theme';
import { format } from 'date-fns';

export default function EventsScreen() {
  const router = useRouter();
  const toast = useToast();
  const { data: events, isLoading, refetch } = useEvents();
  const [showCreate, setShowCreate] = useState(false);
  const [newEventName, setNewEventName] = useState('');
  const [creating, setCreating] = useState(false);

  const handleCreateEvent = async () => {
    if (!newEventName.trim()) return;
    setCreating(true);
    try {
      await eventsApi.create({ name: newEventName.trim() });
      toast.success('Event created');
      setNewEventName('');
      setShowCreate(false);
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to create event');
    } finally {
      setCreating(false);
    }
  };

  const renderEvent = useCallback(({ item }: { item: CardEvent }) => (
    <Pressable style={styles.eventCard} onPress={() => router.push(`/event/${item.id}`)}>
      <View style={styles.eventIcon}>
        <Ionicons name="calendar" size={24} color={colors.primary} />
      </View>
      <View style={styles.eventInfo}>
        <Text style={styles.eventName} numberOfLines={1}>{item.name}</Text>
        {item.date && (
          <Text style={styles.eventDate}>{format(new Date(item.date), 'MMMM d, yyyy')}</Text>
        )}
        <Text style={styles.eventCount}>{item.cardCount ?? 0} cards</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
    </Pressable>
  ), [router]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <PageContainer>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Events</Text>
          <Pressable style={styles.addButton} onPress={() => setShowCreate(true)}>
            <Ionicons name="add" size={24} color={colors.primary} />
          </Pressable>
        </View>

        <FlatList
          data={events || []}
          renderItem={renderEvent}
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
                icon="calendar-outline"
                title="No events yet"
                subtitle="Create an event to group cards by occasion, like a birthday party or holiday gathering."
              />
            ) : null
          }
        />

        {/* Create Event Modal */}
        <Modal visible={showCreate} transparent animationType="fade" onRequestClose={() => setShowCreate(false)}>
          <Pressable style={styles.backdrop} onPress={() => setShowCreate(false)}>
            <View style={styles.modal}>
              <Text style={styles.modalTitle}>New Event</Text>
              <TextInput
                style={styles.input}
                value={newEventName}
                onChangeText={setNewEventName}
                placeholder="Event name"
                placeholderTextColor={colors.textSecondary}
                autoFocus
              />
              <View style={styles.modalButtons}>
                <Pressable style={styles.cancelButton} onPress={() => setShowCreate(false)}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.createButton, !newEventName.trim() && styles.createButtonDisabled]}
                  onPress={handleCreateEvent}
                  disabled={!newEventName.trim() || creating}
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
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  eventIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  eventInfo: {
    flex: 1,
  },
  eventName: {
    fontSize: fonts.sizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  eventDate: {
    fontSize: fonts.sizes.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  eventCount: {
    fontSize: fonts.sizes.xs,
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
