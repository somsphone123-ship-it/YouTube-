import { Home, Search, Users, History } from 'lucide-react';
import type { NavSection } from '../types/youtube.ts';

interface MobileBottomNavProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
}

const ITEMS: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'subscriptions', label: 'Subs', icon: Users },
  { id: 'history', label: 'History', icon: History },
];

export function MobileBottomNav({ activeSection, onSelectSection }: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 dark:border-white/[0.08] bg-[#f8f9fa]/95 dark:bg-[#0b0c0e]/95 backdrop-blur-md pb-safe"
    >
      <div className="grid grid-cols-4 h-14">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#ff2e43] ${
                isActive
                  ? 'text-[#ff2e43]'
                  : 'text-slate-600 dark:text-slate-400 active:text-slate-900 dark:active:text-white'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={isActive ? 2.3 : 1.8} />
              <span className="text-[10.5px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
