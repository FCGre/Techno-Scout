import { useEffect, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import {
  Bookmark,
  ChevronDown,
  Code2,
  Globe,
  Home,
  Keyboard,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { FeedSource } from '../../shared/types.ts';
import { toFaNum } from '../utils/format.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { SourceLogo } from './SourceLogo.tsx';

export type NavSection = 'home' | 'ai' | 'programming' | 'sources' | 'saved';

interface NavViewProps {
  activeSection: NavSection;
  isDark: boolean;
  collapsed: boolean;
  mobileOpen: boolean;
  bookmarksCount: number;
  sources: FeedSource[];
  bySource: Record<string, number>;
  selectedSourceId: string | null;
  totalArticles: number;
  isRefreshing: boolean;
  dateLabel: string;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onSelectSection: (section: NavSection) => void;
  onFilterBySource: (sourceId: string) => void;
  onToggleTheme: () => void;
  onRefresh: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
}

const PRIMARY_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'صفحه نخست', icon: Home },
  { id: 'ai', label: 'هوش مصنوعی', icon: Sparkles },
  { id: 'programming', label: 'برنامه‌نویسی', icon: Code2 },
  { id: 'sources', label: 'منابع فارسی', icon: Globe },
  { id: 'saved', label: 'نشان‌شده‌ها', icon: Bookmark },
];

function PaneContent({
  activeSection,
  isDark,
  collapsed,
  bookmarksCount,
  sources,
  bySource,
  selectedSourceId,
  totalArticles,
  isRefreshing,
  dateLabel,
  onToggleCollapse,
  onCloseMobile,
  onSelectSection,
  onFilterBySource,
  onToggleTheme,
  onRefresh,
  onOpenSettings,
  onOpenShortcuts,
  isMobileDrawer,
}: NavViewProps & { isMobileDrawer?: boolean }) {
  const [sourcesOpen, setSourcesOpen] = useState(true);
  const showLabels = isMobileDrawer || !collapsed;

  return (
    <div className="flex flex-col h-full select-none">
      {/* WinUI 3 Pane Header: App Icon + Name + Hamburger Toggle */}
      <div className={`flex items-center h-14 px-2.5 shrink-0 ${showLabels ? 'justify-between gap-2' : 'justify-center'}`}>
        {showLabels && (
          <button
            type="button"
            onClick={() => {
              onSelectSection('home');
              if (isMobileDrawer) onCloseMobile();
            }}
            className="flex items-center gap-2.5 min-w-0 pr-1 cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-[7px] winui-accent-btn flex items-center justify-center shrink-0">
              <span className="font-display text-lg leading-none">
                د
              </span>
            </div>
            <div className="min-w-0 text-right">
              <div className="font-display text-[19px] leading-tight text-[#1A1A1A] dark:text-white group-hover:text-[#005FB8] dark:group-hover:text-[#60CDFF] transition-colors truncate">
                دیده‌بان فناوری
              </div>
              <div className="text-[11px] text-[#5C5C5C] dark:text-[#A8A8A8] leading-tight tabular-nums">
                {toFaNum(totalArticles)} خبر · {dateLabel}
              </div>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={isMobileDrawer ? onCloseMobile : onToggleCollapse}
          aria-label={isMobileDrawer ? 'بستن منو' : collapsed ? 'گسترش منوی ناوبری' : 'جمع کردن منوی ناوبری'}
          className="w-9 h-9 rounded-[5px] flex items-center justify-center text-[#1A1A1A] dark:text-[#E8E8E8] hover:bg-black/[0.045] dark:hover:bg-white/[0.075] active:bg-black/[0.07] dark:active:bg-white/[0.04] transition-colors cursor-pointer shrink-0"
        >
          {isMobileDrawer ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {/* Primary NavigationView Items */}
      <nav aria-label="ناوبری اصلی" className="px-2 pt-2 space-y-1 shrink-0">
        {PRIMARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id && !selectedSourceId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                if (isMobileDrawer) onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              title={!showLabels ? item.label : undefined}
              className={`relative w-full h-10 rounded-[6px] flex items-center transition-all cursor-pointer ${
                showLabels ? 'px-3 gap-3 justify-between' : 'justify-center px-0'
              } ${
                isActive
                  ? 'bg-white/95 dark:bg-white/[0.08] text-[#1A1A1A] dark:text-white font-semibold border border-black/[0.09] dark:border-white/[0.11]'
                  : 'text-[#3A3A3A] dark:text-[#D4D4D4] hover:bg-black/[0.04] dark:hover:bg-white/[0.055] border border-transparent font-normal'
              }`}
            >
              {/* Signature WinUI 3 3px Accent Selection Pill */}
              {isActive && (
                <m.span
                  layoutId={isMobileDrawer ? 'winui-nav-pill-mobile' : 'winui-nav-pill-desktop'}
                  transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                  className="absolute right-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-[#005FB8] dark:bg-[#60CDFF]"
                />
              )}

              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-[#005FB8] dark:text-[#60CDFF]' : ''
                  }`}
                  strokeWidth={isActive ? 2.1 : 1.7}
                  aria-hidden="true"
                />
                {showLabels && <span className="text-[13.5px] truncate">{item.label}</span>}
              </span>

              {showLabels && item.id === 'saved' && bookmarksCount > 0 && (
                <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-full bg-[#005FB8]/12 dark:bg-[#60CDFF]/18 text-[#005FB8] dark:text-[#60CDFF] font-semibold">
                  {toFaNum(bookmarksCount)}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Expandable Persian Sources Quick-List (zero scrollbar) */}
      {showLabels && (
        <div className="flex-1 min-h-0 flex flex-col mt-4 px-2">
          <div className="border-t border-black/[0.06] dark:border-white/[0.07] pt-3 mb-1">
            <button
              type="button"
              onClick={() => setSourcesOpen((v) => !v)}
              aria-expanded={sourcesOpen}
              className="w-full h-8 px-2.5 rounded-[4px] flex items-center justify-between text-[12px] font-semibold text-[#5C5C5C] dark:text-[#A8A8A8] hover:text-[#1A1A1A] dark:hover:text-white hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <span>رسانه‌های متصل ({toFaNum(sources.length)})</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${sourcesOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          <AnimatePresence initial={false}>
            {sourcesOpen && (
              <m.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-0.5 pb-2"
              >
                {sources.map((src) => {
                  const isActive = selectedSourceId === src.id;
                  const count = bySource[src.id] ?? 0;
                  return (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => {
                        onFilterBySource(src.id);
                        if (isMobileDrawer) onCloseMobile();
                      }}
                      className={`relative w-full h-8 px-3 rounded-[4px] flex items-center justify-between text-[12.5px] transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#005FB8]/10 dark:bg-[#60CDFF]/12 text-[#005FB8] dark:text-[#60CDFF] font-semibold'
                          : 'text-[#4A4A4A] dark:text-[#C4C4C4] hover:bg-black/[0.035] dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      {isActive && (
                        <span className="absolute right-0 top-1/2 -translate-y-1/2 w-[3px] h-3.5 rounded-full bg-[#005FB8] dark:bg-[#60CDFF]" />
                      )}
                      <span className="flex items-center gap-2 min-w-0">
                        <SourceLogo sourceId={src.id} name={src.name} size="xs" />
                        <span className="truncate">{src.name}</span>
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[#707070] dark:text-[#909090] shrink-0 mr-2">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </m.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {!showLabels && <div className="flex-1" />}

      {/* WinUI 3 Pane Footer Actions */}
      <div className="px-2 py-2.5 border-t border-black/[0.06] dark:border-white/[0.07] space-y-0.5 shrink-0">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          title="به‌روزرسانی خبرها"
          className={`w-full h-9 rounded-[5px] flex items-center text-[#3A3A3A] dark:text-[#D4D4D4] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] disabled:opacity-60 transition-colors cursor-pointer ${
            showLabels ? 'px-3 gap-3' : 'justify-center'
          }`}
        >
          <RefreshCw
            className={`w-4 h-4 shrink-0 text-[#005FB8] dark:text-[#60CDFF] ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {showLabels && (
            <span className="text-[13px]">{isRefreshing ? 'در حال دریافت...' : 'به‌روزرسانی فیدها'}</span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-pressed={isDark}
          title={isDark ? 'تم روشن' : 'تم تیره'}
          className={`w-full h-9 rounded-[5px] flex items-center text-[#3A3A3A] dark:text-[#D4D4D4] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer ${
            showLabels ? 'px-3 gap-3' : 'justify-center'
          }`}
        >
          {isDark ? (
            <Sun className="w-4 h-4 shrink-0 text-[#60CDFF]" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 shrink-0 text-[#005FB8]" aria-hidden="true" />
          )}
          {showLabels && (
            <span className="text-[13px]">{isDark ? 'حالت روشن' : 'حالت تیره'}</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenShortcuts();
            if (isMobileDrawer) onCloseMobile();
          }}
          title="کلیدهای میانبر (?)"
          className={`w-full h-9 rounded-[5px] flex items-center text-[#3A3A3A] dark:text-[#D4D4D4] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer ${
            showLabels ? 'px-3 gap-3' : 'justify-center'
          }`}
        >
          <Keyboard className="w-4 h-4 shrink-0 text-[#5C5C5C] dark:text-[#B4B4B4]" aria-hidden="true" />
          {showLabels && <span className="text-[13px]">میانبرهای کیبورد</span>}
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            if (isMobileDrawer) onCloseMobile();
          }}
          title="تنظیمات و پشتیبان‌گیری"
          className={`w-full h-9 rounded-[5px] flex items-center text-[#3A3A3A] dark:text-[#D4D4D4] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer ${
            showLabels ? 'px-3 gap-3' : 'justify-center'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0 text-[#5C5C5C] dark:text-[#B4B4B4]" aria-hidden="true" />
          {showLabels && <span className="text-[13px]">تنظیمات و خروجی</span>}
        </button>

        <div className={`pt-1 ${showLabels ? '' : 'flex justify-center'}`}>
          <PWAInstallButton compact={!showLabels} fullWidth={showLabels} />
        </div>
      </div>
    </div>
  );
}

export function NavigationView(props: NavViewProps) {
  return (
    <>
      {/* Desktop Fixed Right-Side WinUI 3 Navigation Pane (RTL) */}
      <aside
        className={`hidden lg:block fixed top-0 right-0 bottom-0 z-30 border-l border-black/[0.06] dark:border-white/[0.08] winui-sidebar transition-[width] duration-200 ease-out ${
          props.collapsed ? 'w-[60px]' : 'w-[252px]'
        }`}
      >
        <PaneContent {...props} />
      </aside>

      {/* Mobile Slide-over WinUI 3 Navigation Drawer */}
      <AnimatePresence>
        {props.mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="منوی ناوبری">
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={props.onCloseMobile}
              className="fixed inset-0 bg-black/45"
            />
            <m.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="fixed top-0 right-0 bottom-0 w-[276px] max-w-[85vw] winui-sidebar border-l border-black/[0.08] dark:border-white/[0.1]"
            >
              <PaneContent {...props} isMobileDrawer />
            </m.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

interface CommandBarProps {
  pageTitle: string;
  subtitle: string;
  searchInput: string;
  isDark: boolean;
  isRefreshing: boolean;
  showProgress?: boolean;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onSearchChange: (val: string) => void;
  onOpenMobileMenu: () => void;
  onToggleTheme: () => void;
  onRefresh: () => void;
}

export function TopCommandBar({
  pageTitle,
  subtitle,
  searchInput,
  isDark,
  isRefreshing,
  showProgress = true,
  searchInputRef,
  onSearchChange,
  onOpenMobileMenu,
  onToggleTheme,
  onRefresh,
}: CommandBarProps) {
  const [scrollPct, setScrollPct] = useState(0);

  useEffect(() => {
    if (!showProgress) {
      setScrollPct(0);
      return;
    }
    const onScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total <= 0) {
        setScrollPct(0);
        return;
      }
      setScrollPct(Math.min(100, Math.max(0, (window.scrollY / total) * 100)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [showProgress]);

  return (
    <header className="sticky top-0 z-20 winui-acrylic border-b border-black/[0.06] dark:border-white/[0.07]">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="باز کردن منو"
            className="lg:hidden w-9 h-9 rounded-[4px] flex items-center justify-center text-[#1A1A1A] dark:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <h1 className="font-display text-[21px] sm:text-[25px] leading-tight text-[#1A1A1A] dark:text-white truncate">
              {pageTitle}
            </h1>
            <p className="hidden sm:block text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8] truncate leading-tight">
              {subtitle}
            </p>
          </div>
        </div>

        {/* WinUI 3 AutoSuggestBox Search + Quick Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative w-36 xs:w-44 sm:w-64 md:w-72">
            <input
              ref={searchInputRef}
              type="search"
              value={searchInput}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="جست‌وجو در اخبار"
              placeholder="جست‌وجو... ( / )"
              className="winui-input w-full h-9 pr-8 pl-7 rounded-[4px] text-[12.5px] sm:text-[13px] text-[#1A1A1A] dark:text-white placeholder:text-[#707070] dark:placeholder:text-[#9E9E9E]"
            />
            <Search
              className="w-3.5 h-3.5 text-[#5C5C5C] dark:text-[#A8A8A8] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="پاک کردن جست‌وجو"
                className="absolute left-1.5 top-1/2 -translate-y-1/2 p-1 rounded-[4px] text-[#5C5C5C] dark:text-[#A8A8A8] hover:text-[#1A1A1A] dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="به‌روزرسانی خبرها"
            className="winui-control h-9 px-3 rounded-[4px] inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#1A1A1A] dark:text-white disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#005FB8] dark:text-[#60CDFF] ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden md:inline">{isRefreshing ? 'در حال دریافت' : 'به‌روزرسانی'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'تغییر به تم روشن' : 'تغییر به تم تیره'}
            className="lg:hidden winui-control w-9 h-9 rounded-[4px] inline-flex items-center justify-center text-[#1A1A1A] dark:text-white cursor-pointer shrink-0"
          >
            {isDark ? <Sun className="w-4 h-4 text-[#60CDFF]" /> : <Moon className="w-4 h-4 text-[#005FB8]" />}
          </button>
        </div>
      </div>

      {/* Razor-thin WinUI 3 Accent Reading Progress Line (hidden on Home) */}
      {showProgress && (
        <div aria-hidden="true" className="h-[2px] w-full bg-transparent">
          <div
            className="h-full bg-[#005FB8] dark:bg-[#60CDFF] transition-[width] duration-100 rounded-l-full"
            style={{ width: `${scrollPct}%` }}
          />
        </div>
      )}
    </header>
  );
}
