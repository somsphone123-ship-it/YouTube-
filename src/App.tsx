import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Menu,
  Search,
  SlidersHorizontal,
  Moon,
  Sun,
  LogOut,
  Check,
  Loader2,
} from 'lucide-react';
import {
  FILTER_MODE_META,
  type FilterMode,
  type NavSection,
  type WatchHistoryEntry,
  type YouTubeChannel,
  type YouTubeVideo,
} from './types/youtube.ts';
import { googleSignIn, initAuth, logout } from './lib/auth.ts';
import { fetchSubscriptions } from './lib/api.ts';
import {
  clearWatchHistory,
  loadFilterMode,
  loadTheme,
  loadWatchHistory,
  removeWatchHistoryEntry,
  saveFilterMode,
  saveTheme,
  saveWatchHistoryEntry,
} from './lib/format.ts';
import { BrandMark } from './components/BrandMark.tsx';
import { SignedOutLanding } from './components/SignedOutLanding.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';
import { HomeView } from './components/HomeView.tsx';
import { SearchView } from './components/SearchView.tsx';
import { SubscriptionsView } from './components/SubscriptionsView.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { WatchView } from './components/WatchView.tsx';
import { Avatar } from './components/Avatar.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { OfflineBanner } from './components/OfflineBanner.tsx';

const FILTER_ORDER: FilterMode[] = ['strict', 'standard', 'medium', 'long'];

export default function App() {
  // Auth state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // UI preferences
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadTheme());
  const [filterMode, setFilterMode] = useState<FilterMode>(() => loadFilterMode());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  // Navigation state
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [headerSearchInput, setHeaderSearchInput] = useState('');
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<{ id: string; initial?: YouTubeVideo | null } | null>(null);

  // Shared Subscriptions state
  const [subscriptions, setSubscriptions] = useState<YouTubeChannel[]>([]);
  const [subsLoading, setSubsLoading] = useState(false);
  const [subsError, setSubsError] = useState<unknown>(null);
  const [subsNextPageToken, setSubsNextPageToken] = useState<string | undefined>(undefined);
  const [loadingMoreSubs, setLoadingMoreSubs] = useState(false);

  // Local Watch History state (scoped per Google UID)
  const [history, setHistory] = useState<WatchHistoryEntry[]>([]);

  const filterMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Apply theme class to document root
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0b0c0e' : '#f8f9fa');
    }
  }, [theme]);

  // Persist filter preference
  useEffect(() => {
    saveFilterMode(filterMode);
  }, [filterMode]);

  // Close menus on outside click / Escape
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setFilterMenuOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFilterMenuOpen(false);
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClick);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleClick);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  // Initialize auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  // Load UID-scoped watch history
  useEffect(() => {
    if (user?.uid) {
      setHistory(loadWatchHistory(user.uid));
    } else {
      setHistory([]);
    }
  }, [user?.uid]);

  // Fetch user's YouTube subscriptions once signed in
  const loadSubscriptions = useCallback(async (accessToken: string, signal?: AbortSignal) => {
    setSubsLoading(true);
    setSubsError(null);
    try {
      const res = await fetchSubscriptions(accessToken, undefined, signal);
      setSubscriptions(res.items);
      setSubsNextPageToken(res.nextPageToken);
    } catch (err) {
      if (signal?.aborted) return;
      setSubsError(err);
    } finally {
      if (!signal?.aborted) setSubsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!token || needsAuth) return;
    const controller = new AbortController();
    void loadSubscriptions(token, controller.signal);
    return () => controller.abort();
  }, [token, needsAuth, loadSubscriptions]);

  const handleLoadMoreSubs = async () => {
    if (!token || !subsNextPageToken || loadingMoreSubs) return;
    setLoadingMoreSubs(true);
    try {
      const res = await fetchSubscriptions(token, subsNextPageToken);
      setSubscriptions((prev) => {
        const seen = new Set(prev.map((c) => c.id));
        return [...prev, ...res.items.filter((c) => !seen.has(c.id))];
      });
      setSubsNextPageToken(res.nextPageToken);
    } catch (err) {
      setSubsError(err);
    } finally {
      setLoadingMoreSubs(false);
    }
  };

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('popup')
          ? 'Sign-in pop-up was blocked or closed. Please allow pop-ups and try again.'
          : 'Sign-in was cancelled or could not complete. Please try again.';
      setAuthNotice(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    setProfileMenuOpen(false);
    await logout();
    setSubscriptions([]);
    setSubsNextPageToken(undefined);
    setActiveVideo(null);
    setActiveChannelId(null);
    setActiveSection('home');
    setToken(null);
    setUser(null);
    setNeedsAuth(true);
  };

  const handleSelectSection = (section: NavSection) => {
    setActiveVideo(null);
    if (section !== 'subscriptions') {
      setActiveChannelId(null);
    } else if (activeSection === 'subscriptions') {
      setActiveChannelId(null);
    }
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenChannel = (channelId: string) => {
    setActiveVideo(null);
    setActiveChannelId(channelId);
    setActiveSection('subscriptions');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenVideo = (video: YouTubeVideo) => {
    setActiveVideo({ id: video.id, initial: video });
  };

  const handleVideoLoaded = useCallback(
    (verifiedVideo: YouTubeVideo) => {
      if (!user?.uid) return;
      const updated = saveWatchHistoryEntry(user.uid, verifiedVideo);
      setHistory(updated);
    },
    [user?.uid]
  );

  const handleRemoveHistory = (videoId: string) => {
    if (!user?.uid) return;
    setHistory(removeWatchHistoryEntry(user.uid, videoId));
  };

  const handleClearHistory = () => {
    if (!user?.uid) return;
    clearWatchHistory(user.uid);
    setHistory([]);
  };

  const handleHeaderSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = headerSearchInput.trim();
    if (!trimmed) {
      handleSelectSection('search');
      return;
    }
    setSearchQuery(trimmed);
    setActiveVideo(null);
    setActiveSection('search');
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8f9fa] dark:bg-[#0b0c0e] text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-3 text-sm">
          <Loader2 className="w-4 h-4 animate-spin text-[#ff2e43]" />
          <span>Checking Google session…</span>
        </div>
      </div>
    );
  }

  if (needsAuth || !token || !user) {
    return (
      <SignedOutLanding
        onSignIn={() => void handleLogin()}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f9fa] dark:bg-[#0b0c0e] text-slate-900 dark:text-[#f2f4f7]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 h-14 md:h-16 border-b border-slate-200/80 dark:border-white/[0.06] bg-[#f8f9fa]/95 dark:bg-[#0b0c0e]/95 backdrop-blur-md">
        <div className="h-full px-3.5 sm:px-5 flex items-center justify-between gap-4">
          {/* Zone 1: Menu + Single-line Brand */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label="Toggle navigation sidebar"
              className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.07] transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleSelectSection('home')}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2e43] rounded-lg"
            >
              <span className="hidden sm:inline-flex">
                <BrandMark />
              </span>
              <span className="inline-flex sm:hidden">
                <BrandMark compact />
              </span>
            </button>
          </div>

          {/* Zone 2: Centered Search Bar (tablet/desktop) */}
          <form
            onSubmit={handleHeaderSearchSubmit}
            className="hidden sm:flex flex-1 max-w-xl mx-auto"
          >
            <div className="relative w-full flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
              <input
                type="search"
                value={headerSearchInput}
                onChange={(e) => setHeaderSearchInput(e.target.value)}
                placeholder="Search regular videos…"
                aria-label="Search YouTube videos without Shorts"
                className="w-full h-10 pl-10 pr-4 rounded-full bg-white dark:bg-[#14161b] border border-slate-300/90 dark:border-white/[0.1] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#ff2e43] focus:border-transparent"
              />
            </div>
          </form>

          {/* Zone 3: Install + Filter Selector + Account Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:flex">
              <PWAInstallButton variant="header" />
            </div>
            <button
              type="button"
              onClick={() => handleSelectSection('search')}
              aria-label="Search"
              className="sm:hidden inline-flex items-center justify-center w-10 h-10 rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/[0.08]"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Shorts Filter Mode Menu */}
            <div className="relative" ref={filterMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setFilterMenuOpen((o) => !o);
                  setProfileMenuOpen(false);
                }}
                aria-expanded={filterMenuOpen}
                aria-label="Shorts filter mode"
                className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0 min-h-[40px] sm:min-h-[36px]"
              >
                <SlidersHorizontal className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span className="font-mono tabular-nums">{FILTER_MODE_META[filterMode].shortLabel}</span>
              </button>

              {filterMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white dark:bg-[#16191f] border border-slate-200 dark:border-white/[0.09] shadow-2xl p-2 z-50">
                  <div className="px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                    Server-side Shorts filter
                  </div>
                  <div className="space-y-0.5">
                    {FILTER_ORDER.map((mode) => {
                      const meta = FILTER_MODE_META[mode];
                      const selected = filterMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            setFilterMode(mode);
                            setFilterMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-start justify-between gap-2 ${
                            selected
                              ? 'bg-slate-100 dark:bg-white/[0.08]'
                              : 'hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="space-y-0.5">
                            <div className="text-sm font-medium text-slate-900 dark:text-white">
                              {meta.label}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
                              {meta.description}
                            </p>
                          </div>
                          {selected && <Check className="w-4 h-4 text-[#ff2e43] shrink-0 mt-0.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Profile & Theme Menu */}
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((o) => !o);
                  setFilterMenuOpen(false);
                }}
                aria-expanded={profileMenuOpen}
                aria-label="Account menu"
                className="rounded-full p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2e43] min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <Avatar
                  src={user.photoURL || undefined}
                  name={user.displayName || user.email || 'Account'}
                  size="sm"
                />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-[#16191f] border border-slate-200 dark:border-white/[0.09] shadow-2xl p-2 z-50">
                  <div className="flex items-center gap-3 px-3 py-2.5 border-b border-slate-200 dark:border-white/[0.07] mb-1.5">
                    <Avatar
                      src={user.photoURL || undefined}
                      name={user.displayName || user.email || 'Account'}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {user.displayName || 'Google Account'}
                      </div>
                      {user.email && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {user.email}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      {theme === 'dark' ? (
                        <Sun className="w-4 h-4 text-slate-400" />
                      ) : (
                        <Moon className="w-4 h-4 text-slate-500" />
                      )}
                      <span>Appearance</span>
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {theme === 'dark' ? 'Dark' : 'Light'}
                    </span>
                  </button>

                  <PWAInstallButton
                    variant="menu"
                    onAction={() => setProfileMenuOpen(false)}
                  />

                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Responsive Shell */}
      <div className="flex-1 flex min-w-0">
        <Sidebar
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
          subscriptions={subscriptions}
          activeChannelId={activeChannelId}
          onSelectChannel={handleOpenChannel}
          collapsed={sidebarCollapsed}
        />

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 md:pb-12">
          <div className="max-w-[1600px] mx-auto">
            {activeVideo ? (
              <WatchView
                videoId={activeVideo.id}
                initialVideo={activeVideo.initial}
                token={token}
                filterMode={filterMode}
                onBack={() => setActiveVideo(null)}
                onOpenVideo={handleOpenVideo}
                onOpenChannel={handleOpenChannel}
                onVideoLoaded={handleVideoLoaded}
                onReauth={() => void handleLogin()}
              />
            ) : activeSection === 'home' ? (
              <HomeView
                token={token}
                filterMode={filterMode}
                onOpenVideo={handleOpenVideo}
                onOpenChannel={handleOpenChannel}
                onReauth={() => void handleLogin()}
              />
            ) : activeSection === 'search' ? (
              <SearchView
                token={token}
                filterMode={filterMode}
                query={searchQuery}
                onQueryChange={(q) => {
                  setSearchQuery(q);
                  setHeaderSearchInput(q);
                }}
                onOpenVideo={handleOpenVideo}
                onOpenChannel={handleOpenChannel}
                onReauth={() => void handleLogin()}
              />
            ) : activeSection === 'subscriptions' ? (
              <SubscriptionsView
                token={token}
                filterMode={filterMode}
                subscriptions={subscriptions}
                subsLoading={subsLoading}
                subsError={subsError}
                subsNextPageToken={subsNextPageToken}
                loadingMoreSubs={loadingMoreSubs}
                onLoadMoreSubs={() => void handleLoadMoreSubs()}
                onRetrySubs={() => void loadSubscriptions(token)}
                activeChannelId={activeChannelId}
                onSelectChannel={setActiveChannelId}
                onOpenVideo={handleOpenVideo}
                onReauth={() => void handleLogin()}
              />
            ) : (
              <HistoryView
                entries={history}
                onOpenVideo={handleOpenVideo}
                onOpenChannel={handleOpenChannel}
                onRemoveEntry={handleRemoveHistory}
                onClearAll={handleClearHistory}
              />
            )}
          </div>
        </main>
      </div>

      <MobileBottomNav activeSection={activeSection} onSelectSection={handleSelectSection} />
      <OfflineBanner />
    </div>
  );
}
