import React, { useState, useCallback } from 'react';
import { View, Pressable, Text, FlatList, StyleSheet, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useCards } from '../../src/hooks/useApi';
import { CardGridItem } from '../../src/components/CardGridItem';
import { FilterChips } from '../../src/components/FilterChips';
import { SortSelector } from '../../src/components/SortSelector';
import { FAB } from '../../src/components/FAB';
import { EmptyState } from '../../src/components/EmptyState';
import { PageContainer } from '../../src/components/PageContainer';
import { colors, spacing } from '../../src/constants/theme';
import { CardFilters } from '../../src/types/api';

export default function LibraryScreen() {
  const router = useRouter();
  const [occasionFilter, setOccasionFilter] = useState<string | null>(null);
  const [sort, setSort] = useState<'recent' | 'sender_asc'>('recent');

  const filters: CardFilters = {
    occasion: occasionFilter || undefined,
    sort,
    isArchived: false,
  };

  const { data: cards, isLoading, refetch } = useCards(filters);

  const handleRefresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const renderCard = useCallback(({ item }: { item: any }) => (
    <CardGridItem card={item} />
  ), []);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <PageContainer>
        <Pressable accessibilityRole="button" onPress={()=>router.push('/preview')}
          style={{padding:14,backgroundColor:'#F7EAE1',borderRadius:16,margin:10}}>
          <Text style={{color:'#71353A',fontSize:16,fontWeight:'600'}}>Fold &amp; Keep · Scan cards and resume drafts</Text>
        </Pressable>
        <FilterChips selected={occasionFilter} onSelect={setOccasionFilter} />
        <SortSelector selected={sort} onSelect={setSort} />

        <FlatList
          data={cards || []}
          renderItem={renderCard}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isLoading}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            !isLoading ? (
              <EmptyState
                icon="images-outline"
                title="No cards yet"
                subtitle="Tap the button below to photograph and save your first greeting card."
              />
            ) : null
          }
        />

        <FAB onPress={() => router.push('/card/create')} />
      </PageContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  row: {
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
  },
  listContent: {
    paddingBottom: 100,
  },
});
