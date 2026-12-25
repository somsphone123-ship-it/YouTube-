import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu';
  onAction?: () => void;
}

export function PWAInstallButton({ variant = 'header', onAction }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide completely when already running as an installed app
  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onAction?.();
      return;
    }
    setShowGuide(true);
  };

  // In the header bar, show compact button when directly installable or on iOS
  if (variant === 'header' && !isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#ff2e43] hover:bg-[#e52036] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2e43] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f8f9fa] dark:focus-visible:ring-offset-[#0b0c0e]"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
        >
          <Download className="w-4 h-4 text-slate-400" />
          <span>Install app</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#16191f] border border-slate-200 dark:border-white/[0.09] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2
                id="install-guide-title"
                className="font-display text-lg font-semibold text-slate-900 dark:text-white"
              >
                {isIOS ? 'Install on iPhone or iPad' : 'Install Mine YouTube'}
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close"
                className="p-1 -m-1 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs text-slate-400 mt-0.5">1.</span>
                  <span>
                    Tap the{' '}
                    <span className="inline-flex items-center gap-1 font-medium text-slate-900 dark:text-white">
                      <Share className="w-3.5 h-3.5" /> Share
                    </span>{' '}
                    button in Safari’s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs text-slate-400 mt-0.5">2.</span>
                  <span>
                    Scroll down and select{' '}
                    <strong className="text-slate-900 dark:text-white">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs text-slate-400 mt-0.5">3.</span>
                  <span>
                    Tap <strong className="text-slate-900 dark:text-white">Add</strong> to launch Mine
                    YouTube full-screen like a native app.
                  </span>
                </li>
              </ol>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Open this page in Chrome, Edge, or your Android browser, then choose{' '}
                <strong className="text-slate-900 dark:text-white">Install app</strong> or{' '}
                <strong className="text-slate-900 dark:text-white">Add to Home screen</strong> from
                your browser menu to run Mine YouTube in its own window.
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                setShowGuide(false);
                onAction?.();
              }}
              className="w-full h-10 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-[#0b0c0e] text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
