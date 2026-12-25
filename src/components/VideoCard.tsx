import { useState } from 'react';
import { Play, Trash2 } from 'lucide-react';
import type { YouTubeVideo } from '../types/youtube.ts';
import { formatRelativeTime, formatViewCount } from '../lib/format.ts';
import { Avatar } from './Avatar.tsx';

interface VideoCardProps {
  video: YouTubeVideo;
  onOpenVideo: (video: YouTubeVideo) => void;
  onOpenChannel?: (channelId: string) => void;
  layout?: 'grid' | 'compact' | 'row';
  watchedAt?: string;
  onRemove?: () => void;
}

export function VideoCard({
  video,
  onOpenVideo,
  onOpenChannel,
  layout = 'grid',
  watchedAt,
  onRemove,
}: VideoCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const handleChannelClick = (e: React.MouseEvent) => {
    if (!onOpenChannel || !video.channelId) return;
    e.stopPropagation();
    onOpenChannel(video.channelId);
  };

  const renderThumbnail = (extraClass = '') => (
    <div
      className={`relative aspect-video w-full overflow-hidden bg-slate-200 dark:bg-[#171a20] ${extraClass}`}
    >
      {video.thumbnail && !imgFailed ? (
        <img
          src={video.thumbnail}
          alt={video.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300 dark:from-[#191d24] dark:to-[#101216] text-slate-500 dark:text-slate-400 p-3">
          <Play className="w-6 h-6 opacity-60 mb-1" />
          <span className="text-xs line-clamp-1 text-center">{video.channelTitle}</span>
        </div>
      )}

      {/* Subtle hover scrim */}
      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors duration-200 pointer-events-none" />

      {/* Clean duration readout */}
      <div
        className={`absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md font-mono text-[11px] font-medium tabular-nums leading-tight tracking-tight ${
          video.isLive
            ? 'bg-[#ff2e43] text-white'
            : 'bg-black/80 text-white backdrop-blur-[2px]'
        }`}
      >
        {video.durationFormatted}
      </div>
    </div>
  );

  if (layout === 'compact') {
    return (
      <article
        role="button"
        tabIndex={0}
        onClick={() => onOpenVideo(video)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenVideo(video);
          }
        }}
        className="group flex gap-3 cursor-pointer rounded-xl p-1.5 -mx-1.5 hover:bg-slate-200/60 dark:hover:bg-white/[0.04] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2e43]"
      >
        <div className="w-40 shrink-0">{renderThumbnail('rounded-lg')}</div>
        <div className="min-w-0 flex-1 py-0.5">
          <h3 className="text-[13.5px] font-medium leading-snug text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-black dark:group-hover:text-white">
            {video.title}
          </h3>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
            <p className="truncate">{video.channelTitle}</p>
            <p className="tabular-nums">
              {video.isLive ? 'Streaming live' : formatViewCount(video.viewCount)}
              {video.publishedAt && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>{formatRelativeTime(video.publishedAt)}</span>
                </>
              )}
            </p>
          </div>
        </div>
      </article>
    );
  }

  if (layout === 'row') {
    return (
      <article
        role="button"
        tabIndex={0}
        onClick={() => onOpenVideo(video)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenVideo(video);
          }
        }}
        className="group flex flex-col sm:flex-row gap-4 cursor-pointer rounded-xl p-2 -mx-2 hover:bg-slate-200/60 dark:hover:bg-white/[0.04] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2e43]"
      >
        <div className="sm:w-60 lg:w-64 shrink-0">{renderThumbnail('rounded-xl')}</div>
        <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5 gap-2">
          <div>
            <h3 className="text-[15.5px] sm:text-base font-medium leading-snug text-slate-900 dark:text-slate-100 line-clamp-2">
              {video.title}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
              <button
                type="button"
                onClick={handleChannelClick}
                className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors font-medium text-slate-600 dark:text-slate-300"
              >
                {video.channelTitle}
              </button>
              <span aria-hidden="true">·</span>
              <span>{video.isLive ? 'Live' : formatViewCount(video.viewCount)}</span>
              {video.publishedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatRelativeTime(video.publishedAt)}</span>
                </>
              )}
              {watchedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Watched {formatRelativeTime(watchedAt)}</span>
                </>
              )}
            </div>
            {video.description && (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed hidden sm:block">
                {video.description}
              </p>
            )}
          </div>

          {onRemove && (
            <div className="flex items-center">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove();
                }}
                className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors py-1.5 px-2.5 -ml-2.5 rounded-lg hover:bg-rose-500/10 min-h-[36px]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          )}
        </div>
      </article>
    );
  }

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpenVideo(video)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenVideo(video);
        }
      }}
      className="group flex flex-col gap-3 cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2e43] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f8f9fa] dark:focus-visible:ring-offset-[#0b0c0e]"
    >
      {renderThumbnail('rounded-xl')}
      <div className="flex items-start gap-3 px-0.5">
        <button
          type="button"
          onClick={handleChannelClick}
          className="shrink-0 mt-0.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2e43]"
          aria-label={`View videos from ${video.channelTitle}`}
        >
          <Avatar src={video.channelAvatar} name={video.channelTitle} size="md" />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className="text-[14.5px] font-medium leading-[1.35] text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-black dark:group-hover:text-white transition-colors">
            {video.title}
          </h3>
          <div className="mt-1 text-[12.5px] leading-snug text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={handleChannelClick}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors truncate max-w-full block text-left"
            >
              {video.channelTitle}
            </button>
            <p className="tabular-nums mt-0.5">
              {video.isLive ? 'Streaming live' : formatViewCount(video.viewCount)}
              {video.publishedAt && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>{formatRelativeTime(video.publishedAt)}</span>
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}
