import type { FilterMode, WatchHistoryEntry, YouTubeVideo } from '../types/youtube.ts';

export function formatViewCount(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return 'No views';
  if (count >= 1_000_000_000) return `${(count / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B views`;
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M views`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K views`;
  return `${count.toLocaleString()} views`;
}

export function formatCompactNumber(count?: number): string {
  if (count === undefined || !Number.isFinite(count)) return '';
  if (count >= 1_000_000_000) return `${(count / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return count.toLocaleString();
}

export function formatRelativeTime(isoDate: string): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) return `${diffWeeks}w ago`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo ago`;
  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears}y ago`;
}

export function formatFullDate(isoDate: string): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'Y';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function safeExternalUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export interface DescriptionSegment {
  type: 'text' | 'link';
  value: string;
  href?: string;
}

// Safely splits plain description text into text and validated http/https links
export function parseDescriptionSegments(text: string): DescriptionSegment[] {
  const urlPattern = /(https?:\/\/[^\s<>"')]+)/g;
  const segments: DescriptionSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null = urlPattern.exec(text);

  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    const safeHref = safeExternalUrl(match[1]);
    if (safeHref) {
      segments.push({ type: 'link', value: match[1], href: safeHref });
    } else {
      segments.push({ type: 'text', value: match[1] });
    }
    lastIndex = match.index + match[1].length;
    match = urlPattern.exec(text);
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return segments;
}

const HISTORY_PREFIX = 'ytws_history_v1_';
const MAX_HISTORY_ITEMS = 120;

export function loadWatchHistory(uid: string): WatchHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(`${HISTORY_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is WatchHistoryEntry =>
        Boolean(entry && typeof entry === 'object' && 'video' in entry && 'watchedAt' in entry)
    );
  } catch {
    return [];
  }
}

export function saveWatchHistoryEntry(uid: string, video: YouTubeVideo): WatchHistoryEntry[] {
  const existing = loadWatchHistory(uid).filter((e) => e.video.id !== video.id);
  const next: WatchHistoryEntry[] = [
    { video, watchedAt: new Date().toISOString() },
    ...existing,
  ].slice(0, MAX_HISTORY_ITEMS);
  try {
    window.localStorage.setItem(`${HISTORY_PREFIX}${uid}`, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function removeWatchHistoryEntry(uid: string, videoId: string): WatchHistoryEntry[] {
  const next = loadWatchHistory(uid).filter((e) => e.video.id !== videoId);
  try {
    window.localStorage.setItem(`${HISTORY_PREFIX}${uid}`, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function clearWatchHistory(uid: string): void {
  try {
    window.localStorage.removeItem(`${HISTORY_PREFIX}${uid}`);
  } catch {
    // Ignore storage errors
  }
}

const FILTER_PREF_KEY = 'ytws_filter_mode';

export function loadFilterMode(): FilterMode {
  try {
    const value = window.localStorage.getItem(FILTER_PREF_KEY);
    if (value === 'strict' || value === 'standard' || value === 'medium' || value === 'long') {
      return value;
    }
  } catch {
    // Ignore
  }
  return 'strict';
}

export function saveFilterMode(mode: FilterMode): void {
  try {
    window.localStorage.setItem(FILTER_PREF_KEY, mode);
  } catch {
    // Ignore
  }
}

const THEME_PREF_KEY = 'ytws_theme';

export function loadTheme(): 'dark' | 'light' {
  try {
    const val = window.localStorage.getItem(THEME_PREF_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // Ignore
  }
  return 'dark';
}

export function saveTheme(theme: 'dark' | 'light'): void {
  try {
    window.localStorage.setItem(THEME_PREF_KEY, theme);
  } catch {
    // Ignore
  }
}
