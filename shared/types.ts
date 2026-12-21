export type CategoryId =
  | 'all'
  | 'ai'
  | 'programming'
  | 'hardware'
  | 'cybersecurity'
  | 'cloud';

export interface Article {
  id: string;
  title: string;
  subtitle: string;
  summary: string;
  content: string[];
  keyTakeaways: string[];
  category: Exclude<CategoryId, 'all'>;
  categoryLabel: string;
  source: string;
  sourceId?: string;
  author: string;
  publishedAt: string;
  jalaliDate: string;
  readTimeMinutes: number;
  imageUrl?: string;
  imageCaption?: string;
  sourceUrl: string;
  tags: string[];
  featured?: boolean;
  isLive?: boolean;
  language?: 'fa';
}

export interface FeedSource {
  id: string;
  name: string;
  category: Exclude<CategoryId, 'all'>;
  url: string;
  website: string;
  description: string;
}

export interface NewsStats {
  totalAll: number;
  liveCount: number;
  sourcesOnline: number;
  byCategory: Record<Exclude<CategoryId, 'all'>, number>;
  bySource: Record<string, number>;
}

export interface NewsPageResponse {
  appName: string;
  appNameEn: string;
  version: string;
  updatedAt: string;
  updatedAtJalali: string;
  description: string;
  categories: Array<{ id: CategoryId; label: string }>;
  feedSources: FeedSource[];
  articles: Article[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  nextOffset: number | null;
  stats: NewsStats;
}

export interface RefreshResponse {
  addedCount: number;
  totalLiveCount: number;
  sourcesChecked: number;
  sourcesSucceeded: number;
  updatedAt: string;
}

export interface ArticleBlock {
  type: 'p' | 'h2' | 'h3' | 'blockquote';
  text: string;
}

export interface FullArticleResponse {
  url: string;
  fetchedFull: boolean;
  blocks: ArticleBlock[];
  leadImage?: string;
  wordCount: number;
  readTimeMinutes: number;
  note?: string;
}

