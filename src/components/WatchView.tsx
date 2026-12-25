import { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, ThumbsUp, ChevronDown, ChevronUp } from 'lucide-react';
import type { FilterMode, YouTubeChannel, YouTubeVideo } from '../types/youtube.ts';
import { fetchRelatedVideos, fetchVideoDetail, ApiError } from '../lib/api.ts';
import {
  formatCompactNumber,
  formatFullDate,
  formatRelativeTime,
  parseDescriptionSegments,
} from '../lib/format.ts';
import { Avatar } from './Avatar.tsx';
import { VideoCard } from './VideoCard.tsx';
import { ErrorBanner } from './ErrorBanner.tsx';

interface WatchViewProps {
  videoId: string;
  initialVideo?: YouTubeVideo | null;
  token: string;
  filterMode: FilterMode;
  onBack: () => void;
  onOpenVideo: (video: YouTubeVideo) => void;
  onOpenChannel: (channelId: string) => void;
  onVideoLoaded: (video: YouTubeVideo) => void;
  onReauth: () => void;
}

const VALID_VIDEO_ID = /^[a-zA-Z0-9_-]{11}$/;

export function WatchView({
  videoId,
  initialVideo,
  token,
  filterMode,
  onBack,
  onOpenVideo,
  onOpenChannel,
  onVideoLoaded,
  onReauth,
}: WatchViewProps) {
  const [video, setVideo] = useState<YouTubeVideo | null>(initialVideo || null);
  const [channel, setChannel] = useState<YouTubeChannel | null>(null);
  const [related, setRelated] = useState<YouTubeVideo[]>([]);
  const [relatedExcluded, setRelatedExcluded] = useState(0);
  const [loading, setLoading] = useState(!initialVideo);
  const [relatedLoading, setRelatedLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [descExpanded, setDescExpanded] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setDescExpanded(false);
    setError(null);
    setVideo(initialVideo || null);
    setChannel(null);
    setLoading(true);
    setRelated([]);
    setRelatedExcluded(0);
    setRelatedLoading(true);

    const controller = new AbortController();

    async function load() {
      try {
        const detail = await fetchVideoDetail(token, videoId, filterMode, controller.signal);
        setVideo(detail.video);
        setChannel(detail.channel);
        setLoading(false);
        onVideoLoaded(detail.video);

        try {
          const rel = await fetchRelatedVideos(
            token,
            {
              videoId,
              channelId: detail.video.channelId,
              uploadsPlaylistId: detail.channel?.uploadsPlaylistId,
              filterMode,
            },
            controller.signal
          );
          setRelated(rel.items);
          setRelatedExcluded(rel.excludedCount);
        } catch {
          // Non-fatal if related videos fail to load
        } finally {
          setRelatedLoading(false);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err);
        setLoading(false);
        setRelatedLoading(false);
      }
    }

    void load();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, token, filterMode]);

  const isShortBlocked = error instanceof ApiError && error.reason === 'short_excluded';
  const safeId = VALID_VIDEO_ID.test(videoId) ? videoId : null;
  const descriptionSegments = video?.description ? parseDescriptionSegments(video.description) : [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors min-h-[40px] px-2 -ml-2 rounded-lg hover:bg-slate-200/60 dark:hover:bg-white/[0.06]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to feed</span>
        </button>

        {safeId && !isShortBlocked && (
          <a
            href={`https://www.youtube.com/watch?v=${safeId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open on YouTube</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      {error != null && (
        <div className="py-4">
          <ErrorBanner
            error={error}
            onReauth={onReauth}
            onRetry={isShortBlocked ? undefined : onBack}
          />
        </div>
      )}

      {!error && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
          {/* Player + Video Metadata */}
          <div className="xl:col-span-8 space-y-4">
            <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-slate-200/50 dark:border-white/[0.08]">
              {safeId ? (
                <iframe
                  key={safeId}
                  src={`https://www.youtube-nocookie.com/embed/${safeId}?autoplay=1&rel=0&modestbranding=1`}
                  title={video?.title || 'YouTube video player'}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="w-full h-full border-0"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-sm text-slate-400">
                  Invalid video identifier.
                </div>
              )}
            </div>

            {loading && !video ? (
              <div className="space-y-3 pt-1">
                <div className="h-6 w-3/4 rounded bg-slate-200 dark:bg-[#171a20] skeleton-shimmer" />
                <div className="h-4 w-1/3 rounded bg-slate-200 dark:bg-[#171a20] skeleton-shimmer" />
              </div>
            ) : video ? (
              <div className="space-y-4">
                <h1 className="font-display text-xl sm:text-[22px] font-semibold leading-snug text-slate-900 dark:text-white [text-wrap:balance]">
                  {video.title}
                </h1>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => onOpenChannel(video.channelId)}
                    className="flex items-center gap-3 text-left group min-w-0 rounded-xl p-1 -ml-1 hover:bg-slate-200/50 dark:hover:bg-white/[0.04] transition-colors"
                  >
                    <Avatar
                      src={channel?.thumbnail || video.channelAvatar}
                      name={video.channelTitle}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate group-hover:text-[#ff2e43] transition-colors">
                        {video.channelTitle}
                      </div>
                      {channel?.subscriberCount !== undefined && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatCompactNumber(channel.subscriberCount)} subscribers
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                    {video.likeCount !== undefined && (
                      <span className="inline-flex items-center gap-1.5">
                        <ThumbsUp className="w-4 h-4 text-slate-400" />
                        {formatCompactNumber(video.likeCount)}
                      </span>
                    )}
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {video.durationFormatted}
                    </span>
                  </div>
                </div>

                {/* Unboxed/single-elevation Description Panel */}
                <div className="rounded-xl bg-slate-100/90 dark:bg-[#14161b] p-4 sm:p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                    <span>
                      {video.isLive
                        ? 'Streaming live'
                        : `${video.viewCount.toLocaleString()} views`}
                    </span>
                    {video.publishedAt && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span title={formatFullDate(video.publishedAt)}>
                          {formatFullDate(video.publishedAt)} ({formatRelativeTime(video.publishedAt)})
                        </span>
                      </>
                    )}
                  </div>

                  {video.description ? (
                    <>
                      <div
                        className={`text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words ${
                          descExpanded ? '' : 'line-clamp-4'
                        }`}
                      >
                        {descriptionSegments.map((seg, i) =>
                          seg.type === 'link' && seg.href ? (
                            <a
                              key={i}
                              href={seg.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sky-600 dark:text-sky-400 hover:underline"
                            >
                              {seg.value}
                            </a>
                          ) : (
                            <span key={i}>{seg.value}</span>
                          )
                        )}
                      </div>
                      {video.description.length > 220 && (
                        <button
                          type="button"
                          onClick={() => setDescExpanded((prev) => !prev)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-white hover:text-[#ff2e43] transition-colors pt-1"
                        >
                          {descExpanded ? (
                            <>
                              <span>Show less</span>
                              <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              <span>Show more</span>
                              <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      No description provided for this video.
                    </p>
                  )}
                </div>
              </div>
            ) : null}
          </div>

          {/* Up Next Sidebar (Strictly Long-Form Only) */}
          <aside className="xl:col-span-4 space-y-4">
            <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-slate-200 dark:border-white/[0.07]">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Up next
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {relatedExcluded > 0
                  ? `${relatedExcluded} Shorts filtered`
                  : 'Long-form only'}
              </span>
            </div>

            {relatedLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex gap-3">
                    <div className="w-40 aspect-video rounded-lg bg-slate-200 dark:bg-[#171a20] shrink-0 skeleton-shimmer" />
                    <div className="flex-1 space-y-2 py-1">
                      <div className="h-3.5 w-[90%] rounded bg-slate-200 dark:bg-[#171a20] skeleton-shimmer" />
                      <div className="h-3 w-[60%] rounded bg-slate-200 dark:bg-[#171a20] skeleton-shimmer" />
                    </div>
                  </div>
                ))}
              </div>
            ) : related.length > 0 ? (
              <div className="space-y-2.5">
                {related.map((item) => (
                  <VideoCard
                    key={item.id}
                    video={item}
                    layout="compact"
                    onOpenVideo={onOpenVideo}
                    onOpenChannel={onOpenChannel}
                  />
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                No additional long-form videos matched your filter from this channel.
              </p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
