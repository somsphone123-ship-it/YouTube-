export function VideoGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="space-y-3">
          <div className="aspect-video w-full rounded-xl bg-slate-200 dark:bg-[#171a20] skeleton-shimmer" />
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-[#171a20] shrink-0 skeleton-shimmer" />
            <div className="flex-1 space-y-2 py-0.5">
              <div className="h-3.5 w-[92%] rounded bg-slate-200 dark:bg-[#171a20] skeleton-shimmer" />
              <div className="h-3.5 w-[68%] rounded bg-slate-200 dark:bg-[#171a20] skeleton-shimmer" />
              <div className="h-3 w-[48%] rounded bg-slate-200 dark:bg-[#171a20] skeleton-shimmer" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ChannelGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center gap-3.5 p-4 rounded-xl bg-white dark:bg-[#121418] border border-slate-200 dark:border-white/[0.06]"
        >
          <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-[#1c2027] shrink-0 skeleton-shimmer" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-[70%] rounded bg-slate-200 dark:bg-[#1c2027] skeleton-shimmer" />
            <div className="h-3 w-[45%] rounded bg-slate-200 dark:bg-[#1c2027] skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function VideoListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex flex-col sm:flex-row gap-4">
          <div className="sm:w-60 lg:w-64 aspect-video rounded-xl bg-slate-200 dark:bg-[#171a20] shrink-0 skeleton-shimmer" />
          <div className="flex-1 space-y-2.5 py-1">
            <div className="h-4 w-[80%] rounded bg-slate-200 dark:bg-[#171a20] skeleton-shimmer" />
            <div className="h-3 w-[40%] rounded bg-slate-200 dark:bg-[#171a20] skeleton-shimmer" />
            <div className="h-3 w-[65%] rounded bg-slate-200 dark:bg-[#171a20] skeleton-shimmer hidden sm:block" />
          </div>
        </div>
      ))}
    </div>
  );
}
