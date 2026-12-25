export type FilterMode = 'strict' | 'standard' | 'medium' | 'long';

export type NavSection = 'home' | 'search' | 'subscriptions' | 'history';

export type SearchOrder = 'relevance' | 'date' | 'viewCount';

export type SearchDurationParam = 'any' | 'medium' | 'long';

export interface YouTubeVideo {
  id: string;
  title: string;
  description: string;
  channelId: string;
  channelTitle: string;
  channelAvatar?: string;
  publishedAt: string;
  thumbnail: string;
  durationSeconds: number;
  durationFormatted: string;
  viewCount: number;
  likeCount?: number;
  commentCount?: number;
  isLive: boolean;
  tags: string[];
}

export interface YouTubeChannel {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  subscriberCount?: number;
  videoCount?: number;
  customUrl?: string;
  publishedAt?: string;
  uploadsPlaylistId?: string;
}

export interface VideosResponse {
  items: YouTubeVideo[];
  excludedCount: number;
  nextPageToken?: string;
  source?: string;
  filterMode: FilterMode;
  minDurationSeconds: number;
}

export interface SubscriptionsResponse {
  items: YouTubeChannel[];
  nextPageToken?: string;
  totalResults?: number;
}

export interface ChannelVideosResponse extends VideosResponse {
  channel: YouTubeChannel | null;
}

export interface VideoDetailResponse {
  video: YouTubeVideo;
  channel: YouTubeChannel | null;
}

export interface WatchHistoryEntry {
  video: YouTubeVideo;
  watchedAt: string;
}

export const FILTER_MODE_META: Record<
  FilterMode,
  { label: string; shortLabel: string; minSeconds: number; description: string }
> = {
  strict: {
    label: 'Strict (3m+)',
    shortLabel: '3m+',
    minSeconds: 181,
    description: 'Excludes all videos 3 minutes or shorter and any video tagged #shorts.',
  },
  standard: {
    label: 'Standard (61s+)',
    shortLabel: '61s+',
    minSeconds: 61,
    description: 'Excludes videos 60 seconds or shorter and any video tagged #shorts.',
  },
  medium: {
    label: 'Medium (4m+)',
    shortLabel: '4m+',
    minSeconds: 240,
    description: 'Shows videos 4 minutes or longer with zero Shorts.',
  },
  long: {
    label: 'Deep Dives (15m+)',
    shortLabel: '15m+',
    minSeconds: 900,
    description: 'Shows long-form videos 15 minutes or longer.',
  },
};

export interface HomeCategory {
  id: string;
  label: string;
}

export const HOME_CATEGORIES: HomeCategory[] = [
  { id: 'all', label: 'For You' },
  { id: 'subscriptions', label: 'Subscriptions' },
  { id: 'tech', label: 'Science & Tech' },
  { id: 'education', label: 'Education' },
  { id: 'music', label: 'Music' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'film', label: 'Film & Animation' },
  { id: 'news', label: 'News' },
  { id: 'entertainment', label: 'Entertainment' },
  { id: 'sports', label: 'Sports' },
];
