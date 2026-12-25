import type {
  ChannelVideosResponse,
  FilterMode,
  SearchDurationParam,
  SearchOrder,
  SubscriptionsResponse,
  VideoDetailResponse,
  VideosResponse,
} from '../types/youtube.ts';

export class ApiError extends Error {
  status: number;
  reason: string;

  constructor(message: string, status: number, reason = 'api_error') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.reason = reason;
  }
}

async function apiGet<T>(
  path: string,
  accessToken: string,
  params?: Record<string, string | undefined>,
  signal?: AbortSignal
): Promise<T> {
  const url = new URL(path, window.location.origin);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') {
        url.searchParams.set(k, v);
      }
    }
  }

  const res = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
    signal,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let reason = 'api_error';
    try {
      const data = (await res.json()) as { error?: string; reason?: string };
      if (data?.error) message = data.error;
      if (data?.reason) reason = data.reason;
    } catch {
      // Ignore parse error
    }
    throw new ApiError(message, res.status, reason);
  }

  return (await res.json()) as T;
}

export function fetchHomeFeed(
  token: string,
  options: { category: string; filterMode: FilterMode; pageToken?: string },
  signal?: AbortSignal
): Promise<VideosResponse> {
  return apiGet<VideosResponse>(
    '/api/youtube/home',
    token,
    {
      category: options.category,
      filterMode: options.filterMode,
      pageToken: options.pageToken,
    },
    signal
  );
}

export function fetchSubscriptions(
  token: string,
  pageToken?: string,
  signal?: AbortSignal
): Promise<SubscriptionsResponse> {
  return apiGet<SubscriptionsResponse>(
    '/api/youtube/subscriptions',
    token,
    { pageToken },
    signal
  );
}

export function fetchSubscriptionsFeed(
  token: string,
  filterMode: FilterMode,
  signal?: AbortSignal
): Promise<VideosResponse> {
  return apiGet<VideosResponse>(
    '/api/youtube/subscriptions/feed',
    token,
    { filterMode },
    signal
  );
}

export function fetchChannelVideos(
  token: string,
  channelId: string,
  filterMode: FilterMode,
  pageToken?: string,
  signal?: AbortSignal
): Promise<ChannelVideosResponse> {
  return apiGet<ChannelVideosResponse>(
    `/api/youtube/channel/${encodeURIComponent(channelId)}/videos`,
    token,
    { filterMode, pageToken },
    signal
  );
}

export function searchVideos(
  token: string,
  options: {
    q: string;
    order: SearchOrder;
    duration: SearchDurationParam;
    filterMode: FilterMode;
    pageToken?: string;
  },
  signal?: AbortSignal
): Promise<VideosResponse> {
  return apiGet<VideosResponse>(
    '/api/youtube/search',
    token,
    {
      q: options.q,
      order: options.order,
      duration: options.duration,
      filterMode: options.filterMode,
      pageToken: options.pageToken,
    },
    signal
  );
}

export function fetchVideoDetail(
  token: string,
  videoId: string,
  filterMode: FilterMode,
  signal?: AbortSignal
): Promise<VideoDetailResponse> {
  return apiGet<VideoDetailResponse>(
    `/api/youtube/video/${encodeURIComponent(videoId)}`,
    token,
    { filterMode },
    signal
  );
}

export function fetchRelatedVideos(
  token: string,
  options: {
    videoId: string;
    channelId?: string;
    uploadsPlaylistId?: string;
    filterMode: FilterMode;
  },
  signal?: AbortSignal
): Promise<VideosResponse> {
  return apiGet<VideosResponse>(
    `/api/youtube/video/${encodeURIComponent(options.videoId)}/related`,
    token,
    {
      channelId: options.channelId,
      uploadsPlaylistId: options.uploadsPlaylistId,
      filterMode: options.filterMode,
    },
    signal
  );
}
