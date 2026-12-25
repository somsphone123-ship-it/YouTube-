import { Home, Search, Users, History } from 'lucide-react';
import type { NavSection, YouTubeChannel } from '../types/youtube.ts';
import { Avatar } from './Avatar.tsx';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  subscriptions: YouTubeChannel[];
  activeChannelId: string | null;
  onSelectChannel: (channelId: string) => void;
  collapsed: boolean;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'subscriptions', label: 'Subscriptions', icon: Users },
  { id: 'history', label: 'Watch History', icon: History },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  subscriptions,
  activeChannelId,
  onSelectChannel,
  collapsed,
}: SidebarProps) {
  return (
    <aside
      aria-label="Primary navigation"
      className={`hidden md:flex flex-col shrink-0 sticky top-16 h-[calc(100vh-4rem)] border-r border-slate-200/80 dark:border-white/[0.06] bg-[#f8f9fa] dark:bg-[#0b0c0e] transition-all duration-200 ${
        collapsed ? 'w-[76px]' : 'w-[240px]'
      }`}
    >
      <nav className="p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id && !(item.id === 'subscriptions' && activeChannelId);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center ${
                collapsed ? 'justify-center px-0' : 'gap-3.5 px-3.5'
              } h-10 rounded-xl text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2e43] ${
                isActive
                  ? 'bg-slate-200/80 dark:bg-white/[0.09] text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon
                className={`w-[18px] h-[18px] shrink-0 ${
                  isActive ? 'text-[#ff2e43]' : ''
                }`}
                strokeWidth={isActive ? 2.25 : 1.85}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {!collapsed && subscriptions.length > 0 && (
        <div className="flex-1 min-h-0 flex flex-col mt-2 pt-4 border-t border-slate-200/80 dark:border-white/[0.06]">
          <div className="px-6 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Subscriptions
          </div>
          <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-0.5">
            {subscriptions.slice(0, 18).map((channel) => {
              const isSelected = activeSection === 'subscriptions' && activeChannelId === channel.id;
              return (
                <button
                  key={channel.id}
                  type="button"
                  onClick={() => onSelectChannel(channel.id)}
                  className={`w-full flex items-center gap-3 px-3 h-9 rounded-lg text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff2e43] ${
                    isSelected
                      ? 'bg-slate-200/80 dark:bg-white/[0.09] text-slate-900 dark:text-white font-medium'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Avatar src={channel.thumbnail} name={channel.title} size="xs" />
                  <span className="truncate">{channel.title}</span>
                </button>
              );
            })}
            {subscriptions.length > 18 && (
              <button
                type="button"
                onClick={() => onSelectSection('subscriptions')}
                className="w-full text-left px-3 py-2 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
              >
                Show all {subscriptions.length} channels
              </button>
            )}
          </div>
        </div>
      )}

      {!collapsed && (
        <div className="mt-auto p-4 border-t border-slate-200/80 dark:border-white/[0.06] text-[11px] leading-relaxed text-slate-500 dark:text-slate-500">
          <p>Shorts excluded via YouTube Data API filtering.</p>
          <a
            href="https://www.youtube.com/t/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block mt-1 hover:text-slate-800 dark:hover:text-slate-300 underline underline-offset-2"
          >
            YouTube Terms
          </a>
        </div>
      )}
    </aside>
  );
}
