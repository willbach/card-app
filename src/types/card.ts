export type CardImageType = 'front' | 'back' | 'inside_left' | 'inside_right';

export interface CardImage {
  id: string;
  cardId: string;
  imageUrl: string;
  imageType: CardImageType;
  sortOrder: number;
  createdAt: string;
}

export interface Tag {
  id: string;
  userId: string;
  name: string;
  color: string | null;
  createdAt: string;
}

export interface Card {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  occasion: string | null;
  senderName: string | null;
  receivedDate: string | null;
  isFavorite: boolean;
  isArchived: boolean;
  images: CardImage[];
  tags: Tag[];
  createdAt: string;
  updatedAt: string;
}

export interface Album {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  coverImageUrl: string | null;
  cardCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CardEvent {
  id: string;
  userId: string;
  name: string;
  date: string | null;
  description: string | null;
  cardCount?: number;
  createdAt: string;
  updatedAt: string;
}
