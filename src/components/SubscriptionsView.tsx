import { useEffect, useState } from 'react';
import { ArrowLeft, Users } from 'lucide-react';
import type { FilterMode, YouTubeChannel, YouTubeVideo } from '../types/youtube.ts';
import { fetchChannelVideos, fetchSubscriptionsFeed } from '../lib/api.ts';
import { formatCompactNumber } from '../lib/format.ts';
import { Avatar } from './Avatar.tsx';
import { VideoCard } from './VideoCard.tsx';
import { ChannelGridSkeleton, VideoGridSkeleton } from './VideoSkeleton.tsx';
import { ErrorBanner } from './ErrorBanner.tsx';

interface SubscriptionsViewProps {
  token: string;
  filterMode: FilterMode;
  subscriptions: YouTubeChannel[];
  subsLoading: boolean;
  subsError: unknown;
  subsNextPageToken?: string;
  loadingMoreSubs: boolean;
  onLoadMoreSubs: () => void;
  onRetrySubs: () => void;
  activeChannelId: string | null;
  onSelectChannel: (channelId: string | null) => void;
  onOpenVideo: (video: YouTubeVideo) => void;
  onReauth: () => void;
}

export function SubscriptionsView({
  token,
  filterMode,
  subscriptions,
  subsLoading,
  subsError,
  subsNextPageToken,
  loadingMoreSubs,
  onLoadMoreSubs,
  onRetrySubs,
  activeChannelId,
  onSelectChannel,
  onOpenVideo,
  onReauth,
}: SubscriptionsViewProps) {
  const [subTab, setSubTab] = useState<'feed' | 'channels'>('feed');

  // Latest chronological feed state
  const [feedVideos, setFeedVideos] = useState<YouTubeVideo[]>([]);
  const [feedExcluded, setFeedExcluded] = useState(0);
  const [feedLoading, setFeedLoading] = useState(false);
  const [feedError, setFeedError] = useState<unknown>(null);

  // Selected channel detail state
  const [channelInfo, setChannelInfo] = useState<YouTubeChannel | null>(null);
  const [channelVideos, setChannelVideos] = useState<YouTubeVideo[]>([]);
  const [channelExcluded, setChannelExcluded] = useState(0);
  const [channelNextPage, setChannelNextPage] = useState<string | undefined>(undefined);
  const [channelLoading, setChannelLoading] = useState(false);
  const [channelLoadingMore, setChannelLoadingMore] = useState(false);
  const [channelError, setChannelError] = useState<unknown>(null);

  useEffect(() => {
    if (activeChannelId || subTab !== 'feed') return;
    const controller = new AbortController();
    setFeedLoading(true);
    setFeedError(null);

    fetchSubscriptionsFeed(token, filterMode, controller.signal)
      .then((res) => {
        setFeedVideos(res.items);
        setFeedExcluded(res.excludedCount);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setFeedError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setFeedLoading(false);
      });

    return () => controller.abort();
  }, [token, filterMode, subTab, activeChannelId]);

  useEffect(() => {
    if (!activeChannelId) {
      setChannelInfo(null);
      setChannelVideos([]);
      setChannelNextPage(undefined);
      setChannelError(null);
      return;
    }

    const controller = new AbortController();
    setChannelLoading(true);
    setChannelError(null);
    setChannelVideos([]);
    setChannelNextPage(undefined);

    fetchChannelVideos(token, activeChannelId, filterMode, undefined, controller.signal)
      .then((res) => {
        setChannelInfo(res.channel);
        setChannelVideos(res.items);
        setChannelExcluded(res.excludedCount);
        setChannelNextPage(res.nextPageToken);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setChannelError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setChannelLoading(false);
      });

    return () => controller.abort();
  }, [token, activeChannelId, filterMode]);

  const handleLoadMoreChannelVideos = async () => {
    if (!activeChannelId || !channelNextPage || channelLoadingMore) return;
    setChannelLoadingMore(true);
    try {
      const res = await fetchChannelVideos(token, activeChannelId, filterMode, channelNextPage);
      setChannelVideos((prev) => {
        const seen = new Set(prev.map((v) => v.id));
        return [...prev, ...res.items.filter((v) => !seen.has(v.id))];
      });
      setChannelExcluded((prev) => prev + res.excludedCount);
      setChannelNextPage(res.nextPageToken);
    } catch (err) {
      setChannelError(err);
    } finally {
      setChannelLoadingMore(false);
    }
  };

  // Channel Drill-down View
  if (activeChannelId) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => onSelectChannel(null)}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors min-h-[40px] px-2 -ml-2 rounded-lg hover:bg-slate-200/60 dark:hover:bg-white/[0.06]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All subscriptions</span>
        </button>

        {channelInfo && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-slate-200 dark:border-white/[0.07]">
            <Avatar src={channelInfo.thumbnail} name={channelInfo.title} size="lg" />
            <div className="min-w-0 space-y-1.5">
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white truncate">
                {channelInfo.title}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                {channelInfo.customUrl && <span>{channelInfo.customUrl}</span>}
                {channelInfo.subscriberCount !== undefined && (
                  <>
                    {channelInfo.customUrl && <span aria-hidden="true">·</span>}
                    <span>{formatCompactNumber(channelInfo.subscriberCount)} subscribers</span>
                  </>
                )}
                {channelInfo.videoCount !== undefined && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{formatCompactNumber(channelInfo.videoCount)} total uploads</span>
                  </>
                )}
                {channelExcluded > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{channelExcluded} Shorts excluded</span>
                  </>
                )}
              </div>
              {channelInfo.description && (
                <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2 max-w-3xl">
                  {channelInfo.description}
                </p>
              )}
            </div>
          </div>
        )}

        {channelLoading && <VideoGridSkeleton count={8} />}

        {!channelLoading && channelError != null && (
          <ErrorBanner error={channelError} onReauth={onReauth} />
        )}

        {!channelLoading && !channelError && channelVideos.length === 0 && (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-8">
            No regular long-form uploads matched your current duration filter for this channel.
          </p>
        )}

        {!channelLoading && !channelError && channelVideos.length > 0 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">
              {channelVideos.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  onOpenVideo={onOpenVideo}
                />
              ))}
            </div>
            {channelNextPage && (
              <div className="pt-6 flex justify-center">
                <button
                  type="button"
                  onClick={handleLoadMoreChannelVideos}
                  disabled={channelLoadingMore}
                  className="px-6 py-2.5 rounded-xl bg-slate-200/80 dark:bg-white/[0.07] hover:bg-slate-300/80 dark:hover:bg-white/[0.12] text-sm font-medium text-slate-900 dark:text-white transition-colors disabled:opacity-60 min-h-[44px]"
                >
                  {channelLoadingMore ? 'Loading more…' : 'Load more uploads'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Segmented View Switch */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/[0.07]">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Subscriptions
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {subscriptions.length > 0
              ? `${subscriptions.length} channels loaded${
                  subTab === 'feed' && feedExcluded > 0 ? ` · ${feedExcluded} Shorts excluded` : ''
                }`
              : 'Your followed YouTube channels, free of Shorts.'}
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-white/[0.06] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('feed')}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap min-h-[36px] ${
              subTab === 'feed'
                ? 'bg-white dark:bg-[#1e222a] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Latest Videos
          </button>
          <button
            type="button"
            onClick={() => setSubTab('channels')}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap min-h-[36px] ${
              subTab === 'channels'
                ? 'bg-white dark:bg-[#1e222a] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Channels
          </button>
        </div>
      </div>

      {subTab === 'feed' ? (
        <>
          {feedLoading && <VideoGridSkeleton count={8} />}
          {!feedLoading && feedError != null && (
            <ErrorBanner error={feedError} onRetry={() => setSubTab('channels')} onReauth={onReauth} />
          )}
          {!feedLoading && !feedError && feedVideos.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/[0.12] p-10 text-center space-y-2 max-w-xl mx-auto">
              <Users className="w-8 h-8 text-slate-400 mx-auto" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                No recent long-form uploads
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Subscribe to channels on YouTube or switch to All Channels to inspect individual
                creators.
              </p>
            </div>
          )}
          {!feedLoading && !feedError && feedVideos.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">
              {feedVideos.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  onOpenVideo={onOpenVideo}
                  onOpenChannel={(id) => onSelectChannel(id)}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          {subsLoading && subscriptions.length === 0 && <ChannelGridSkeleton count={12} />}
          {subsError != null && (
            <ErrorBanner error={subsError} onRetry={onRetrySubs} onReauth={onReauth} />
          )}
          {!subsLoading && !subsError && subscriptions.length === 0 && (
            <div className="py-12 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-400 mx-auto" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                No YouTube subscriptions found
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Subscriptions from your signed-in Google account will appear here.
              </p>
            </div>
          )}
          {subscriptions.length > 0 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {subscriptions.map((channel) => (
                  <button
                    key={channel.id}
                    type="button"
                    onClick={() => onSelectChannel(channel.id)}
                    className="flex items-center gap-3.5 p-4 rounded-xl bg-white dark:bg-[#121418] border border-slate-200 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/[0.15] hover:bg-slate-50 dark:hover:bg-[#171a20] transition-colors text-left min-h-[76px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2e43]"
                  >
                    <Avatar src={channel.thumbnail} name={channel.title} size="md" className="w-12 h-12" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {channel.title}
                      </div>
                      {channel.videoCount !== undefined && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {formatCompactNumber(channel.videoCount)} uploads
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
              {subsNextPageToken && (
                <div className="pt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={onLoadMoreSubs}
                    disabled={loadingMoreSubs}
                    className="px-6 py-2.5 rounded-xl bg-slate-200/80 dark:bg-white/[0.07] hover:bg-slate-300/80 dark:hover:bg-white/[0.12] text-sm font-medium text-slate-900 dark:text-white transition-colors disabled:opacity-60 min-h-[44px]"
                  >
                    {loadingMoreSubs ? 'Loading more…' : 'Load more channels'}
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
