import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tag } from '../types/card';
import { TagChip } from './TagChip';
import { colors, spacing, borderRadius, fonts } from '../constants/theme';

interface TagInputProps {
  selectedTags: Tag[];
  availableTags: Tag[];
  onAddTag: (tag: Tag) => void;
  onRemoveTag: (tagId: string) => void;
  onCreateTag: (name: string) => void;
}

export function TagInput({
  selectedTags,
  availableTags,
  onAddTag,
  onRemoveTag,
  onCreateTag,
}: TagInputProps) {
  const [query, setQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const filteredTags = availableTags.filter(
    (tag) =>
      tag.name.toLowerCase().includes(query.toLowerCase()) &&
      !selectedTags.some((st) => st.id === tag.id)
  );

  const handleSubmit = () => {
    if (!query.trim()) return;

    const existingTag = availableTags.find(
      (t) => t.name.toLowerCase() === query.trim().toLowerCase()
    );
    if (existingTag && !selectedTags.some((st) => st.id === existingTag.id)) {
      onAddTag(existingTag);
    } else if (!existingTag) {
      onCreateTag(query.trim());
    }
    setQuery('');
    setShowSuggestions(false);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Tags</Text>

      {/* Selected tags */}
      {selectedTags.length > 0 && (
        <View style={styles.selectedTags}>
          {selectedTags.map((tag) => (
            <TagChip key={tag.id} tag={tag} onRemove={() => onRemoveTag(tag.id)} />
          ))}
        </View>
      )}

      {/* Input */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            setShowSuggestions(text.length > 0);
          }}
          onFocus={() => setShowSuggestions(query.length > 0)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
          placeholder="Add a tag..."
          placeholderTextColor={colors.textSecondary}
          onSubmitEditing={handleSubmit}
          returnKeyType="done"
        />
        {query.length > 0 && (
          <Pressable style={styles.addButton} onPress={handleSubmit}>
            <Ionicons name="add" size={20} color="#FFFFFF" />
          </Pressable>
        )}
      </View>

      {/* Suggestions */}
      {showSuggestions && filteredTags.length > 0 && (
        <View style={styles.suggestions}>
          {filteredTags.slice(0, 5).map((tag) => (
            <Pressable
              key={tag.id}
              style={styles.suggestion}
              onPress={() => {
                onAddTag(tag);
                setQuery('');
                setShowSuggestions(false);
              }}
            >
              <View style={[styles.tagDot, { backgroundColor: tag.color || colors.primary }]} />
              <Text style={styles.suggestionText}>{tag.name}</Text>
            </Pressable>
          ))}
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
  selectedTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    fontSize: fonts.sizes.md,
    color: colors.textPrimary,
  },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  suggestions: {
    marginTop: spacing.xs,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  tagDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  suggestionText: {
    fontSize: fonts.sizes.sm,
    color: colors.textPrimary,
  },
});
