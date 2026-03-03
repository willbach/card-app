export interface ApiResponse<T> {
  data: T;
}

export interface ApiListResponse<T> {
  data: T[];
  total?: number;
}

export interface ApiErrorResponse {
  error: string;
  detail?: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface CardFilters {
  occasion?: string;
  isFavorite?: boolean;
  isArchived?: boolean;
  tagId?: string;
  search?: string;
  sort?: 'recent' | 'sender_asc';
}
