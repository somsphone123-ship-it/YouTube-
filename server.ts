import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';
const PORT = Number(process.env.PORT || 3000);
const CACHE_TTL_MS = 2 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

type FilterMode = 'strict' | 'standard' | 'medium' | 'long';

const FILTER_MIN_SECONDS: Record<FilterMode, number> = {
  strict: 181,
  standard: 61,
  medium: 240,
  long: 900,
};

const CATEGORY_TO_YOUTUBE_ID: Record<string, string> = {
  tech: '28',
  education: '27',
  music: '10',
  gaming: '20',
  film: '1',
  news: '25',
  entertainment: '24',
  sports: '17',
};

const SHORTS_REGEX = /(?:^|[\s|/\\([{-])#?(?:shorts|ytshorts|youtubeshorts|shortsfeed)\b|\/shorts\//i;
const SINGLE_SHORT_TAG_REGEX = /(?:^|[\s|/\\([{-])#short\b/i;
const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const CHANNEL_ID_REGEX = /^UC[a-zA-Z0-9_-]{20,26}$/;
const SAFE_PAGE_TOKEN_REGEX = /^[a-zA-Z0-9_-]{1,120}$/;

interface CacheEntry {
  expiresAt: number;
  data: unknown;
}

const responseCache = new Map<string, CacheEntry>();

function getCache(key: string): unknown | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCache(key: string, data: unknown, ttlMs = CACHE_TTL_MS): void {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, { expiresAt: Date.now() + ttlMs, data });
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex').slice(0, 16);
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+([^\s]+)$/);
  return match ? match[1] : null;
}

function parseFilterMode(raw: unknown): FilterMode {
  if (raw === 'standard' || raw === 'medium' || raw === 'long' || raw === 'strict') {
    return raw;
  }
  return 'strict';
}

function sanitizePageToken(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!SAFE_PAGE_TOKEN_REGEX.test(trimmed)) return undefined;
  return trimmed;
}

export function parseIsoDuration(iso: string | undefined): number {
  if (!iso || typeof iso !== 'string') return 0;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  return hours * 3600 + minutes * 60 + seconds;
}

export function formatDuration(totalSeconds: number, isLive: boolean): string {
  if (isLive) return 'LIVE';
  if (totalSeconds <= 0) return '0:00';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const paddedSec = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${paddedSec}`;
  }
  return `${minutes}:${paddedSec}`;
}

interface RawYouTubeThumbnailSet {
  maxres?: { url?: string };
  standard?: { url?: string };
  high?: { url?: string };
  medium?: { url?: string };
  default?: { url?: string };
}

interface RawYouTubeVideoItem {
  id: string;
  snippet?: {
    title?: string;
    description?: string;
    channelId?: string;
    channelTitle?: string;
    publishedAt?: string;
    liveBroadcastContent?: string;
    tags?: string[];
    thumbnails?: RawYouTubeThumbnailSet;
  };
  contentDetails?: {
    duration?: string;
  };
  statistics?: {
    viewCount?: string;
    likeCount?: string;
    commentCount?: string;
  };
}

interface FormattedVideo {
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

interface FormattedChannel {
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

function pickBestThumbnail(thumbs?: RawYouTubeThumbnailSet): string {
  if (!thumbs) return '';
  return (
    thumbs.high?.url ||
    thumbs.standard?.url ||
    thumbs.maxres?.url ||
    thumbs.medium?.url ||
    thumbs.default?.url ||
    ''
  );
}

function pickBestAvatar(thumbs?: RawYouTubeThumbnailSet): string {
  if (!thumbs) return '';
  return thumbs.medium?.url || thumbs.high?.url || thumbs.default?.url || '';
}

function isShortVideo(item: RawYouTubeVideoItem, minDurationSeconds: number): boolean {
  const snippet = item.snippet;
  if (!snippet) return true;

  const isLive = snippet.liveBroadcastContent === 'live';
  const durationSeconds = parseIsoDuration(item.contentDetails?.duration);

  // Exclude upcoming/premiere placeholders without playable duration
  if (snippet.liveBroadcastContent === 'upcoming' && durationSeconds === 0) {
    return true;
  }

  // Always exclude explicit Shorts hashtags in title, description, or tags
  const title = snippet.title || '';
  const description = snippet.description || '';
  const tags = Array.isArray(snippet.tags) ? snippet.tags : [];

  if (
    SHORTS_REGEX.test(title) ||
    SINGLE_SHORT_TAG_REGEX.test(title) ||
    SHORTS_REGEX.test(description) ||
    tags.some((t) => /^(?:shorts?|ytshorts|youtubeshorts)$/i.test(t.trim()))
  ) {
    return true;
  }

  // Live streams are long-form broadcasts and have PT0S duration
  if (isLive) {
    return false;
  }

  // Exclude by exact parsed ISO duration threshold (strict default > 180s)
  if (durationSeconds < minDurationSeconds) {
    return true;
  }

  return false;
}

function formatVideoItem(item: RawYouTubeVideoItem, avatarMap?: Map<string, string>): FormattedVideo {
  const snippet = item.snippet || {};
  const isLive = snippet.liveBroadcastContent === 'live';
  const durationSeconds = parseIsoDuration(item.contentDetails?.duration);
  const channelId = snippet.channelId || '';

  return {
    id: item.id,
    title: snippet.title || 'Untitled video',
    description: snippet.description || '',
    channelId,
    channelTitle: snippet.channelTitle || 'Unknown channel',
    channelAvatar: avatarMap?.get(channelId),
    publishedAt: snippet.publishedAt || '',
    thumbnail: pickBestThumbnail(snippet.thumbnails),
    durationSeconds,
    durationFormatted: formatDuration(durationSeconds, isLive),
    viewCount: Number(item.statistics?.viewCount || 0),
    likeCount: item.statistics?.likeCount ? Number(item.statistics.likeCount) : undefined,
    commentCount: item.statistics?.commentCount ? Number(item.statistics.commentCount) : undefined,
    isLive,
    tags: Array.isArray(snippet.tags) ? snippet.tags.slice(0, 12) : [],
  };
}

class YouTubeApiError extends Error {
  status: number;
  reason: string;

  constructor(message: string, status: number, reason = 'api_error') {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

async function ytFetch<T>(
  endpointPath: string,
  params: Record<string, string | undefined>,
  accessToken: string | null,
  allowApiKeyFallback = false
): Promise<T> {
  const url = new URL(`${YOUTUBE_API_BASE}/${endpointPath}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      url.searchParams.set(k, v);
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  } else if (allowApiKeyFallback && process.env.YOUTUBE_API_KEY) {
    url.searchParams.set('key', process.env.YOUTUBE_API_KEY);
  } else {
    throw new YouTubeApiError('Authentication required.', 401, 'unauthorized');
  }

  const res = await fetch(url.toString(), { headers });
  if (!res.ok) {
    let message = `YouTube API request failed (${res.status}).`;
    let reason = 'api_error';
    try {
      const body = (await res.json()) as {
        error?: { message?: string; errors?: Array<{ reason?: string }> };
      };
      if (body?.error?.message) {
        message = body.error.message;
      }
      if (body?.error?.errors?.[0]?.reason) {
        reason = body.error.errors[0].reason;
      }
    } catch {
      // Ignore JSON parse failure
    }
    throw new YouTubeApiError(message, res.status, reason);
  }

  return (await res.json()) as T;
}

async function fetchChannelAvatars(
  channelIds: string[],
  accessToken: string
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const uniqueIds = Array.from(new Set(channelIds.filter((id) => CHANNEL_ID_REGEX.test(id)))).slice(0, 50);
  if (uniqueIds.length === 0) return map;

  try {
    const data = await ytFetch<{
      items?: Array<{ id: string; snippet?: { thumbnails?: RawYouTubeThumbnailSet } }>;
    }>(
      'channels',
      {
        part: 'snippet',
        id: uniqueIds.join(','),
        maxResults: '50',
      },
      accessToken
    );

    for (const ch of data.items || []) {
      const avatar = pickBestAvatar(ch.snippet?.thumbnails);
      if (avatar) map.set(ch.id, avatar);
    }
  } catch {
    // Avatar enrichment is best-effort
  }
  return map;
}

async function hydrateAndFilterVideos(
  videoIds: string[],
  accessToken: string,
  filterMode: FilterMode
): Promise<{ items: FormattedVideo[]; excludedCount: number }> {
  const uniqueIds = Array.from(new Set(videoIds.filter((id) => VIDEO_ID_REGEX.test(id)))).slice(0, 50);
  if (uniqueIds.length === 0) {
    return { items: [], excludedCount: 0 };
  }

  const minDurationSeconds = FILTER_MIN_SECONDS[filterMode];
  const data = await ytFetch<{ items?: RawYouTubeVideoItem[] }>(
    'videos',
    {
      part: 'snippet,contentDetails,statistics',
      id: uniqueIds.join(','),
      maxResults: '50',
    },
    accessToken
  );

  const rawItems = data.items || [];
  const passing = rawItems.filter((item) => !isShortVideo(item, minDurationSeconds));
  const excludedCount = rawItems.length - passing.length;

  const avatarMap = await fetchChannelAvatars(
    passing.map((v) => v.snippet?.channelId || ''),
    accessToken
  );

  const formatted = passing.map((item) => formatVideoItem(item, avatarMap));
  return { items: formatted, excludedCount };
}

async function fetchUserSubscriptionsList(
  accessToken: string,
  pageToken?: string
): Promise<{ items: FormattedChannel[]; nextPageToken?: string; totalResults?: number }> {
  const data = await ytFetch<{
    items?: Array<{
      snippet?: {
        resourceId?: { channelId?: string };
        title?: string;
        description?: string;
        publishedAt?: string;
        thumbnails?: RawYouTubeThumbnailSet;
      };
      contentDetails?: {
        totalItemCount?: number;
      };
    }>;
    nextPageToken?: string;
    pageInfo?: { totalResults?: number };
  }>(
    'subscriptions',
    {
      part: 'snippet,contentDetails',
      mine: 'true',
      maxResults: '50',
      order: 'alphabetical',
      pageToken,
    },
    accessToken
  );

  const items: FormattedChannel[] = [];
  for (const sub of data.items || []) {
    const channelId = sub.snippet?.resourceId?.channelId;
    if (!channelId || !CHANNEL_ID_REGEX.test(channelId)) continue;
    items.push({
      id: channelId,
      title: sub.snippet?.title || 'Untitled channel',
      description: sub.snippet?.description || '',
      thumbnail: pickBestAvatar(sub.snippet?.thumbnails),
      publishedAt: sub.snippet?.publishedAt,
      videoCount: sub.contentDetails?.totalItemCount,
    });
  }

  return {
    items,
    nextPageToken: data.nextPageToken,
    totalResults: data.pageInfo?.totalResults,
  };
}

async function fetchSubscriptionFeed(
  accessToken: string,
  filterMode: FilterMode,
  channelLimit = 12
): Promise<{ items: FormattedVideo[]; excludedCount: number; source: string }> {
  const subsResult = await fetchUserSubscriptionsList(accessToken);
  const channelIds = subsResult.items.slice(0, channelLimit).map((c) => c.id);

  if (channelIds.length === 0) {
    return { items: [], excludedCount: 0, source: 'subscriptions' };
  }

  const channelsData = await ytFetch<{
    items?: Array<{
      id: string;
      contentDetails?: { relatedPlaylists?: { uploads?: string } };
      snippet?: { thumbnails?: RawYouTubeThumbnailSet };
    }>;
  }>(
    'channels',
    {
      part: 'contentDetails,snippet',
      id: channelIds.join(','),
      maxResults: '50',
    },
    accessToken
  );

  const uploadsPlaylists: Array<{ channelId: string; playlistId: string }> = [];
  const avatarMap = new Map<string, string>();
  for (const ch of channelsData.items || []) {
    const uploads = ch.contentDetails?.relatedPlaylists?.uploads;
    if (uploads) {
      uploadsPlaylists.push({ channelId: ch.id, playlistId: uploads });
    }
    const avatar = pickBestAvatar(ch.snippet?.thumbnails);
    if (avatar) avatarMap.set(ch.id, avatar);
  }

  // Fetch recent uploads per channel in parallel (1 quota unit per channel)
  const playlistResults = await Promise.allSettled(
    uploadsPlaylists.slice(0, channelLimit).map((entry) =>
      ytFetch<{
        items?: Array<{ contentDetails?: { videoId?: string } }>;
      }>(
        'playlistItems',
        {
          part: 'contentDetails',
          playlistId: entry.playlistId,
          maxResults: '6',
        },
        accessToken
      )
    )
  );

  const collectedIds: string[] = [];
  for (const res of playlistResults) {
    if (res.status === 'fulfilled') {
      for (const item of res.value.items || []) {
        const vid = item.contentDetails?.videoId;
        if (vid && VIDEO_ID_REGEX.test(vid)) {
          collectedIds.push(vid);
        }
      }
    }
  }

  if (collectedIds.length === 0) {
    return { items: [], excludedCount: 0, source: 'subscriptions' };
  }

  // Batch up to 50 unique video IDs per videos.list call (max 2 calls)
  const uniqueIds = Array.from(new Set(collectedIds)).slice(0, 100);
  const batches: string[][] = [];
  for (let i = 0; i < uniqueIds.length; i += 50) {
    batches.push(uniqueIds.slice(i, i + 50));
  }

  const minDurationSeconds = FILTER_MIN_SECONDS[filterMode];
  let allPassing: FormattedVideo[] = [];
  let totalExcluded = 0;

  for (const batch of batches) {
    const data = await ytFetch<{ items?: RawYouTubeVideoItem[] }>(
      'videos',
      {
        part: 'snippet,contentDetails,statistics',
        id: batch.join(','),
        maxResults: '50',
      },
      accessToken
    );

    for (const raw of data.items || []) {
      if (isShortVideo(raw, minDurationSeconds)) {
        totalExcluded += 1;
      } else {
        allPassing.push(formatVideoItem(raw, avatarMap));
      }
    }
  }

  allPassing.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  return {
    items: allPassing.slice(0, 48),
    excludedCount: totalExcluded,
    source: 'subscriptions',
  };
}

function handleApiError(err: unknown, res: Response): void {
  if (err instanceof YouTubeApiError) {
    const clientStatus = err.status >= 400 && err.status < 600 ? err.status : 502;
    res.status(clientStatus).json({
      error: err.message,
      reason: err.reason,
    });
    return;
  }
  console.error('Unexpected YouTube proxy error:', err instanceof Error ? err.message : 'Unknown error');
  res.status(500).json({
    error: 'Unable to load YouTube data right now. Please try again.',
    reason: 'internal_error',
  });
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Missing Google sign-in token.', reason: 'unauthorized' });
    return;
  }
  res.locals.accessToken = token;
  next();
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

// Security headers (preserve iframe compatibility for AI Studio preview)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/youtube/subscriptions', requireAuth, async (req, res) => {
  const accessToken = String(res.locals.accessToken);
  const pageToken = sanitizePageToken(req.query.pageToken);
  const cacheKey = `${hashToken(accessToken)}:subs:${pageToken || ''}`;
  const cached = getCache(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    const result = await fetchUserSubscriptionsList(accessToken, pageToken);
    setCache(cacheKey, result, 3 * 60 * 1000);
    res.json(result);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.get('/api/youtube/subscriptions/feed', requireAuth, async (req, res) => {
  const accessToken = String(res.locals.accessToken);
  const filterMode = parseFilterMode(req.query.filterMode);
  const minDurationSeconds = FILTER_MIN_SECONDS[filterMode];
  const cacheKey = `${hashToken(accessToken)}:subsfeed:${filterMode}`;
  const cached = getCache(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    const feed = await fetchSubscriptionFeed(accessToken, filterMode, 14);
    const payload = {
      ...feed,
      filterMode,
      minDurationSeconds,
    };
    setCache(cacheKey, payload, 2 * 60 * 1000);
    res.json(payload);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.get('/api/youtube/home', requireAuth, async (req, res) => {
  const accessToken = String(res.locals.accessToken);
  const category = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : 'all';
  const filterMode = parseFilterMode(req.query.filterMode);
  const minDurationSeconds = FILTER_MIN_SECONDS[filterMode];
  const pageToken = sanitizePageToken(req.query.pageToken);

  const cacheKey = `${hashToken(accessToken)}:home:${category}:${filterMode}:${pageToken || ''}`;
  const cached = getCache(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    if (category === 'subscriptions') {
      const feed = await fetchSubscriptionFeed(accessToken, filterMode, 14);
      const payload = { ...feed, filterMode, minDurationSeconds };
      setCache(cacheKey, payload);
      res.json(payload);
      return;
    }

    // Standard YouTube category using videos.list?chart=mostPopular (1 quota unit)
    if (category !== 'all' && CATEGORY_TO_YOUTUBE_ID[category]) {
      const popular = await ytFetch<{ items?: RawYouTubeVideoItem[]; nextPageToken?: string }>(
        'videos',
        {
          part: 'snippet,contentDetails,statistics',
          chart: 'mostPopular',
          videoCategoryId: CATEGORY_TO_YOUTUBE_ID[category],
          maxResults: '50',
          pageToken,
        },
        accessToken
      );

      const rawItems = popular.items || [];
      const passing = rawItems.filter((item) => !isShortVideo(item, minDurationSeconds));
      const excludedCount = rawItems.length - passing.length;
      const avatarMap = await fetchChannelAvatars(
        passing.map((v) => v.snippet?.channelId || ''),
        accessToken
      );

      const payload = {
        items: passing.map((item) => formatVideoItem(item, avatarMap)),
        excludedCount,
        nextPageToken: popular.nextPageToken,
        source: category,
        filterMode,
        minDurationSeconds,
      };
      setCache(cacheKey, payload, 3 * 60 * 1000);
      res.json(payload);
      return;
    }

    // Default 'all' ("For You"): combine subscription uploads with popular long-form videos
    let subItems: FormattedVideo[] = [];
    let excludedCount = 0;

    if (!pageToken) {
      try {
        const subFeed = await fetchSubscriptionFeed(accessToken, filterMode, 8);
        subItems = subFeed.items.slice(0, 12);
        excludedCount += subFeed.excludedCount;
      } catch {
        // Proceed with popular long-form videos if subscription fetch fails (e.g., no YouTube channel)
      }
    }

    const popular = await ytFetch<{ items?: RawYouTubeVideoItem[]; nextPageToken?: string }>(
      'videos',
      {
        part: 'snippet,contentDetails,statistics',
        chart: 'mostPopular',
        maxResults: '50',
        pageToken,
      },
      accessToken
    );

    const rawPopular = popular.items || [];
    const seenIds = new Set(subItems.map((v) => v.id));
    const passingPopular: RawYouTubeVideoItem[] = [];

    for (const raw of rawPopular) {
      if (isShortVideo(raw, minDurationSeconds)) {
        excludedCount += 1;
      } else if (!seenIds.has(raw.id)) {
        seenIds.add(raw.id);
        passingPopular.push(raw);
      }
    }

    const avatarMap = await fetchChannelAvatars(
      passingPopular.map((v) => v.snippet?.channelId || ''),
      accessToken
    );
    const formattedPopular = passingPopular.map((item) => formatVideoItem(item, avatarMap));

    const payload = {
      items: [...subItems, ...formattedPopular],
      excludedCount,
      nextPageToken: popular.nextPageToken,
      source: subItems.length > 0 ? 'mixed' : 'popular',
      filterMode,
      minDurationSeconds,
    };
    setCache(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.get('/api/youtube/search', requireAuth, async (req, res) => {
  const accessToken = String(res.locals.accessToken);
  const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
  if (!query) {
    res.status(400).json({ error: 'Please enter a search term.', reason: 'bad_request' });
    return;
  }

  const orderRaw = typeof req.query.order === 'string' ? req.query.order : 'relevance';
  const order = orderRaw === 'date' || orderRaw === 'viewCount' ? orderRaw : 'relevance';

  const durationRaw = typeof req.query.duration === 'string' ? req.query.duration : 'any';
  const videoDuration = durationRaw === 'medium' || durationRaw === 'long' ? durationRaw : undefined;

  const filterMode = parseFilterMode(req.query.filterMode);
  const minDurationSeconds = FILTER_MIN_SECONDS[filterMode];
  const pageToken = sanitizePageToken(req.query.pageToken);

  const cacheKey = `${hashToken(accessToken)}:search:${query}:${order}:${videoDuration || 'any'}:${filterMode}:${pageToken || ''}`;
  const cached = getCache(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    const searchData = await ytFetch<{
      items?: Array<{ id?: { videoId?: string } }>;
      nextPageToken?: string;
    }>(
      'search',
      {
        part: 'id',
        type: 'video',
        q: query,
        order,
        videoDuration,
        maxResults: '40',
        pageToken,
      },
      accessToken
    );

    const videoIds = (searchData.items || [])
      .map((item) => item.id?.videoId)
      .filter((id): id is string => Boolean(id && VIDEO_ID_REGEX.test(id)));

    const hydrated = await hydrateAndFilterVideos(videoIds, accessToken, filterMode);

    // Preserve search relevance order unless sorted otherwise
    const orderMap = new Map(videoIds.map((id, idx) => [id, idx]));
    hydrated.items.sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));

    const payload = {
      items: hydrated.items,
      excludedCount: hydrated.excludedCount,
      nextPageToken: searchData.nextPageToken,
      source: 'search',
      filterMode,
      minDurationSeconds,
    };
    setCache(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.get('/api/youtube/channel/:channelId/videos', requireAuth, async (req, res) => {
  const accessToken = String(res.locals.accessToken);
  const channelId = String(req.params.channelId || '').trim();
  if (!CHANNEL_ID_REGEX.test(channelId)) {
    res.status(400).json({ error: 'Invalid YouTube channel ID.', reason: 'bad_request' });
    return;
  }

  const filterMode = parseFilterMode(req.query.filterMode);
  const minDurationSeconds = FILTER_MIN_SECONDS[filterMode];
  const pageToken = sanitizePageToken(req.query.pageToken);

  const cacheKey = `${hashToken(accessToken)}:channel:${channelId}:${filterMode}:${pageToken || ''}`;
  const cached = getCache(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    const channelResp = await ytFetch<{
      items?: Array<{
        id: string;
        snippet?: {
          title?: string;
          description?: string;
          customUrl?: string;
          publishedAt?: string;
          thumbnails?: RawYouTubeThumbnailSet;
        };
        statistics?: {
          subscriberCount?: string;
          videoCount?: string;
        };
        contentDetails?: {
          relatedPlaylists?: { uploads?: string };
        };
      }>;
    }>(
      'channels',
      {
        part: 'snippet,statistics,contentDetails',
        id: channelId,
      },
      accessToken
    );

    const rawChannel = channelResp.items?.[0];
    if (!rawChannel) {
      res.status(404).json({ error: 'Channel not found.', reason: 'not_found' });
      return;
    }

    const uploadsPlaylistId = rawChannel.contentDetails?.relatedPlaylists?.uploads;
    const channel: FormattedChannel = {
      id: rawChannel.id,
      title: rawChannel.snippet?.title || 'Untitled channel',
      description: rawChannel.snippet?.description || '',
      thumbnail: pickBestAvatar(rawChannel.snippet?.thumbnails),
      subscriberCount: rawChannel.statistics?.subscriberCount
        ? Number(rawChannel.statistics.subscriberCount)
        : undefined,
      videoCount: rawChannel.statistics?.videoCount
        ? Number(rawChannel.statistics.videoCount)
        : undefined,
      customUrl: rawChannel.snippet?.customUrl,
      publishedAt: rawChannel.snippet?.publishedAt,
      uploadsPlaylistId,
    };

    if (!uploadsPlaylistId) {
      res.json({
        channel,
        items: [],
        excludedCount: 0,
        filterMode,
        minDurationSeconds,
      });
      return;
    }

    const playlistResp = await ytFetch<{
      items?: Array<{ contentDetails?: { videoId?: string } }>;
      nextPageToken?: string;
    }>(
      'playlistItems',
      {
        part: 'contentDetails',
        playlistId: uploadsPlaylistId,
        maxResults: '40',
        pageToken,
      },
      accessToken
    );

    const videoIds = (playlistResp.items || [])
      .map((item) => item.contentDetails?.videoId)
      .filter((id): id is string => Boolean(id && VIDEO_ID_REGEX.test(id)));

    const hydrated = await hydrateAndFilterVideos(videoIds, accessToken, filterMode);
    const itemsWithAvatar = hydrated.items.map((v) => ({
      ...v,
      channelAvatar: v.channelAvatar || channel.thumbnail,
    }));

    const payload = {
      channel,
      items: itemsWithAvatar,
      excludedCount: hydrated.excludedCount,
      nextPageToken: playlistResp.nextPageToken,
      source: 'channel',
      filterMode,
      minDurationSeconds,
    };
    setCache(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.get('/api/youtube/video/:videoId', requireAuth, async (req, res) => {
  const accessToken = String(res.locals.accessToken);
  const videoId = String(req.params.videoId || '').trim();
  if (!VIDEO_ID_REGEX.test(videoId)) {
    res.status(400).json({ error: 'Invalid YouTube video ID.', reason: 'bad_request' });
    return;
  }

  const filterMode = parseFilterMode(req.query.filterMode);
  const minDurationSeconds = FILTER_MIN_SECONDS[filterMode];

  try {
    const data = await ytFetch<{ items?: RawYouTubeVideoItem[] }>(
      'videos',
      {
        part: 'snippet,contentDetails,statistics',
        id: videoId,
      },
      accessToken
    );

    const raw = data.items?.[0];
    if (!raw) {
      res.status(404).json({ error: 'Video not found or unavailable.', reason: 'not_found' });
      return;
    }

    if (isShortVideo(raw, minDurationSeconds)) {
      res.status(422).json({
        error: 'This video matches your Shorts exclusion rules and will not be played.',
        reason: 'short_excluded',
        isShort: true,
      });
      return;
    }

    const channelId = raw.snippet?.channelId || '';
    let channel: FormattedChannel | null = null;
    const avatarMap = new Map<string, string>();

    if (CHANNEL_ID_REGEX.test(channelId)) {
      try {
        const chData = await ytFetch<{
          items?: Array<{
            id: string;
            snippet?: { title?: string; description?: string; customUrl?: string; thumbnails?: RawYouTubeThumbnailSet };
            statistics?: { subscriberCount?: string; videoCount?: string };
            contentDetails?: { relatedPlaylists?: { uploads?: string } };
          }>;
        }>(
          'channels',
          {
            part: 'snippet,statistics,contentDetails',
            id: channelId,
          },
          accessToken
        );
        const ch = chData.items?.[0];
        if (ch) {
          const thumb = pickBestAvatar(ch.snippet?.thumbnails);
          if (thumb) avatarMap.set(ch.id, thumb);
          channel = {
            id: ch.id,
            title: ch.snippet?.title || raw.snippet?.channelTitle || 'Unknown channel',
            description: ch.snippet?.description || '',
            thumbnail: thumb,
            subscriberCount: ch.statistics?.subscriberCount ? Number(ch.statistics.subscriberCount) : undefined,
            videoCount: ch.statistics?.videoCount ? Number(ch.statistics.videoCount) : undefined,
            customUrl: ch.snippet?.customUrl,
            uploadsPlaylistId: ch.contentDetails?.relatedPlaylists?.uploads,
          };
        }
      } catch {
        // Channel metadata enrichment is optional
      }
    }

    res.json({
      video: formatVideoItem(raw, avatarMap),
      channel,
    });
  } catch (err) {
    handleApiError(err, res);
  }
});

app.get('/api/youtube/video/:videoId/related', requireAuth, async (req, res) => {
  const accessToken = String(res.locals.accessToken);
  const videoId = String(req.params.videoId || '').trim();
  const channelId = typeof req.query.channelId === 'string' ? req.query.channelId.trim() : '';
  const uploadsPlaylistId = typeof req.query.uploadsPlaylistId === 'string' ? req.query.uploadsPlaylistId.trim() : '';
  const filterMode = parseFilterMode(req.query.filterMode);
  const minDurationSeconds = FILTER_MIN_SECONDS[filterMode];

  if (!VIDEO_ID_REGEX.test(videoId)) {
    res.status(400).json({ error: 'Invalid video ID.', reason: 'bad_request' });
    return;
  }

  try {
    let targetPlaylistId = /^[a-zA-Z0-9_-]{10,48}$/.test(uploadsPlaylistId) ? uploadsPlaylistId : '';

    if (!targetPlaylistId && CHANNEL_ID_REGEX.test(channelId)) {
      const chResp = await ytFetch<{
        items?: Array<{ contentDetails?: { relatedPlaylists?: { uploads?: string } } }>;
      }>(
        'channels',
        { part: 'contentDetails', id: channelId },
        accessToken
      );
      targetPlaylistId = chResp.items?.[0]?.contentDetails?.relatedPlaylists?.uploads || '';
    }

    if (targetPlaylistId) {
      const playlistResp = await ytFetch<{
        items?: Array<{ contentDetails?: { videoId?: string } }>;
      }>(
        'playlistItems',
        { part: 'contentDetails', playlistId: targetPlaylistId, maxResults: '25' },
        accessToken
      );

      const candidateIds = (playlistResp.items || [])
        .map((i) => i.contentDetails?.videoId)
        .filter((id): id is string => Boolean(id && id !== videoId && VIDEO_ID_REGEX.test(id)));

      const hydrated = await hydrateAndFilterVideos(candidateIds, accessToken, filterMode);
      res.json({
        items: hydrated.items.slice(0, 12),
        excludedCount: hydrated.excludedCount,
        source: 'channel_related',
        filterMode,
        minDurationSeconds,
      });
      return;
    }

    // Fallback to popular long-form videos (1 quota unit)
    const popular = await ytFetch<{ items?: RawYouTubeVideoItem[] }>(
      'videos',
      { part: 'snippet,contentDetails,statistics', chart: 'mostPopular', maxResults: '30' },
      accessToken
    );

    const rawItems = (popular.items || []).filter((i) => i.id !== videoId);
    const passing = rawItems.filter((i) => !isShortVideo(i, minDurationSeconds));
    const avatarMap = await fetchChannelAvatars(
      passing.map((v) => v.snippet?.channelId || ''),
      accessToken
    );

    res.json({
      items: passing.slice(0, 12).map((i) => formatVideoItem(i, avatarMap)),
      excludedCount: rawItems.length - passing.length,
      source: 'popular_related',
      filterMode,
      minDurationSeconds,
    });
  } catch (err) {
    handleApiError(err, res);
  }
});

// Unknown API routes return clean JSON 404
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mine YouTube server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
