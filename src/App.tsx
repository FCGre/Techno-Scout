/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, domAnimation, LazyMotion, m, MotionConfig } from 'framer-motion';
import { ArrowUp, X } from 'lucide-react';
import type {
  Article,
  CategoryId,
  FeedSource,
  NewsPageResponse,
  NewsStats,
  RefreshResponse,
} from '../shared/types.ts';
import { NavigationView, TopCommandBar, type NavSection } from './components/Header.tsx';
import { LeadStoryCard } from './components/LeadStoryCard.tsx';
import { HotBriefsPanel } from './components/HotBriefsPanel.tsx';
import { SpotlightGrid } from './components/SpotlightGrid.tsx';
import { CategoryCoverage } from './components/CategoryCoverage.tsx';
import { ArchiveGrid } from './components/ArchiveGrid.tsx';
import { useBookmarks } from './hooks/useBookmarks.ts';
import { useReadHistory } from './hooks/useReadHistory.ts';
import { useReaderSettings } from './hooks/useReaderSettings.ts';
import { toFaNum } from './utils/format.ts';

const ArticleReader = lazy(() =>
  import('./components/ArticleReader.tsx').then((mod) => ({ default: mod.ArticleReader }))
);
const SourcesView = lazy(() =>
  import('./components/SourcesView.tsx').then((mod) => ({ default: mod.SourcesView }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal.tsx').then((mod) => ({ default: mod.SettingsModal }))
);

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

export default function App() {
  const [navSection, setNavSection] = useState<NavSection>('home');
  const [paneCollapsed, setPaneCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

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

  const showNotice = useCallback((text: string) => {
    setNotice(text);
    window.setTimeout(() => {
      setNotice((prev) => (prev === text ? null : prev));
    }, 3200);
  }, []);

  const { bookmarks, toggleBookmark } = useBookmarks(showNotice);
  const { readIds, markRead, clearReadHistory } = useReadHistory();
  const { settings, setFontScale, setReadingWidth, resetSettings } = useReaderSettings();

  const readIdSet = useMemo(() => new Set(readIds), [readIds]);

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
    const onScroll = () => setShowScrollTop(window.scrollY > 520);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleOpenArticle = useCallback(
    (article: Article) => {
      markRead(article.id);
      setSelectedArticle(article);
    },
    [markRead]
  );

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
      if (
        navSection === 'home' &&
        category === 'all' &&
        !selectedSourceId &&
        !debouncedQuery &&
        articles.length <= PAGE_SIZE
      ) {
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
        if (entries[0]?.isIntersecting) handleLoadMore();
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

  const handleSelectNav = (section: NavSection) => {
    setNavSection(section);
    setSelectedSourceId(null);
    if (section === 'home') setCategory('all');
    else if (section === 'ai') setCategory('ai');
    else if (section === 'programming') setCategory('programming');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCategory = (catId: CategoryId) => {
    setCategory(catId);
    if (catId === 'ai') setNavSection('ai');
    else if (catId === 'programming') setNavSection('programming');
    else setNavSection('home');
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

  const archiveHeading = activeSourceName
    ? `تازه‌ترین‌های ${activeSourceName}`
    : isFrontPage
    ? 'تازه‌ترین خبرها و آرشیو پیوسته'
    : navSection === 'saved'
    ? 'فهرست نشان‌شده‌ها'
    : categories.find((c) => c.id === category)?.label ?? 'نتایج';

  const isFeedView = navSection !== 'sources';

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen winui-mica text-[#1A1A1A] dark:text-white transition-colors duration-200">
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
            onOpenSettings={() => setSettingsOpen(true)}
          />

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
                              onClick={() => handleSelectCategory(cat.id)}
                              className={`relative px-3.5 h-9 rounded-[5px] text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                                active
                                  ? 'font-semibold text-[#1A1A1A] dark:text-white bg-white/95 dark:bg-white/[0.08] border border-black/[0.09] dark:border-white/[0.11]'
                                  : 'font-normal text-[#5C5C5C] dark:text-[#B4B4B4] hover:text-[#1A1A1A] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05] border border-transparent'
                              }`}
                            >
                              {cat.label}
                              {active && (
                                <m.span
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

                  {loadingInitial && (
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                      <div className="xl:col-span-8 winui-card rounded-[10px] overflow-hidden">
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

                  {!loadingInitial && !error && articles.length > 0 && (
                    <>
                      {isFrontPage && leadArticle && (
                        <section aria-label="تیتر نخست و سرخط‌های داغ" className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                          <LeadStoryCard
                            article={leadArticle}
                            isBookmarked={bookmarks.includes(leadArticle.id)}
                            isRead={readIdSet.has(leadArticle.id)}
                            onOpen={handleOpenArticle}
                            onToggleBookmark={toggleBookmark}
                            onFilterBySource={handleFilterBySource}
                          />
                          <HotBriefsPanel
                            articles={briefsRail}
                            bookmarks={bookmarks}
                            readIds={readIdSet}
                            onOpen={handleOpenArticle}
                            onToggleBookmark={toggleBookmark}
                            onFilterBySource={handleFilterBySource}
                          />
                        </section>
                      )}

                      {isFrontPage && spotlightTrio.length > 0 && (
                        <SpotlightGrid
                          articles={spotlightTrio}
                          bookmarks={bookmarks}
                          readIds={readIdSet}
                          onOpen={handleOpenArticle}
                          onToggleBookmark={toggleBookmark}
                          onFilterBySource={handleFilterBySource}
                        />
                      )}

                      {isFrontPage && stats.totalAll > 0 && (
                        <CategoryCoverage
                          totalAll={stats.totalAll}
                          items={categoryBreakdown}
                          onSelectCategory={handleSelectCategory}
                        />
                      )}

                      <ArchiveGrid
                        heading={archiveHeading}
                        displayedCount={articles.length}
                        totalFiltered={totalFiltered}
                        articles={archiveArticles}
                        pageSize={PAGE_SIZE}
                        bookmarks={bookmarks}
                        readIds={readIdSet}
                        hasMore={hasMore}
                        loadingMore={loadingMore}
                        sentinelRef={sentinelRef}
                        onOpen={handleOpenArticle}
                        onToggleBookmark={toggleBookmark}
                        onFilterBySource={handleFilterBySource}
                        onLoadMore={handleLoadMore}
                      />
                    </>
                  )}
                </>
              )}

              {navSection === 'sources' && (
                <Suspense
                  fallback={
                    <div className="winui-card rounded-[10px] p-10 text-center text-[13px] text-[#5C5C5C] dark:text-[#B4B4B4]">
                      در حال بارگذاری فهرست منابع...
                    </div>
                  }
                >
                  <SourcesView
                    sources={sources}
                    bySource={stats.bySource}
                    onFilterBySource={handleFilterBySource}
                  />
                </Suspense>
              )}
            </main>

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

          <Suspense fallback={null}>
            {selectedArticle && (
              <ArticleReader
                article={selectedArticle}
                isBookmarked={bookmarks.includes(selectedArticle.id)}
                isDark={isDark}
                fontScale={settings.fontScale}
                readingWidth={settings.readingWidth}
                hasPrev={selectedArticleIndex > 0}
                hasNext={selectedArticleIndex >= 0 && selectedArticleIndex < articles.length - 1}
                onClose={() => setSelectedArticle(null)}
                onToggleBookmark={toggleBookmark}
                onToggleTheme={() => setIsDark((d) => !d)}
                onSetFontScale={setFontScale}
                onSetReadingWidth={setReadingWidth}
                onPrev={() => {
                  if (selectedArticleIndex > 0) handleOpenArticle(articles[selectedArticleIndex - 1]);
                }}
                onNext={() => {
                  if (selectedArticleIndex >= 0 && selectedArticleIndex < articles.length - 1) {
                    handleOpenArticle(articles[selectedArticleIndex + 1]);
                  }
                }}
              />
            )}
          </Suspense>

          <Suspense fallback={null}>
            {settingsOpen && (
              <SettingsModal
                open={settingsOpen}
                isDark={isDark}
                settings={settings}
                bookmarks={bookmarks}
                readCount={readIds.length}
                articles={articles}
                onClose={() => setSettingsOpen(false)}
                onToggleTheme={() => setIsDark((d) => !d)}
                onSetFontScale={setFontScale}
                onSetReadingWidth={setReadingWidth}
                onResetSettings={resetSettings}
                onClearReadHistory={clearReadHistory}
                onNotify={showNotice}
              />
            )}
          </Suspense>

          <AnimatePresence>
            {showScrollTop && !selectedArticle && !settingsOpen && (
              <m.button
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
              </m.button>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {notice && (
              <m.div
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.18 }}
                role="status"
                aria-live="polite"
                className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] winui-acrylic px-4 py-2.5 rounded-[8px] border border-black/[0.1] dark:border-white/[0.14] text-[12.5px] font-medium text-[#1A1A1A] dark:text-white whitespace-nowrap"
              >
                {notice}
              </m.div>
            )}
          </AnimatePresence>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
