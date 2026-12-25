import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import {
  FILTER_MODE_META,
  type FilterMode,
  type SearchDurationParam,
  type SearchOrder,
  type YouTubeVideo,
} from '../types/youtube.ts';
import { searchVideos } from '../lib/api.ts';
import { VideoCard } from './VideoCard.tsx';
import { VideoListSkeleton } from './VideoSkeleton.tsx';
import { ErrorBanner } from './ErrorBanner.tsx';

interface SearchViewProps {
  token: string;
  filterMode: FilterMode;
  query: string;
  onQueryChange: (q: string) => void;
  onOpenVideo: (video: YouTubeVideo) => void;
  onOpenChannel: (channelId: string) => void;
  onReauth: () => void;
}

const SUGGESTED_TOPICS = [
  'Documentaries',
  'Software engineering',
  'Space exploration',
  'Architectural design',
  'Music theory',
  'History deep dive',
];

export function SearchView({
  token,
  filterMode,
  query,
  onQueryChange,
  onOpenVideo,
  onOpenChannel,
  onReauth,
}: SearchViewProps) {
  const [inputValue, setInputValue] = useState(query);
  const [order, setOrder] = useState<SearchOrder>('relevance');
  const [duration, setDuration] = useState<SearchDurationParam>('any');
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [excludedCount, setExcludedCount] = useState(0);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    setInputValue(query);
  }, [query]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setVideos([]);
      setExcludedCount(0);
      setNextPageToken(undefined);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setNextPageToken(undefined);

    searchVideos(
      token,
      { q: trimmed, order, duration, filterMode },
      controller.signal
    )
      .then((res) => {
        setVideos(res.items);
        setExcludedCount(res.excludedCount);
        setNextPageToken(res.nextPageToken);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [token, query, order, duration, filterMode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (trimmed) onQueryChange(trimmed);
  };

  const handleLoadMore = async () => {
    if (!nextPageToken || !query.trim() || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await searchVideos(token, {
        q: query.trim(),
        order,
        duration,
        filterMode,
        pageToken: nextPageToken,
      });
      setVideos((prev) => {
        const seen = new Set(prev.map((v) => v.id));
        return [...prev, ...res.items.filter((v) => !seen.has(v.id))];
      });
      setExcludedCount((prev) => prev + res.excludedCount);
      setNextPageToken(res.nextPageToken);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Inline search form */}
      <form onSubmit={handleSubmit} className="flex gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Search long-form YouTube videos…"
            className="w-full h-11 pl-10 pr-9 rounded-xl bg-white dark:bg-[#14161b] border border-slate-300 dark:border-white/[0.1] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#ff2e43] focus:border-transparent"
          />
          {inputValue && (
            <button
              type="button"
              onClick={() => {
                setInputValue('');
                onQueryChange('');
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          className="px-5 h-11 rounded-xl bg-[#ff2e43] hover:bg-[#e52036] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
        >
          Search
        </button>
      </form>

      {/* Search filter controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/[0.07]">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Sort</span>
            <select
              value={order}
              onChange={(e) => setOrder(e.target.value as SearchOrder)}
              className="h-9 rounded-lg bg-white dark:bg-[#14161b] border border-slate-300 dark:border-white/[0.1] px-2.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#ff2e43]"
            >
              <option value="relevance">Relevance</option>
              <option value="date">Upload date</option>
              <option value="viewCount">View count</option>
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Length</span>
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value as SearchDurationParam)}
              className="h-9 rounded-lg bg-white dark:bg-[#14161b] border border-slate-300 dark:border-white/[0.1] px-2.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#ff2e43]"
            >
              <option value="any">Any ({FILTER_MODE_META[filterMode].shortLabel})</option>
              <option value="medium">4 to 20 minutes</option>
              <option value="long">Over 20 minutes</option>
            </select>
          </label>
        </div>

        {query.trim() && !loading && !error && (
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {videos.length} results
            {excludedCount > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span>{excludedCount} Shorts excluded</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Empty prompt state */}
      {!query.trim() && (
        <div className="py-10 space-y-5">
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Search without Shorts
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-lg">
              Every search queries the YouTube Data API v3 and strips Shorts on the server using
              duration and hashtag checks before displaying results.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => {
                  setInputValue(topic);
                  onQueryChange(topic);
                }}
                className="px-3.5 py-2 rounded-lg bg-slate-200/70 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.11] text-sm text-slate-700 dark:text-slate-200 transition-colors min-h-[38px]"
              >
                {topic}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading && <VideoListSkeleton count={6} />}

      {!loading && error != null && (
        <ErrorBanner error={error} onReauth={onReauth} />
      )}

      {!loading && !error && query.trim() && videos.length === 0 && (
        <div className="py-12 text-center space-y-2">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            No matching long-form videos
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Try different keywords or adjust your length filter.
          </p>
        </div>
      )}

      {!loading && !error && videos.length > 0 && (
        <div className="space-y-4">
          {videos.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              layout="row"
              onOpenVideo={onOpenVideo}
              onOpenChannel={onOpenChannel}
            />
          ))}

          {nextPageToken && (
            <div className="pt-4 flex justify-center">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="px-6 py-2.5 rounded-xl bg-slate-200/80 dark:bg-white/[0.07] hover:bg-slate-300/80 dark:hover:bg-white/[0.12] text-sm font-medium text-slate-900 dark:text-white transition-colors disabled:opacity-60 min-h-[44px]"
              >
                {loadingMore ? 'Loading more…' : 'Load more results'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
