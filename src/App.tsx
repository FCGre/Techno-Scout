/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ArrowDown, ArrowUp, Bookmark, BookOpen, RefreshCw, X } from 'lucide-react';
import type {
  Article,
  CategoryId,
  FeedSource,
  NewsPageResponse,
  NewsStats,
  RefreshResponse,
} from '../shared/types.ts';
import { NavigationView, TopCommandBar, type NavSection } from './components/Header.tsx';
import { EditorialImage } from './components/EditorialImage.tsx';
import { SourceLogo } from './components/SourceLogo.tsx';
import { ArticleReader } from './components/ArticleReader.tsx';
import { SourcesView } from './components/SourcesView.tsx';

const BOOKMARKS_KEY = 'didebantech_bookmarks_v2';
const THEME_KEY = 'didebantech_theme_v2';
const PAGE_SIZE = 18;

const DEFAULT_CATEGORIES: Array<{ id: CategoryId; label: string }> = [
  { id: 'all', label: 'همه' },
  { id: 'ai', label: 'هوش مصنوعی' },
  { id: 'programming', label: 'برنامه‌نویسی' },
  { id: 'hardware', label: 'سخت‌افزار' },
  { id: 'cybersecurity', label: 'امنیت سایبری' },
  { id: 'cloud', label: 'ابری و آی‌تی' },
];

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
function toFaNum(num: number): string {
  return String(num).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export default function App() {
  const [navSection, setNavSection] = useState<NavSection>('home');
  const [paneCollapsed, setPaneCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [articles, setArticles] = useState<Article[]>([]);
  const [sources, setSources] = useState<FeedSource[]>([]);
  const [categories, setCategories] = useState<Array<{ id: CategoryId; label: string }>>(DEFAULT_CATEGORIES);
  const [stats, setStats] = useState<NewsStats>({
    totalAll: 0,
    liveCount: 0,
    sourcesOnline: 0,
    byCategory: { ai: 0, programming: 0, hardware: 0, cybersecurity: 0, cloud: 0 },
    bySource: {},
  });
  const [updatedAtJalali, setUpdatedAtJalali] = useState('۳۰ آذر ۱۴۰۵');

  const [totalFiltered, setTotalFiltered] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState<CategoryId>('all');
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const requestSeqRef = useRef(0);

  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(BOOKMARKS_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
    } catch {
      // Ignore storage errors
    }
  }, [bookmarks]);

  // Quick "/" keyboard shortcut to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(searchInput.trim()), 260);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 520);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const showNotice = useCallback((text: string) => {
    setNotice(text);
    window.setTimeout(() => {
      setNotice((prev) => (prev === text ? null : prev));
    }, 3200);
  }, []);

  const fetchNewsPage = useCallback(
    async (opts: { offset: number; append: boolean; silent?: boolean }) => {
      const reqId = ++requestSeqRef.current;
      if (opts.append) setLoadingMore(true);
      else if (!opts.silent) setLoadingInitial(true);
      if (!opts.append) setError(null);

      try {
        const params = new URLSearchParams();
        params.set('offset', String(opts.offset));
        params.set('limit', String(PAGE_SIZE));
        if (navSection !== 'saved' && category !== 'all') {
          params.set('category', category);
        }
        if (selectedSourceId) params.set('source', selectedSourceId);
        if (debouncedQuery) params.set('q', debouncedQuery);
        if (navSection === 'saved') {
          params.set('ids', bookmarks.join(','));
        }

        const res = await fetch(`/api/news?${params.toString()}`);
        if (!res.ok) throw new Error('دریافت فهرست اخبار ناموفق بود');
        const data = (await res.json()) as NewsPageResponse;

        if (reqId !== requestSeqRef.current) return;

        setSources(data.feedSources);
        setCategories(data.categories);
        setStats(data.stats);
        setUpdatedAtJalali(data.updatedAtJalali);
        setTotalFiltered(data.total);
        setHasMore(data.hasMore);
        setNextOffset(data.nextOffset);

        if (opts.append) {
          setArticles((prev) => {
            const seen = new Set(prev.map((a) => a.id));
            const uniqueNew = data.articles.filter((a) => !seen.has(a.id));
            return [...prev, ...uniqueNew];
          });
        } else {
          setArticles(data.articles);
        }
      } catch (err) {
        if (reqId !== requestSeqRef.current) return;
        if (!opts.append) {
          setError(err instanceof Error ? err.message : 'خطا در اتصال به سرور');
        } else {
          showNotice('بارگذاری خبرهای قدیمی‌تر ناموفق بود؛ دوباره تلاش کنید.');
        }
      } finally {
        if (reqId === requestSeqRef.current) {
          setLoadingInitial(false);
          setLoadingMore(false);
        }
      }
    },
    [navSection, category, selectedSourceId, debouncedQuery, bookmarks, showNotice]
  );

  useEffect(() => {
    if (navSection === 'sources') return;
    if (navSection === 'saved' && bookmarks.length === 0) {
      setArticles([]);
      setTotalFiltered(0);
      setHasMore(false);
      setNextOffset(null);
      setLoadingInitial(false);
      return;
    }
    void fetchNewsPage({ offset: 0, append: false });
  }, [navSection, category, selectedSourceId, debouncedQuery, fetchNewsPage, bookmarks.length]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (navSection === 'home' && category === 'all' && !selectedSourceId && !debouncedQuery && articles.length <= PAGE_SIZE) {
        void fetchNewsPage({ offset: 0, append: false, silent: true });
      }
    }, 5500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoadMore = useCallback(() => {
    if (loadingInitial || loadingMore || !hasMore || nextOffset === null) return;
    void fetchNewsPage({ offset: nextOffset, append: true });
  }, [loadingInitial, loadingMore, hasMore, nextOffset, fetchNewsPage]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || loadingInitial || loadingMore || navSection === 'sources') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          handleLoadMore();
        }
      },
      { rootMargin: '460px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadingInitial, loadingMore, navSection, handleLoadMore]);

  const handleRefreshFeeds = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const res = await fetch('/api/feeds/refresh', { method: 'POST' });
      if (!res.ok) throw new Error('به‌روزرسانی انجام نشد');
      const data = (await res.json()) as RefreshResponse;
      await fetchNewsPage({ offset: 0, append: false, silent: true });
      if (data.sourcesSucceeded > 0) {
        showNotice(`${toFaNum(data.totalLiveCount)} خبر زنده از ${toFaNum(data.sourcesSucceeded)} منبع فارسی در دسترس است.`);
      } else {
        showNotice('اتصال به فیدهای خارجی موقتاً برقرار نشد؛ آرشیو فارسی نمایش داده می‌شود.');
      }
    } catch {
      showNotice('خطا در همگام‌سازی؛ آرشیو فارسی در دسترس است.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleToggleBookmark = (id: string) => {
    setBookmarks((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [id, ...prev];
      showNotice(exists ? 'از نشان‌شده‌ها حذف شد.' : 'در نشان‌شده‌ها ذخیره شد.');
      return next;
    });
  };

  const handleSelectNav = (section: NavSection) => {
    setNavSection(section);
    setSelectedSourceId(null);
    if (section === 'home') setCategory('all');
    else if (section === 'ai') setCategory('ai');
    else if (section === 'programming') setCategory('programming');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFilterBySource = (sourceId: string) => {
    setSelectedSourceId(sourceId);
    setCategory('all');
    setNavSection('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeSourceName = useMemo(
    () => sources.find((s) => s.id === selectedSourceId)?.name ?? null,
    [sources, selectedSourceId]
  );

  const selectedArticleIndex = useMemo(() => {
    if (!selectedArticle) return -1;
    return articles.findIndex((a) => a.id === selectedArticle.id);
  }, [articles, selectedArticle]);

  const isFrontPage =
    navSection === 'home' &&
    category === 'all' &&
    !selectedSourceId &&
    debouncedQuery === '' &&
    articles.length >= 10;

  const leadArticle = isFrontPage ? articles[0] : null;
  const briefsRail = isFrontPage ? articles.slice(1, 6) : [];
  const spotlightTrio = isFrontPage ? articles.slice(6, 9) : [];
  const archiveArticles = isFrontPage ? articles.slice(9) : articles;

  const categoryBreakdown = useMemo(() => {
    const items = categories.filter((c) => c.id !== 'all') as Array<{
      id: Exclude<CategoryId, 'all'>;
      label: string;
    }>;
    const sum = items.reduce((acc, c) => acc + (stats.byCategory[c.id] ?? 0), 0) || 1;
    return items.map((c) => ({
      ...c,
      count: stats.byCategory[c.id] ?? 0,
      pct: Math.round(((stats.byCategory[c.id] ?? 0) / sum) * 100),
    }));
  }, [categories, stats.byCategory]);

  const pageTitle = activeSourceName
    ? activeSourceName
    : navSection === 'sources'
    ? 'منابع فارسی'
    : navSection === 'saved'
    ? 'نشان‌شده‌ها'
    : navSection === 'ai'
    ? 'هوش مصنوعی'
    : navSection === 'programming'
    ? 'برنامه‌نویسی'
    : 'دیده‌بان فناوری';

  const pageSubtitle = activeSourceName
    ? `آرشیو زنده و پیوسته از ${activeSourceName}`
    : navSection === 'sources'
    ? `${toFaNum(sources.length)} مرجع رسمی فناوری فارسی`
    : navSection === 'saved'
    ? `${toFaNum(bookmarks.length)} مقاله ذخیره‌شده برای مطالعه`
    : `خبرخوان زنده فارسی · ${updatedAtJalali} · ${toFaNum(stats.totalAll || totalFiltered)} خبر`;

  const isFeedView = navSection !== 'sources';

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen winui-mica text-[#1A1A1A] dark:text-white transition-colors duration-200">
        {/* Authentic WinUI 3 Collapsible NavigationView Pane */}
        <NavigationView
          activeSection={navSection}
          isDark={isDark}
          collapsed={paneCollapsed}
          mobileOpen={mobileMenuOpen}
          bookmarksCount={bookmarks.length}
          sources={sources}
          bySource={stats.bySource}
          selectedSourceId={selectedSourceId}
          totalArticles={stats.totalAll || totalFiltered}
          isRefreshing={isRefreshing}
          dateLabel={updatedAtJalali}
          onToggleCollapse={() => setPaneCollapsed((c) => !c)}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onSelectSection={handleSelectNav}
          onFilterBySource={handleFilterBySource}
          onToggleTheme={() => setIsDark((d) => !d)}
          onRefresh={() => void handleRefreshFeeds()}
        />

        {/* Main Content Frame offset by Right NavigationView width on desktop (RTL) */}
        <div
          className={`min-h-screen flex flex-col transition-[padding-right] duration-200 ease-out ${
            paneCollapsed ? 'lg:pr-[60px]' : 'lg:pr-[252px]'
          }`}
        >
          <TopCommandBar
            pageTitle={pageTitle}
            subtitle={pageSubtitle}
            searchInput={searchInput}
            isDark={isDark}
            isRefreshing={isRefreshing}
            searchInputRef={searchInputRef}
            onSearchChange={setSearchInput}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onToggleTheme={() => setIsDark((d) => !d)}
            onRefresh={() => void handleRefreshFeeds()}
          />

          <main id="main-content" className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
            {isFeedView && (
              <>
                {/* WinUI 3 SelectorBar / Pivot Category Filter Row (ZERO scrollbar!) */}
                {navSection !== 'saved' && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      role="tablist"
                      aria-label="دسته‌بندی اخبار"
                      className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 max-w-full"
                    >
                      {categories.map((cat) => {
                        const active = category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            role="tab"
                            aria-selected={active}
                            type="button"
                            onClick={() => {
                              setCategory(cat.id);
                              if (cat.id === 'ai') setNavSection('ai');
                              else if (cat.id === 'programming') setNavSection('programming');
                              else setNavSection('home');
                            }}
                            className={`relative px-3.5 h-9 rounded-[5px] text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                              active
                                ? 'font-semibold text-[#1A1A1A] dark:text-white bg-white/95 dark:bg-white/[0.08] border border-black/[0.09] dark:border-white/[0.11]'
                                : 'font-normal text-[#5C5C5C] dark:text-[#B4B4B4] hover:text-[#1A1A1A] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05] border border-transparent'
                            }`}
                          >
                            {cat.label}
                            {active && (
                              <motion.span
                                layoutId="winui-selector-pill"
                                transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                                className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-5 h-[3px] rounded-full bg-[#005FB8] dark:bg-[#60CDFF]"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {activeSourceName && (
                      <button
                        type="button"
                        onClick={() => setSelectedSourceId(null)}
                        className="winui-control inline-flex items-center gap-1.5 h-8 px-3 rounded-[4px] text-[12px] font-semibold text-[#005FB8] dark:text-[#60CDFF] cursor-pointer whitespace-nowrap"
                      >
                        <span>فیلتر: {activeSourceName}</span>
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}

                {/* Loading Skeleton (WinUI 3 Cards) */}
                {loadingInitial && (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                    <div className="xl:col-span-8 winui-card rounded-[8px] overflow-hidden">
                      <div className="aspect-[16/9] bg-black/[0.05] dark:bg-white/[0.06] animate-pulse" />
                      <div className="p-6 space-y-3">
                        <div className="h-8 w-4/5 rounded-[4px] bg-black/[0.05] dark:bg-white/[0.06] animate-pulse" />
                        <div className="h-4 w-full rounded-[4px] bg-black/[0.04] dark:bg-white/[0.05] animate-pulse" />
                      </div>
                    </div>
                    <div className="xl:col-span-4 winui-card rounded-[10px] p-4 space-y-2.5">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="h-[92px] rounded-[8px] bg-black/[0.04] dark:bg-white/[0.05] animate-pulse" />
                      ))}
                    </div>
                  </div>
                )}

                {/* Error State */}
                {!loadingInitial && error && (
                  <div className="winui-card rounded-[10px] p-12 text-center space-y-4">
                    <p className="text-sm font-semibold text-[#005FB8] dark:text-[#60CDFF]">{error}</p>
                    <button
                      type="button"
                      onClick={() => void fetchNewsPage({ offset: 0, append: false })}
                      className="winui-accent-btn px-5 py-2 text-[13px] font-semibold rounded-[5px] cursor-pointer"
                    >
                      تلاش دوباره
                    </button>
                  </div>
                )}

                {/* Empty State */}
                {!loadingInitial && !error && articles.length === 0 && (
                  <div className="winui-card rounded-[10px] p-14 text-center space-y-3">
                    <h2 className="font-display text-2xl sm:text-3xl text-[#1A1A1A] dark:text-white">
                      {navSection === 'saved'
                        ? 'هنوز خبری نشان‌گذاری نشده است'
                        : 'مطلبی با این فیلتر پیدا نشد'}
                    </h2>
                    <p className="text-[13.5px] text-[#5C5C5C] dark:text-[#B4B4B4] max-w-md mx-auto">
                      {navSection === 'saved'
                        ? 'آیکون نشانک روی هر خبر را بزنید تا برای مطالعه بعدی نگهداری شود.'
                        : 'فیلتر منبع، دسته‌بندی یا عبارت جست‌وجو را تغییر دهید.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        setCategory('all');
                        setSelectedSourceId(null);
                        setNavSection('home');
                      }}
                      className="winui-accent-btn mt-2 px-5 py-2 rounded-[5px] text-[12.5px] font-semibold cursor-pointer"
                    >
                      بازگشت به همه اخبار فارسی
                    </button>
                  </div>
                )}

                {/* Populated WinUI 3 Fluent 2 News Feed */}
                {!loadingInitial && !error && articles.length > 0 && (
                  <>
                    {/* SECTION 1: Hero Lead Card + Elevated Hot Briefs Card with Thumbnails */}
                    {isFrontPage && leadArticle && (
                      <section aria-label="تیتر نخست و سرخط‌های داغ" className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                        {/* Lead Story Card (8 cols) */}
                        <motion.article
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                          className="xl:col-span-8 winui-card winui-card-interactive rounded-[10px] overflow-hidden flex flex-col"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedArticle(leadArticle)}
                            className="group text-right w-full flex-1 flex flex-col cursor-pointer"
                          >
                            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0F172A]">
                              <EditorialImage
                                src={leadArticle.imageUrl}
                                alt={leadArticle.title}
                                fallbackTitle={leadArticle.title}
                                eager
                                className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent pointer-events-none" />
                              <div className="absolute top-3.5 right-3.5 flex items-center gap-2">
                                <span className="winui-glass-badge px-3 py-1 rounded-full text-[11.5px] font-semibold">
                                  {leadArticle.categoryLabel}
                                </span>
                                <span className="winui-glass-badge px-2.5 py-1 rounded-full text-[11px] font-medium">
                                  تیتر نخست
                                </span>
                              </div>
                            </div>

                            <div className="p-5 sm:p-6 flex-1 flex flex-col">
                              <div className="flex flex-wrap items-center gap-2 text-[12px] mb-2.5 text-[#5C5C5C] dark:text-[#B4B4B4]">
                                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1A1A1A] dark:text-white">
                                  {leadArticle.sourceId && (
                                    <SourceLogo
                                      sourceId={leadArticle.sourceId}
                                      name={leadArticle.source}
                                      size="sm"
                                    />
                                  )}
                                  <span>{leadArticle.source}</span>
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{leadArticle.jalaliDate}</span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{toFaNum(leadArticle.readTimeMinutes)} دقیقه مطالعه</span>
                              </div>

                              <h2 className="font-display text-[clamp(1.65rem,3vw,2.6rem)] leading-[1.24] text-[#1A1A1A] dark:text-white group-hover:text-[#005FB8] dark:group-hover:text-[#60CDFF] transition-colors mb-3">
                                {leadArticle.title}
                              </h2>

                              <p className="text-[13.5px] sm:text-[14.5px] leading-[1.9] text-[#4A4A4A] dark:text-[#C8C8C8] line-clamp-3">
                                {leadArticle.summary}
                              </p>
                            </div>
                          </button>

                          <div className="px-5 sm:px-6 py-3.5 border-t border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => setSelectedArticle(leadArticle)}
                              className="winui-accent-btn inline-flex items-center gap-2 px-4 py-2 rounded-[5px] text-[12.5px] font-semibold cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>مطالعه کامل</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleBookmark(leadArticle.id)}
                              aria-pressed={bookmarks.includes(leadArticle.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-[12px] font-medium cursor-pointer transition-colors ${
                                bookmarks.includes(leadArticle.id)
                                  ? 'bg-[#005FB8]/12 dark:bg-[#60CDFF]/16 text-[#005FB8] dark:text-[#60CDFF]'
                                  : 'winui-control text-[#1A1A1A] dark:text-white'
                              }`}
                            >
                              <Bookmark
                                className="w-3.5 h-3.5"
                                fill={bookmarks.includes(leadArticle.id) ? 'currentColor' : 'none'}
                                aria-hidden="true"
                              />
                              <span>{bookmarks.includes(leadArticle.id) ? 'نشان‌شده' : 'نشان کردن'}</span>
                            </button>
                          </div>
                        </motion.article>

                        {/* Redesigned Hot Briefs Panel: 5 Dense Flat Tiles, Zero Dead Gaps, Unobstructed Thumbnails */}
                        <aside className="xl:col-span-4 winui-card rounded-[10px] p-4 flex flex-col">
                          <div className="pb-3 mb-3 border-b border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
                            <div className="flex items-center gap-2">
                              <span className="w-[3px] h-5 rounded-full bg-[#005FB8] dark:bg-[#60CDFF]" aria-hidden="true" />
                              <h2 className="font-display text-[22px] leading-none text-[#1A1A1A] dark:text-white">
                                سرخط‌های داغ
                              </h2>
                            </div>
                            <span className="px-2 py-0.5 rounded-[4px] border border-[#005FB8]/25 dark:border-[#60CDFF]/25 bg-[#005FB8]/8 dark:bg-[#60CDFF]/10 text-[11px] font-semibold text-[#005FB8] dark:text-[#60CDFF] tabular-nums">
                              {toFaNum(briefsRail.length)} خبر برگزیده
                            </span>
                          </div>

                          <ol className="flex flex-col gap-2">
                            {briefsRail.map((item, idx) => {
                              const saved = bookmarks.includes(item.id);
                              return (
                                <li
                                  key={item.id}
                                  className="group rounded-[8px] border border-black/[0.06] dark:border-white/[0.07] bg-black/[0.015] dark:bg-white/[0.025] hover:bg-white dark:hover:bg-white/[0.06] hover:border-[#005FB8]/30 dark:hover:border-[#60CDFF]/32 transition-colors p-2.5 flex flex-col gap-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-[#5C5C5C] dark:text-[#A8A8A8]">
                                      <span className="font-mono font-bold tabular-nums text-[#005FB8] dark:text-[#60CDFF] bg-[#005FB8]/10 dark:bg-[#60CDFF]/12 px-1.5 py-[1px] rounded-[3px] shrink-0">
                                        {toFaNum(idx + 1).padStart(2, '۰')}
                                      </span>
                                      <span className="font-semibold text-[#1A1A1A] dark:text-[#EAEAEA] shrink-0">
                                        {item.categoryLabel}
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span className="inline-flex items-center gap-1 min-w-0">
                                        {item.sourceId && (
                                          <SourceLogo
                                            sourceId={item.sourceId}
                                            name={item.source}
                                            size="xs"
                                          />
                                        )}
                                        <span className="truncate">{item.source}</span>
                                      </span>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => handleToggleBookmark(item.id)}
                                      aria-pressed={saved}
                                      aria-label={saved ? 'حذف از نشان‌شده‌ها' : 'نشان کردن سرخط'}
                                      className={`w-6 h-6 rounded-[4px] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                        saved
                                          ? 'text-[#005FB8] dark:text-[#60CDFF] bg-[#005FB8]/10 dark:bg-[#60CDFF]/14'
                                          : 'text-[#6E6E6E] dark:text-[#9E9E9E] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] hover:text-[#1A1A1A] dark:hover:text-white'
                                      }`}
                                    >
                                      <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => setSelectedArticle(item)}
                                    className="w-full text-right flex items-start gap-2.5 cursor-pointer"
                                  >
                                    <div className="min-w-0 flex-1 space-y-1">
                                      <h3 className="font-display text-[15.5px] leading-[1.35] text-[#1A1A1A] dark:text-white group-hover:text-[#005FB8] dark:group-hover:text-[#60CDFF] transition-colors line-clamp-2">
                                        {item.title}
                                      </h3>
                                      <p className="text-[11.5px] leading-[1.6] text-[#5C5C5C] dark:text-[#B4B4B4] line-clamp-1">
                                        {item.summary}
                                      </p>
                                    </div>

                                    <div className="w-20 sm:w-[86px] aspect-[4/3] rounded-[6px] overflow-hidden bg-[#0F172A] border border-black/[0.06] dark:border-white/[0.08] shrink-0">
                                      <EditorialImage
                                        src={item.imageUrl}
                                        alt={item.title}
                                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                      />
                                    </div>
                                  </button>
                                </li>
                              );
                            })}
                          </ol>

                          <div className="mt-auto pt-3 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                document.getElementById('archive-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              }}
                              className="winui-control w-full h-9 rounded-[5px] inline-flex items-center justify-center gap-1.5 text-[12px] font-semibold text-[#1A1A1A] dark:text-white cursor-pointer"
                            >
                              <span>مشاهده آرشیو کامل</span>
                              <ArrowDown className="w-3.5 h-3.5 text-[#005FB8] dark:text-[#60CDFF]" aria-hidden="true" />
                            </button>
                          </div>
                        </aside>
                      </section>
                    )}

                    {/* SECTION 2: Featured Spotlight Trio Cards with Glass Category Badges */}
                    {isFrontPage && spotlightTrio.length > 0 && (
                      <section aria-labelledby="spotlight-heading" className="space-y-3.5">
                        <div className="flex items-baseline justify-between px-0.5">
                          <h2 id="spotlight-heading" className="font-display text-[24px] text-[#1A1A1A] dark:text-white">
                            گزارش‌های ویژه فناوری
                          </h2>
                          <span className="text-[12px] text-[#5C5C5C] dark:text-[#A8A8A8] tabular-nums">
                            {toFaNum(spotlightTrio.length)} گزارش منتخب
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {spotlightTrio.map((article, idx) => {
                            const saved = bookmarks.includes(article.id);
                            return (
                              <motion.article
                                key={article.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.24, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                                className="winui-card winui-card-interactive rounded-[10px] overflow-hidden flex flex-col"
                              >
                                <button
                                  type="button"
                                  onClick={() => setSelectedArticle(article)}
                                  className="group text-right w-full flex-1 flex flex-col cursor-pointer"
                                >
                                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0F172A]">
                                    <EditorialImage
                                      src={article.imageUrl}
                                      alt={article.title}
                                      fallbackTitle={article.title}
                                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />
                                    <span className="winui-glass-badge absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                                      {article.categoryLabel}
                                    </span>
                                  </div>

                                  <div className="p-4 flex-1 flex flex-col">
                                    <div className="flex items-center gap-1.5 text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8] mb-1.5">
                                      {article.sourceId && (
                                        <SourceLogo
                                          sourceId={article.sourceId}
                                          name={article.source}
                                          size="sm"
                                        />
                                      )}
                                      <span className="font-semibold text-[#005FB8] dark:text-[#60CDFF] truncate">
                                        {article.source}
                                      </span>
                                    </div>

                                    <h3 className="font-display text-[19.5px] leading-[1.32] text-[#1A1A1A] dark:text-white group-hover:text-[#005FB8] dark:group-hover:text-[#60CDFF] transition-colors mb-2 line-clamp-2">
                                      {article.title}
                                    </h3>

                                    <p className="text-[12.5px] leading-relaxed text-[#4A4A4A] dark:text-[#C4C4C4] line-clamp-2">
                                      {article.summary}
                                    </p>
                                  </div>
                                </button>

                                <div className="px-4 py-2.5 border-t border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8]">
                                  <span className="tabular-nums">
                                    {article.jalaliDate} · {toFaNum(article.readTimeMinutes)} دقیقه
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleBookmark(article.id)}
                                    aria-pressed={saved}
                                    aria-label={saved ? 'حذف از نشان‌شده‌ها' : 'نشان کردن گزارش'}
                                    className={`p-1 rounded-[4px] transition-colors cursor-pointer ${
                                      saved
                                        ? 'text-[#005FB8] dark:text-[#60CDFF]'
                                        : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                                    }`}
                                  >
                                    <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
                                  </button>
                                </div>
                              </motion.article>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {/* SECTION 3: WinUI 3 ProgressBar Category Coverage Card */}
                    {isFrontPage && stats.totalAll > 0 && (
                      <section aria-label="توزیع موضوعی آرشیو" className="winui-card rounded-[10px] p-4 sm:p-5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                          <h2 className="font-display text-[20px] text-[#1A1A1A] dark:text-white">
                            پوشش موضوعی آرشیو زنده
                          </h2>
                          <span className="text-[12px] text-[#5C5C5C] dark:text-[#A8A8A8] tabular-nums">
                            مجموع {toFaNum(stats.totalAll)} خبر فارسی
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                          {categoryBreakdown.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => {
                                setCategory(cat.id);
                                if (cat.id === 'ai') setNavSection('ai');
                                else if (cat.id === 'programming') setNavSection('programming');
                                else setNavSection('home');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="group text-right space-y-2 p-3 rounded-[7px] bg-black/[0.022] dark:bg-white/[0.032] border border-black/[0.045] dark:border-white/[0.055] hover:border-[#005FB8]/30 dark:hover:border-[#60CDFF]/30 hover:bg-white dark:hover:bg-white/[0.06] transition-all cursor-pointer"
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-[12.5px] font-semibold text-[#1A1A1A] dark:text-white group-hover:text-[#005FB8] dark:group-hover:text-[#60CDFF] transition-colors">
                                  {cat.label}
                                </span>
                                <span className="font-mono text-[11px] tabular-nums text-[#5C5C5C] dark:text-[#A8A8A8]">
                                  {toFaNum(cat.pct)}٪
                                </span>
                              </div>
                              <div className="h-[5px] w-full rounded-full bg-black/[0.08] dark:bg-white/[0.1] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#005FB8] dark:bg-[#60CDFF] transition-all duration-300"
                                  style={{ width: `${Math.max(10, cat.pct)}%` }}
                                />
                              </div>
                              <div className="text-[11px] text-[#5C5C5C] dark:text-[#9E9E9E] tabular-nums">
                                {toFaNum(cat.count)} مقاله
                              </div>
                            </button>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* SECTION 4: Infinite-Scroll WinUI 3 News Cards Grid */}
                    <section aria-labelledby="archive-heading" className="space-y-3.5">
                      <div className="flex items-baseline justify-between px-0.5">
                        <h2 id="archive-heading" className="font-display text-[23px] text-[#1A1A1A] dark:text-white">
                          {activeSourceName
                            ? `تازه‌ترین‌های ${activeSourceName}`
                            : isFrontPage
                            ? 'تازه‌ترین خبرها و آرشیو پیوسته'
                            : navSection === 'saved'
                            ? 'فهرست نشان‌شده‌ها'
                            : categories.find((c) => c.id === category)?.label ?? 'نتایج'}
                        </h2>
                        <span className="text-[12px] font-mono tabular-nums text-[#5C5C5C] dark:text-[#A8A8A8]">
                          نمایش {articles.length} از {totalFiltered}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {archiveArticles.map((article, idx) => {
                          const saved = bookmarks.includes(article.id);
                          return (
                            <motion.article
                              key={article.id}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.2,
                                delay: Math.min((idx % PAGE_SIZE) * 0.015, 0.14),
                                ease: [0.22, 1, 0.36, 1],
                              }}
                              className="winui-card winui-card-interactive rounded-[8px] p-4 flex flex-col justify-between gap-3"
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedArticle(article)}
                                className="group w-full text-right flex items-start justify-between gap-4 flex-1 cursor-pointer"
                              >
                                <div className="flex-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8] mb-1.5">
                                    <span className="font-semibold text-[#005FB8] dark:text-[#60CDFF]">
                                      {article.categoryLabel}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1 font-medium text-[#2A2A2A] dark:text-[#EAEAEA]">
                                      {article.sourceId && (
                                        <SourceLogo
                                          sourceId={article.sourceId}
                                          name={article.source}
                                          size="xs"
                                        />
                                      )}
                                      <span>{article.source}</span>
                                    </span>
                                  </div>

                                  <h3 className="font-display text-[19px] leading-[1.35] text-[#1A1A1A] dark:text-white group-hover:text-[#005FB8] dark:group-hover:text-[#60CDFF] transition-colors mb-1.5 line-clamp-2">
                                    {article.title}
                                  </h3>

                                  <p className="text-[12.5px] leading-relaxed text-[#4A4A4A] dark:text-[#C0C0C0] line-clamp-2">
                                    {article.summary}
                                  </p>
                                </div>

                                <div className="w-24 sm:w-28 aspect-[4/3] rounded-[7px] overflow-hidden bg-[#0F172A] shrink-0">
                                  <EditorialImage
                                    src={article.imageUrl}
                                    alt={article.title}
                                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                </div>
                              </button>

                              <div className="pt-2.5 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8]">
                                <span className="tabular-nums">
                                  {article.jalaliDate} · {toFaNum(article.readTimeMinutes)} دقیقه
                                </span>

                                <button
                                  type="button"
                                  onClick={() => handleToggleBookmark(article.id)}
                                  aria-pressed={saved}
                                  aria-label={saved ? 'حذف از نشان‌شده‌ها' : 'نشان کردن خبر'}
                                  className={`p-1 rounded-[4px] transition-colors cursor-pointer ${
                                    saved
                                      ? 'text-[#005FB8] dark:text-[#60CDFF]'
                                      : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                                  }`}
                                >
                                  <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
                                </button>
                              </div>
                            </motion.article>
                          );
                        })}
                      </div>

                      {/* Infinite Scroll Sentinel */}
                      <div ref={sentinelRef} className="pt-4 pb-2">
                        {loadingMore && (
                          <div className="winui-card rounded-[8px] py-4 flex items-center justify-center gap-3 text-[12.5px] font-medium text-[#4A4A4A] dark:text-[#C4C4C4]">
                            <RefreshCw className="w-4 h-4 animate-spin text-[#005FB8] dark:text-[#60CDFF]" aria-hidden="true" />
                            <span>در حال بارگذاری خبرهای قدیمی‌تر...</span>
                          </div>
                        )}

                        {!loadingMore && hasMore && (
                          <div className="text-center">
                            <button
                              type="button"
                              onClick={handleLoadMore}
                              className="winui-control px-6 py-2.5 rounded-[5px] text-[12.5px] font-semibold text-[#1A1A1A] dark:text-white cursor-pointer"
                            >
                              بارگذاری خبرهای قدیمی‌تر ({toFaNum(Math.max(0, totalFiltered - articles.length))} باقی‌مانده)
                            </button>
                          </div>
                        )}

                        {!hasMore && articles.length > 0 && (
                          <div className="winui-card rounded-[8px] py-3.5 text-center text-[12px] text-[#5C5C5C] dark:text-[#A8A8A8]">
                            پایان آرشیو — همه {toFaNum(totalFiltered)} خبر نمایش داده شد
                          </div>
                        )}
                      </div>
                    </section>
                  </>
                )}
              </>
            )}

            {navSection === 'sources' && (
              <SourcesView
                sources={sources}
                bySource={stats.bySource}
                onFilterBySource={handleFilterBySource}
              />
            )}
          </main>

          {/* Compact WinUI 3 Footer */}
          <footer className="mt-4 border-t border-black/[0.06] dark:border-white/[0.07]">
            <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[#5C5C5C] dark:text-[#A8A8A8]">
              <div className="flex items-center gap-2.5">
                <span className="font-display text-lg text-[#1A1A1A] dark:text-white">
                  دیده‌بان فناوری
                </span>
                <span aria-hidden="true">·</span>
                <span>اخبار زنده هوش مصنوعی، برنامه‌نویسی و آی‌تی</span>
              </div>
              <div className="flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => handleSelectNav('ai')}
                  className="hover:text-[#005FB8] dark:hover:text-[#60CDFF] transition-colors cursor-pointer"
                >
                  هوش مصنوعی
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectNav('programming')}
                  className="hover:text-[#005FB8] dark:hover:text-[#60CDFF] transition-colors cursor-pointer"
                >
                  برنامه‌نویسی
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectNav('sources')}
                  className="hover:text-[#005FB8] dark:hover:text-[#60CDFF] transition-colors cursor-pointer"
                >
                  منابع فارسی
                </button>
              </div>
            </div>
          </footer>
        </div>

        {/* Full-Screen & Full-Article WinUI 3 Immersive Reader */}
        <ArticleReader
          article={selectedArticle}
          isBookmarked={selectedArticle ? bookmarks.includes(selectedArticle.id) : false}
          isDark={isDark}
          hasPrev={selectedArticleIndex > 0}
          hasNext={selectedArticleIndex >= 0 && selectedArticleIndex < articles.length - 1}
          onClose={() => setSelectedArticle(null)}
          onToggleBookmark={handleToggleBookmark}
          onToggleTheme={() => setIsDark((d) => !d)}
          onPrev={() => {
            if (selectedArticleIndex > 0) setSelectedArticle(articles[selectedArticleIndex - 1]);
          }}
          onNext={() => {
            if (selectedArticleIndex >= 0 && selectedArticleIndex < articles.length - 1) {
              setSelectedArticle(articles[selectedArticleIndex + 1]);
            }
          }}
        />

        {/* Flat 2D Floating Scroll-to-Top Button (left side in RTL to avoid sidebar) */}
        <AnimatePresence>
          {showScrollTop && !selectedArticle && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="بازگشت به بالای صفحه"
              title="بازگشت به بالای صفحه"
              className="winui-control fixed bottom-5 left-5 z-30 w-10 h-10 rounded-[6px] inline-flex items-center justify-center text-[#005FB8] dark:text-[#60CDFF] cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" aria-hidden="true" />
            </motion.button>
          )}
        </AnimatePresence>

        {/* WinUI 3 Floating InfoBar Toast */}
        <AnimatePresence>
          {notice && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              role="status"
              aria-live="polite"
              className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] winui-acrylic px-4 py-2.5 rounded-[8px] border border-black/[0.1] dark:border-white/[0.14] text-[12.5px] font-medium text-[#1A1A1A] dark:text-white whitespace-nowrap"
            >
              {notice}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
