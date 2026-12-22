import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bookmark,
  Check,
  Columns2,
  Copy,
  ExternalLink,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Square,
  Sun,
  Volume2,
  WifiOff,
} from 'lucide-react';
import type {
  Article,
  ArticleBlock,
  FullArticleResponse,
  SavedArticleSnapshot,
} from '../../shared/types.ts';
import { formatRelativeTimeFa, toFaNum } from '../utils/format.ts';
import {
  isSafeHttpUrl,
  type LineHeightMode,
  type ReaderTheme,
  type ReadingWidth,
} from '../utils/storage.ts';
import { EditorialImage } from './EditorialImage.tsx';
import { SourceLogo } from './SourceLogo.tsx';

interface ArticleReaderProps {
  article: Article | null;
  savedSnapshot?: SavedArticleSnapshot;
  isBookmarked: boolean;
  isDark: boolean;
  fontScale: number;
  readingWidth: ReadingWidth;
  readerTheme: ReaderTheme;
  lineHeight: LineHeightMode;
  hasPrev: boolean;
  hasNext: boolean;
  onClose: () => void;
  onToggleBookmark: (id: string, article?: Article, fullBlocks?: ArticleBlock[]) => void;
  onUpdateSavedBlocks?: (id: string, article: Article, fullBlocks: ArticleBlock[]) => void;
  onToggleTheme: () => void;
  onSetFontScale: (updater: number | ((prev: number) => number)) => void;
  onSetReadingWidth: (width: ReadingWidth) => void;
  onSetReaderTheme: (theme: ReaderTheme) => void;
  onSetLineHeight: (mode: LineHeightMode) => void;
  onPrev: () => void;
  onNext: () => void;
}

const WIDTH_CLASS: Record<ReadingWidth, string> = {
  standard: 'max-w-[740px]',
  wide: 'max-w-[980px]',
  full: 'max-w-none',
};

const WIDTH_LABEL: Record<ReadingWidth, string> = {
  standard: 'متوسط',
  wide: 'عریض',
  full: 'تمام‌عرض',
};

const LINE_HEIGHT_CLASS: Record<LineHeightMode, string> = {
  compact: 'leading-[1.75]',
  normal: 'leading-[2.05]',
  relaxed: 'leading-[2.35]',
};

const THEME_LABEL: Record<ReaderTheme, string> = {
  light: 'پیش‌فرض',
  sepia: 'کاغذی',
  oled: 'عمیق',
};

const SPEECH_RATES = [0.85, 1, 1.25, 1.5];

export function ArticleReader({
  article,
  savedSnapshot,
  isBookmarked,
  isDark,
  fontScale,
  readingWidth,
  readerTheme,
  lineHeight,
  hasPrev,
  hasNext,
  onClose,
  onToggleBookmark,
  onUpdateSavedBlocks,
  onToggleTheme,
  onSetFontScale,
  onSetReadingWidth,
  onSetReaderTheme,
  onSetLineHeight,
  onPrev,
  onNext,
}: ArticleReaderProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showReaderTop, setShowReaderTop] = useState(false);
  const [copied, setCopied] = useState(false);

  const [loadingFull, setLoadingFull] = useState(false);
  const [fullData, setFullData] = useState<FullArticleResponse | null>(null);
  const [usedOfflineSnapshot, setUsedOfflineSnapshot] = useState(false);

  // Persian Speech Synthesis (TTS)
  const [ttsState, setTtsState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [ttsRateIdx, setTtsRateIdx] = useState(1);
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const scrollRef = useRef<HTMLDivElement>(null);
  const backBtnRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const stopSpeech = () => {
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    setTtsState('idle');
  };

  useEffect(() => {
    stopSpeech();
    setScrollProgress(0);
    setCopied(false);
    setFullData(null);
    setUsedOfflineSnapshot(false);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
    if (!article) {
      setLoadingFull(false);
      return;
    }

    const focusTimer = window.setTimeout(() => backBtnRef.current?.focus(), 60);

    const controller = new AbortController();
    const fetchFull = async () => {
      setLoadingFull(true);
      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          if (savedSnapshot?.fullBlocks?.length) {
            setUsedOfflineSnapshot(true);
          }
          return;
        }
        const res = await fetch(`/api/article/full?url=${encodeURIComponent(article.sourceUrl)}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          if (savedSnapshot?.fullBlocks?.length) setUsedOfflineSnapshot(true);
          return;
        }
        const data = (await res.json()) as FullArticleResponse;
        if (!controller.signal.aborted) {
          setFullData(data);
          if (data.fetchedFull && data.blocks.length > 0 && onUpdateSavedBlocks) {
            onUpdateSavedBlocks(article.id, article, data.blocks);
          } else if (!data.fetchedFull && savedSnapshot?.fullBlocks?.length) {
            setUsedOfflineSnapshot(true);
          }
        }
      } catch {
        if (!controller.signal.aborted && savedSnapshot?.fullBlocks?.length) {
          setUsedOfflineSnapshot(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingFull(false);
        }
      }
    };

    if (article.isLive && isSafeHttpUrl(article.sourceUrl)) {
      void fetchFull();
    } else if (savedSnapshot?.fullBlocks?.length) {
      setUsedOfflineSnapshot(true);
      setLoadingFull(false);
    } else {
      setLoadingFull(false);
    }

    return () => {
      window.clearTimeout(focusTimer);
      controller.abort();
      stopSpeech();
    };
  }, [article?.id]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!article) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          void document.exitFullscreen?.();
        } else {
          stopSpeech();
          onClose();
        }
      } else if (
        (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'j') &&
        hasNext &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        onNext();
      } else if (
        (e.key === 'ArrowRight' || e.key.toLowerCase() === 'k') &&
        hasPrev &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        onPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [article, onClose, hasPrev, hasNext, onPrev, onNext]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!article) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [article]);

  const handleToggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      if (readingWidth === 'standard') onSetReadingWidth('wide');
      try {
        await (overlayRef.current ?? document.documentElement).requestFullscreen?.();
        setIsFullscreen(true);
      } catch {
        setIsFullscreen((v) => !v);
        onSetReadingWidth(readingWidth === 'full' ? 'standard' : 'full');
      }
    } else {
      try {
        await document.exitFullscreen?.();
      } catch {
        // Ignore
      }
      setIsFullscreen(false);
    }
  };

  const cycleWidth = () => {
    onSetReadingWidth(
      readingWidth === 'standard' ? 'wide' : readingWidth === 'wide' ? 'full' : 'standard'
    );
  };

  const cycleReaderTheme = () => {
    onSetReaderTheme(
      readerTheme === 'light' ? 'sepia' : readerTheme === 'sepia' ? 'oled' : 'light'
    );
  };

  const cycleLineHeight = () => {
    onSetLineHeight(
      lineHeight === 'compact' ? 'normal' : lineHeight === 'normal' ? 'relaxed' : 'compact'
    );
  };

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setShowReaderTop(el.scrollTop > 420);
    const total = el.scrollHeight - el.clientHeight;
    if (total <= 0) {
      setScrollProgress(100);
      return;
    }
    setScrollProgress(Math.min(100, Math.round((el.scrollTop / total) * 100)));
  };

  const handleCopy = async () => {
    if (!article) return;
    try {
      await navigator.clipboard.writeText(`${article.title}\n${article.sourceUrl}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const safeHref = article && isSafeHttpUrl(article.sourceUrl) ? article.sourceUrl : undefined;

  const displayBlocks: ArticleBlock[] =
    fullData?.fetchedFull && fullData.blocks.length > 0
      ? fullData.blocks
      : savedSnapshot?.fullBlocks && savedSnapshot.fullBlocks.length > 0
      ? savedSnapshot.fullBlocks
      : (article?.content ?? []).map((text) => ({ type: 'p', text }));

  const handleToggleSpeech = () => {
    if (!speechSupported || !article) return;
    if (ttsState === 'playing') {
      window.speechSynthesis.pause();
      setTtsState('paused');
      return;
    }
    if (ttsState === 'paused') {
      window.speechSynthesis.resume();
      setTtsState('playing');
      return;
    }

    window.speechSynthesis.cancel();
    const spokenText = [article.title, article.summary, ...displayBlocks.map((b) => b.text)]
      .filter(Boolean)
      .join('. ')
      .slice(0, 6000);
    const utter = new SpeechSynthesisUtterance(spokenText);
    const voices = window.speechSynthesis.getVoices();
    const faVoice = voices.find((v) => v.lang.toLowerCase().startsWith('fa'));
    if (faVoice) utter.voice = faVoice;
    utter.lang = faVoice?.lang ?? 'fa-IR';
    utter.rate = SPEECH_RATES[ttsRateIdx] ?? 1;
    utter.onend = () => setTtsState('idle');
    utter.onerror = () => setTtsState('idle');
    setTtsState('playing');
    window.speechSynthesis.speak(utter);
  };

  const handleCycleSpeechRate = () => {
    const nextIdx = (ttsRateIdx + 1) % SPEECH_RATES.length;
    setTtsRateIdx(nextIdx);
    if (ttsState !== 'idle') {
      stopSpeech();
    }
  };

  const heroImage = article?.imageUrl || fullData?.leadImage;
  const effectiveReadTime =
    fullData?.fetchedFull && fullData.readTimeMinutes > 0
      ? fullData.readTimeMinutes
      : article?.readTimeMinutes ?? 3;

  const readerCardThemeClass =
    readerTheme === 'sepia'
      ? 'reader-theme-sepia'
      : readerTheme === 'oled'
      ? 'reader-theme-oled'
      : 'winui-card text-[#1E1E1E] dark:text-[#EFEFEF]';

  return (
    <AnimatePresence>
      {article && (
        <m.div
          ref={overlayRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="reader-title"
          className={`fixed inset-0 z-50 flex flex-col overflow-hidden ${
            readerTheme === 'oled'
              ? 'bg-black text-[#EAEAEA]'
              : readerTheme === 'sepia'
              ? 'bg-[#EFE5CD] text-[#2E251A]'
              : 'winui-mica'
          }`}
        >
          {/* Top Progress Bar */}
          <div className="h-[3px] w-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden shrink-0">
            {loadingFull ? (
              <div className="h-full bg-[#005FB8] dark:bg-[#60CDFF] rounded-full winui-progress-indeterminate" />
            ) : (
              <div
                className="h-full bg-[#005FB8] dark:bg-[#60CDFF] transition-[width] duration-150 rounded-l-full"
                style={{ width: `${scrollProgress}%` }}
              />
            )}
          </div>

          {/* Reading CommandBar */}
          <header className="winui-acrylic border-b border-black/[0.06] dark:border-white/[0.07] shrink-0">
            <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-3">
              {/* Right side */}
              <div className="flex items-center gap-2 min-w-0">
                <button
                  ref={backBtnRef}
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    if (document.fullscreenElement) {
                      void document.exitFullscreen?.();
                    }
                    onClose();
                  }}
                  className="winui-control h-9 px-3 rounded-[4px] inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1A1A1A] dark:text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  <span>بازگشت</span>
                </button>

                <span className="hidden lg:inline text-[12px] text-[#5C5C5C] dark:text-[#A8A8A8] truncate pr-2">
                  {article.source} · {article.categoryLabel}
                </span>
                {!loadingFull && scrollProgress > 0 && (
                  <span className="hidden xl:inline-flex text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-full bg-[#005FB8]/10 dark:bg-[#60CDFF]/14 text-[#005FB8] dark:text-[#60CDFF] font-semibold">
                    {toFaNum(scrollProgress)}٪
                  </span>
                )}
              </div>

              {/* Left side tools */}
              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                {/* Persian Speech Synthesis (TTS) */}
                {speechSupported && (
                  <div className="hidden sm:flex items-center winui-control rounded-[4px] h-9 px-0.5">
                    <button
                      type="button"
                      onClick={handleToggleSpeech}
                      title={ttsState === 'playing' ? 'توقف موقت خوانش' : 'خوانش صوتی مقاله'}
                      aria-label={ttsState === 'playing' ? 'توقف موقت خوانش' : 'خوانش صوتی مقاله'}
                      className="w-8 h-7 rounded-[3px] inline-flex items-center justify-center text-[#005FB8] dark:text-[#60CDFF] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
                    >
                      {ttsState === 'playing' ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : ttsState === 'paused' ? (
                        <Play className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {ttsState !== 'idle' && (
                      <button
                        type="button"
                        onClick={stopSpeech}
                        title="توقف خوانش صوتی"
                        aria-label="توقف خوانش صوتی"
                        className="w-7 h-7 rounded-[3px] inline-flex items-center justify-center text-[#B91C1C] dark:text-[#FCA5A5] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
                      >
                        <Square className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCycleSpeechRate}
                      title="سرعت خوانش"
                      className="px-1.5 h-7 rounded-[3px] text-[10.5px] font-mono tabular-nums text-[#5C5C5C] dark:text-[#C4C4C4] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
                    >
                      {SPEECH_RATES[ttsRateIdx]}x
                    </button>
                  </div>
                )}

                {/* Font Size Stepper */}
                <div className="hidden md:flex items-center winui-control rounded-[4px] h-9 px-0.5">
                  <button
                    type="button"
                    onClick={() => onSetFontScale((s) => Math.max(15, s - 1))}
                    aria-label="کوچک کردن اندازه متن"
                    className="w-7 h-7 rounded-[3px] flex items-center justify-center text-[#1A1A1A] dark:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-mono tabular-nums text-[#5C5C5C] dark:text-[#C4C4C4] w-6 text-center">
                    {fontScale}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSetFontScale((s) => Math.min(26, s + 1))}
                    aria-label="بزرگ کردن اندازه متن"
                    className="w-7 h-7 rounded-[3px] flex items-center justify-center text-[#1A1A1A] dark:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Paper Theme Cycle */}
                <button
                  type="button"
                  onClick={cycleReaderTheme}
                  title={`رنگ صفحه مطالعه: ${THEME_LABEL[readerTheme]}`}
                  className="hidden lg:inline-flex winui-control h-9 px-2.5 rounded-[4px] items-center text-[11.5px] font-medium text-[#1A1A1A] dark:text-white cursor-pointer whitespace-nowrap"
                >
                  {THEME_LABEL[readerTheme]}
                </button>

                {/* Width Toggle */}
                <button
                  type="button"
                  onClick={cycleWidth}
                  title={`عرض متن: ${WIDTH_LABEL[readingWidth]}`}
                  className="hidden xl:inline-flex winui-control h-9 px-2.5 rounded-[4px] items-center gap-1.5 text-[12px] text-[#1A1A1A] dark:text-white cursor-pointer whitespace-nowrap"
                >
                  <Columns2 className="w-3.5 h-3.5 text-[#005FB8] dark:text-[#60CDFF]" aria-hidden="true" />
                  <span>{WIDTH_LABEL[readingWidth]}</span>
                </button>

                {/* Bookmark */}
                <button
                  type="button"
                  onClick={() => onToggleBookmark(article.id, article, displayBlocks)}
                  aria-pressed={isBookmarked}
                  title={isBookmarked ? 'حذف از نشان‌شده‌ها' : 'ذخیره آفلاین'}
                  className={`h-9 px-2.5 sm:px-3 rounded-[4px] inline-flex items-center gap-1.5 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isBookmarked
                      ? 'bg-[#005FB8] text-white dark:bg-[#60CDFF] dark:text-[#0B1220]'
                      : 'winui-control text-[#1A1A1A] dark:text-white'
                  }`}
                >
                  <Bookmark
                    className="w-3.5 h-3.5"
                    fill={isBookmarked ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  <span className="hidden lg:inline">{isBookmarked ? 'ذخیره‌شده' : 'ذخیره'}</span>
                </button>

                {/* Copy link */}
                <button
                  type="button"
                  onClick={handleCopy}
                  title="کپی نشانی مقاله"
                  aria-label="کپی نشانی مقاله"
                  className="winui-control w-9 h-9 rounded-[4px] inline-flex items-center justify-center text-[#1A1A1A] dark:text-white cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-[#005FB8] dark:text-[#60CDFF]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>

                {/* Theme Toggle */}
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={isDark ? 'تم روشن' : 'تم تیره'}
                  className="winui-control w-9 h-9 rounded-[4px] inline-flex items-center justify-center text-[#1A1A1A] dark:text-white cursor-pointer"
                >
                  {isDark ? (
                    <Sun className="w-4 h-4 text-[#60CDFF]" />
                  ) : (
                    <Moon className="w-4 h-4 text-[#005FB8]" />
                  )}
                </button>

                {/* Fullscreen */}
                <button
                  type="button"
                  onClick={() => void handleToggleFullscreen()}
                  aria-label={isFullscreen ? 'خروج از حالت تمام‌صفحه' : 'مطالعه تمام‌صفحه'}
                  title={isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}
                  className="winui-control h-9 px-2.5 rounded-[4px] inline-flex items-center gap-1.5 text-[12px] font-medium text-[#1A1A1A] dark:text-white cursor-pointer"
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-4 h-4 text-[#005FB8] dark:text-[#60CDFF]" />
                  ) : (
                    <Maximize2 className="w-4 h-4 text-[#005FB8] dark:text-[#60CDFF]" />
                  )}
                </button>
              </div>
            </div>
          </header>

          {/* Article Scroll Surface */}
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto no-scrollbar"
          >
            <m.article
              key={article.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className={`mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-12 transition-[max-width] duration-200 ${WIDTH_CLASS[readingWidth]}`}
            >
              {/* Meta Strip */}
              <div className="flex flex-wrap items-center gap-2 text-[12.5px] opacity-80 mb-4">
                <span className="px-2.5 py-0.5 rounded-[4px] bg-[#005FB8]/12 dark:bg-[#60CDFF]/16 text-[#005FB8] dark:text-[#60CDFF] font-semibold">
                  {article.categoryLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  {article.sourceId && (
                    <SourceLogo sourceId={article.sourceId} name={article.source} size="sm" />
                  )}
                  <span>{article.source}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatRelativeTimeFa(article.publishedAt, article.jalaliDate)}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{toFaNum(effectiveReadTime)} دقیقه مطالعه</span>
                {fullData?.fetchedFull && fullData.wordCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{toFaNum(fullData.wordCount)} کلمه</span>
                  </>
                )}
              </div>

              <h1
                id="reader-title"
                dir="rtl"
                className="font-display text-[clamp(1.85rem,4vw,3.1rem)] leading-[1.28] mb-4"
              >
                {article.title}
              </h1>

              <p dir="rtl" className="text-base sm:text-[18.5px] leading-[1.85] opacity-85 mb-6">
                {article.summary || article.subtitle}
              </p>

              {/* Status InfoBar */}
              {(loadingFull || fullData || usedOfflineSnapshot) && (
                <div className="winui-card rounded-[6px] px-4 py-2.5 mb-7 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                  <div className="flex items-center gap-2 text-[#4A4A4A] dark:text-[#D0D0D0]">
                    {loadingFull ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#005FB8] dark:text-[#60CDFF]" aria-hidden="true" />
                        <span>در حال دریافت متن کامل مقاله از «{article.source}»...</span>
                      </>
                    ) : usedOfflineSnapshot ? (
                      <>
                        <WifiOff className="w-3.5 h-3.5 text-[#005FB8] dark:text-[#60CDFF]" aria-hidden="true" />
                        <span>نمایش نسخه ذخیره‌شده برای مطالعه آفلاین.</span>
                      </>
                    ) : fullData?.fetchedFull ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#005FB8] dark:text-[#60CDFF]" aria-hidden="true" />
                        <span>متن کامل مقاله به صورت مستقیم از «{article.source}» دریافت شد.</span>
                      </>
                    ) : (
                      <span>{fullData?.note || 'خلاصه و متن دریافتی از فید نمایش داده می‌شود.'}</span>
                    )}
                  </div>

                  {!loadingFull && safeHref && !fullData?.fetchedFull && (
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#005FB8] dark:text-[#60CDFF] hover:underline whitespace-nowrap"
                    >
                      <span>مطالعه در سایت منبع</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}

              {/* Hero Cover */}
              <figure className="mb-9">
                <div className="aspect-[16/9] w-full rounded-[10px] overflow-hidden winui-card">
                  <EditorialImage
                    src={heroImage}
                    alt={article.title}
                    fallbackTitle={article.title}
                    eager
                    className="w-full h-full object-cover"
                  />
                </div>
                {article.imageCaption && (
                  <figcaption className="mt-2.5 text-xs opacity-75 text-center">
                    {article.imageCaption}
                  </figcaption>
                )}
              </figure>

              {/* Elevated Reading Surface */}
              <div
                dir="rtl"
                className={`rounded-[10px] border p-6 sm:p-10 space-y-6 ${readerCardThemeClass} ${LINE_HEIGHT_CLASS[lineHeight]}`}
                style={{ fontSize: `${fontScale}px` }}
              >
                {displayBlocks.map((block, index) => {
                  if (block.type === 'h2') {
                    return (
                      <h2 key={index} className="font-display text-[1.45em] leading-[1.35] pt-4">
                        {block.text}
                      </h2>
                    );
                  }
                  if (block.type === 'h3') {
                    return (
                      <h3
                        key={index}
                        className="font-bold text-[1.12em] leading-[1.55] text-[#005FB8] dark:text-[#60CDFF] pt-2"
                      >
                        {block.text}
                      </h3>
                    );
                  }
                  if (block.type === 'blockquote') {
                    return (
                      <blockquote
                        key={index}
                        className="pr-5 border-r-[3px] border-[#005FB8] dark:border-[#60CDFF] opacity-90 bg-black/[0.025] dark:bg-white/[0.04] rounded-l-[6px] py-3 pl-4"
                      >
                        {block.text}
                      </blockquote>
                    );
                  }
                  return <p key={index}>{block.text}</p>;
                })}
              </div>

              {/* Mobile quick controls */}
              <div className="sm:hidden mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onSetFontScale((s) => Math.max(15, s - 1))}
                  className="winui-control w-9 h-9 rounded-[4px] flex items-center justify-center"
                  aria-label="کوچک کردن متن"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono tabular-nums w-7 text-center">{fontScale}</span>
                <button
                  type="button"
                  onClick={() => onSetFontScale((s) => Math.min(26, s + 1))}
                  className="winui-control w-9 h-9 rounded-[4px] flex items-center justify-center"
                  aria-label="بزرگ کردن متن"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={cycleReaderTheme}
                  className="winui-control h-9 px-3 rounded-[4px] text-[12px] font-medium"
                >
                  {THEME_LABEL[readerTheme]}
                </button>
                <button
                  type="button"
                  onClick={cycleLineHeight}
                  className="winui-control h-9 px-3 rounded-[4px] text-[12px] font-medium"
                >
                  خطوط
                </button>
                {speechSupported && (
                  <button
                    type="button"
                    onClick={handleToggleSpeech}
                    className="winui-control h-9 px-3 rounded-[4px] inline-flex items-center gap-1.5 text-[12px] font-medium text-[#005FB8] dark:text-[#60CDFF]"
                  >
                    {ttsState === 'playing' ? <Pause className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>خوانش</span>
                  </button>
                )}
              </div>

              {/* Key Takeaways */}
              {article.keyTakeaways.length > 0 && (
                <section className="mt-7 winui-card rounded-[8px] p-5 sm:p-7">
                  <h3 className="font-display text-xl text-[#1A1A1A] dark:text-white mb-4">
                    خلاصه نکات کلیدی
                  </h3>
                  <ol className="space-y-2.5">
                    {article.keyTakeaways.map((point, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-3 text-[14px] leading-relaxed text-[#4A4A4A] dark:text-[#D0D0D0]"
                      >
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#005FB8] dark:text-[#60CDFF] mt-1 shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {/* Author & Source Attribution */}
              <div className="mt-7 winui-card rounded-[8px] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="text-[13px] text-[#5C5C5C] dark:text-[#B4B4B4]">
                  نویسنده:{' '}
                  <span className="text-[#1A1A1A] dark:text-white font-semibold">
                    {article.author}
                  </span>
                </div>

                {safeHref && (
                  <a
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="winui-accent-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-[5px] text-[12.5px] font-semibold whitespace-nowrap"
                  >
                    <span>مطالعه نسخه اصلی در {article.source}</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>

              {/* Prev / Next Navigation */}
              <nav
                aria-label="جابه‌جایی بین مقالات"
                className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 pb-6"
              >
                <button
                  type="button"
                  onClick={onPrev}
                  disabled={!hasPrev}
                  className="winui-card winui-card-interactive rounded-[8px] px-4 py-3.5 flex items-center justify-start gap-2.5 text-[13px] font-medium text-[#1A1A1A] dark:text-white disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4 text-[#005FB8] dark:text-[#60CDFF]" aria-hidden="true" />
                  <span>مقاله قبلی</span>
                </button>

                <button
                  type="button"
                  onClick={onNext}
                  disabled={!hasNext}
                  className="winui-card winui-card-interactive rounded-[8px] px-4 py-3.5 flex items-center justify-end gap-2.5 text-[13px] font-medium text-[#1A1A1A] dark:text-white disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                >
                  <span>مقاله بعدی</span>
                  <ArrowLeft className="w-4 h-4 text-[#005FB8] dark:text-[#60CDFF]" aria-hidden="true" />
                </button>
              </nav>
            </m.article>
          </div>

          {/* Scroll-to-Top */}
          <AnimatePresence>
            {showReaderTop && (
              <m.button
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.14 }}
                onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                aria-label="بازگشت به ابتدای مقاله"
                title="بازگشت به ابتدای مقاله"
                className="winui-control fixed bottom-5 left-5 z-[55] w-10 h-10 rounded-[6px] inline-flex items-center justify-center text-[#005FB8] dark:text-[#60CDFF] cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" aria-hidden="true" />
              </m.button>
            )}
          </AnimatePresence>
        </m.div>
      )}
    </AnimatePresence>
  );
}
