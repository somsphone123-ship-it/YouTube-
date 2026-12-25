import { useMemo, useState } from 'react';
import { History, Search, Trash2 } from 'lucide-react';
import type { WatchHistoryEntry, YouTubeVideo } from '../types/youtube.ts';
import { VideoCard } from './VideoCard.tsx';
import { ConfirmDialog } from './ConfirmDialog.tsx';

interface HistoryViewProps {
  entries: WatchHistoryEntry[];
  onOpenVideo: (video: YouTubeVideo) => void;
  onOpenChannel: (channelId: string) => void;
  onRemoveEntry: (videoId: string) => void;
  onClearAll: () => void;
}

export function HistoryView({
  entries,
  onOpenVideo,
  onOpenChannel,
  onRemoveEntry,
  onClearAll,
}: HistoryViewProps) {
  const [filterText, setFilterText] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (entry) =>
        entry.video.title.toLowerCase().includes(q) ||
        entry.video.channelTitle.toLowerCase().includes(q)
    );
  }, [entries, filterText]);

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/[0.07]">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Watch History
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Regular videos you watched in Mine YouTube, stored locally on this device.
          </p>
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors self-start sm:self-auto min-h-[40px]"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear history</span>
          </button>
        )}
      </div>

      {entries.length > 0 && (
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter watch history…"
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-white dark:bg-[#14161b] border border-slate-300 dark:border-white/[0.1] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#ff2e43]"
          />
        </div>
      )}

      {entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/[0.12] p-12 text-center space-y-2.5 max-w-xl mx-auto">
          <History className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Your watch history is empty
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            Videos you open here are saved privately in your browser. Note that the YouTube Data
            API v3 does not expose your account’s external YouTube.com watch history.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400 py-8">
          No watched videos match &ldquo;{filterText}&rdquo;.
        </p>
      ) : (
        <div className="space-y-4">
          {filtered.map((entry) => (
            <VideoCard
              key={entry.video.id}
              video={entry.video}
              layout="row"
              watchedAt={entry.watchedAt}
              onOpenVideo={onOpenVideo}
              onOpenChannel={onOpenChannel}
              onRemove={() => onRemoveEntry(entry.video.id)}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Clear Watch History?"
        description={`This will permanently remove all ${entries.length} recorded video${
          entries.length === 1 ? '' : 's'
        } from your local Watch History on this device.`}
        confirmLabel="Clear history"
        destructive
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          onClearAll();
        }}
      />
    </div>
  );
}
