import { AlertCircle, Check, Lock, ShieldCheck } from 'lucide-react';
import { BrandMark } from './BrandMark.tsx';
import { GoogleSignInButton } from './GoogleSignInButton.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export function SignedOutLanding({ onSignIn, isSigningIn, notice }: SignedOutLandingProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[#f8f9fa] dark:bg-[#0b0c0e] text-slate-900 dark:text-[#f2f4f7]">
      {/* Minimal single-row header */}
      <header className="w-full border-b border-slate-200/80 dark:border-white/[0.07]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
          <BrandMark />
          <div className="flex items-center gap-4">
            <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 hidden sm:block">
              Powered by YouTube Data API v3
            </span>
            <PWAInstallButton variant="header" />
          </div>
        </div>
      </header>

      {/* Main split hero */}
      <main className="flex-1 flex items-center">
        <div className="max-w-6xl mx-auto w-full px-5 sm:px-8 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-4">
              <p className="text-sm font-medium text-[#ff2e43] tracking-wide">
                Distraction-free video browsing
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-[1.08] text-slate-900 dark:text-white [text-wrap:balance]">
                All of YouTube you love, without Shorts.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Sign in with Google to view your YouTube subscriptions, search videos, and watch
                full-length uploads. Shorts are filtered out on the server before anything reaches
                your feed.
              </p>
            </div>

            <div className="space-y-4">
              <GoogleSignInButton
                onClick={onSignIn}
                disabled={isSigningIn}
                label={isSigningIn ? 'Connecting to Google…' : 'Sign in with Google'}
              />

              {notice && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 text-sm text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl px-4 py-3 max-w-lg"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  Read-only YouTube access
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Google passwords are never collected or stored
                </span>
              </div>
            </div>
          </div>

          {/* Crisp technical schematic of the API-level exclusion pipeline (no fake videos) */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white dark:bg-[#121418] border border-slate-200 dark:border-white/[0.08] p-6 sm:p-8 space-y-6">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  How Shorts are excluded
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Filtering runs on our backend before videos are returned to your browser.
                </p>
              </div>

              <ol className="space-y-4">
                {[
                  {
                    title: 'YouTube Data API v3 request',
                    desc: 'Fetches your subscriptions, channel uploads, and search results using your read-only Google session.',
                  },
                  {
                    title: 'Exact duration check',
                    desc: 'Inspects each video’s ISO duration from YouTube metadata. Strict mode removes every upload 3:00 or shorter.',
                  },
                  {
                    title: 'Tag & metadata screening',
                    desc: 'Strips items marked with #shorts, #ytshorts, or unstarted premiere placeholders before rendering.',
                  },
                  {
                    title: 'Long-form feed only',
                    desc: 'Home, Search, Subscriptions, Up Next, and Watch History only ever receive regular videos.',
                  },
                ].map((step, index) => (
                  <li key={step.title} className="flex gap-3.5">
                    <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-white/[0.07] text-slate-700 dark:text-slate-200 font-mono text-xs tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                      {index + 1}
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {step.title}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {step.desc}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="pt-4 border-t border-slate-200 dark:border-white/[0.07] grid grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300">
                {[
                  'No Shorts tab',
                  'No Shorts shelf',
                  'No Shorts feed',
                  'No Shorts recommendations',
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#ff2e43] shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet footer with Google API Services attribution */}
      <footer className="border-t border-slate-200/80 dark:border-white/[0.07] py-6">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Mine YouTube uses YouTube Data API v3 with your permission. Not affiliated
            with or endorsed by Google LLC or YouTube.
          </span>
          <a
            href="https://www.youtube.com/t/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-slate-900 dark:hover:text-slate-200 underline underline-offset-4 shrink-0"
          >
            YouTube Terms of Service
          </a>
        </div>
      </footer>
    </div>
  );
}
