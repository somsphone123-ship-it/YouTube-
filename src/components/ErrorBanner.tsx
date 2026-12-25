import { AlertTriangle, RefreshCw, LogIn } from 'lucide-react';
import { ApiError } from '../lib/api.ts';

interface ErrorBannerProps {
  error: unknown;
  onRetry?: () => void;
  onReauth?: () => void;
}

export function ErrorBanner({ error, onRetry, onReauth }: ErrorBannerProps) {
  const isApiError = error instanceof ApiError;
  const status = isApiError ? error.status : 0;
  const reason = isApiError ? error.reason : '';
  const rawMessage = error instanceof Error ? error.message : 'Something went wrong.';

  let title = 'Unable to load videos';
  let description = rawMessage;
  let showReauth = false;

  if (status === 401 || reason === 'authError' || reason === 'unauthorized') {
    title = 'Your Google session expired';
    description = 'Please sign in with Google again to continue loading your YouTube feeds.';
    showReauth = true;
  } else if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded') {
    title = 'YouTube API daily quota reached';
    description =
      'The YouTube Data API v3 quota limit has been reached for this project. Try again later or view your local Watch History.';
  } else if (reason === 'accessNotConfigured' || reason === 'youtubeApiDisabled') {
    title = 'YouTube Data API v3 needs to be enabled';
    description =
      'Enable the YouTube Data API v3 in the Google Cloud project linked to this app, then retry.';
  } else if (reason === 'subscriptionNotFound' || reason === 'channelNotFound') {
    title = 'No YouTube channel found';
    description =
      'This Google account does not have a YouTube channel yet, so subscriptions are unavailable.';
  } else if (reason === 'insufficientPermissions' || status === 403) {
    title = 'YouTube access restricted';
    description = rawMessage;
    showReauth = true;
  }

  return (
    <div
      role="alert"
      className="rounded-2xl bg-white dark:bg-[#14161b] border border-slate-200 dark:border-white/[0.08] p-6 max-w-2xl"
    >
      <div className="flex items-start gap-3.5">
        <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
        <div className="space-y-3 min-w-0 flex-1">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {title}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed break-words">
              {description}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {showReauth && onReauth && (
              <button
                type="button"
                onClick={onReauth}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#ff2e43] hover:bg-[#e52036] text-white text-sm font-medium transition-colors min-h-[40px]"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in again</span>
              </button>
            )}
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.12] text-slate-900 dark:text-white text-sm font-medium transition-colors min-h-[40px]"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Try again</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
