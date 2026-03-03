import { sqliteTable, text, integer, primaryKey, uniqueIndex, index } from 'drizzle-orm/sqlite-core';
import { relations, sql } from 'drizzle-orm';

// ============================================
// CARDS
// ============================================

export const cards = sqliteTable('cards', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  title: text('title').notNull(),
  description: text('description'),
  occasion: text('occasion'),
  senderName: text('sender_name'),
  receivedDate: text('received_date'),
  isFavorite: integer('is_favorite', { mode: 'boolean' }).default(false).notNull(),
  isArchived: integer('is_archived', { mode: 'boolean' }).default(false).notNull(),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: text('updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  userIdIdx: index('cards_user_id_idx').on(table.userId),
  userOccasionIdx: index('cards_user_occasion_idx').on(table.userId, table.occasion),
  receivedDateIdx: index('cards_received_date_idx').on(table.userId, table.receivedDate),
}));

// ============================================
// CARD IMAGES
// ============================================

export const cardImages = sqliteTable('card_images', {
  id: text('id').primaryKey(),
  cardId: text('card_id').notNull().references(() => cards.id, { onDelete: 'cascade' }),
  imageUrl: text('image_url').notNull(),
  imageType: text('image_type').notNull().default('front'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  cardIdIdx: index('card_images_card_id_idx').on(table.cardId),
}));

// ============================================
// TAGS
// ============================================

export const tags = sqliteTable('tags', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  name: text('name').notNull(),
  color: text('color'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  userIdIdx: index('tags_user_id_idx').on(table.userId),
  userNameIdx: uniqueIndex('tags_user_name_idx').on(table.userId, table.name),
}));

// ============================================
// CARD TAGS (junction)
// ============================================

export const cardTags = sqliteTable('card_tags', {
  cardId: text('card_id').notNull().references(() => cards.id, { onDelete: 'cascade' }),
  tagId: text('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
}, (table) => ({
  pk: primaryKey({ columns: [table.cardId, table.tagId] }),
}));

// ============================================
// ALBUMS
// ============================================

export const albums = sqliteTable('albums', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  coverImageUrl: text('cover_image_url'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: text('updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  userIdIdx: index('albums_user_id_idx').on(table.userId),
}));

// ============================================
// ALBUM CARDS (junction)
// ============================================

export const albumCards = sqliteTable('album_cards', {
  albumId: text('album_id').notNull().references(() => albums.id, { onDelete: 'cascade' }),
  cardId: text('card_id').notNull().references(() => cards.id, { onDelete: 'cascade' }),
  addedAt: text('added_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.albumId, table.cardId] }),
}));

// ============================================
// EVENTS
// ============================================

export const events = sqliteTable('events', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  name: text('name').notNull(),
  date: text('date'),
  description: text('description'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: text('updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  userIdIdx: index('events_user_id_idx').on(table.userId),
}));

// ============================================
// EVENT CARDS (junction)
// ============================================

export const eventCards = sqliteTable('event_cards', {
  eventId: text('event_id').notNull().references(() => events.id, { onDelete: 'cascade' }),
  cardId: text('card_id').notNull().references(() => cards.id, { onDelete: 'cascade' }),
}, (table) => ({
  pk: primaryKey({ columns: [table.eventId, table.cardId] }),
}));

// ============================================
// RELATIONS
// ============================================

export const cardsRelations = relations(cards, ({ many }) => ({
  images: many(cardImages),
  cardTags: many(cardTags),
  albumCards: many(albumCards),
  eventCards: many(eventCards),
}));

export const cardImagesRelations = relations(cardImages, ({ one }) => ({
  card: one(cards, {
    fields: [cardImages.cardId],
    references: [cards.id],
  }),
}));

export const tagsRelations = relations(tags, ({ many }) => ({
  cardTags: many(cardTags),
}));

export const cardTagsRelations = relations(cardTags, ({ one }) => ({
  card: one(cards, {
    fields: [cardTags.cardId],
    references: [cards.id],
  }),
  tag: one(tags, {
    fields: [cardTags.tagId],
    references: [tags.id],
  }),
}));

export const albumsRelations = relations(albums, ({ many }) => ({
  albumCards: many(albumCards),
}));

export const albumCardsRelations = relations(albumCards, ({ one }) => ({
  album: one(albums, {
    fields: [albumCards.albumId],
    references: [albums.id],
  }),
  card: one(cards, {
    fields: [albumCards.cardId],
    references: [cards.id],
  }),
}));

export const eventsRelations = relations(events, ({ many }) => ({
  eventCards: many(eventCards),
}));

export const eventCardsRelations = relations(eventCards, ({ one }) => ({
  event: one(events, {
    fields: [eventCards.eventId],
    references: [events.id],
  }),
  card: one(cards, {
    fields: [eventCards.cardId],
    references: [cards.id],
  }),
}));
