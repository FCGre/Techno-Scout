import { useEffect, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import {
  Download,
  ExternalLink,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { AppUpdateResponse, Article } from '../../shared/types.ts';
import { toFaNum } from '../utils/format.ts';
import {
  exportBookmarksCsv,
  exportBookmarksJson,
  isSafeHttpUrl,
  type LineHeightMode,
  type ReaderSettings,
  type ReaderTheme,
  type ReadingWidth,
} from '../utils/storage.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface SettingsModalProps {
  open: boolean;
  isDark: boolean;
  settings: ReaderSettings;
  bookmarks: string[];
  readCount: number;
  articles: Article[];
  onClose: () => void;
  onToggleTheme: () => void;
  onSetFontScale: (val: number | ((prev: number) => number)) => void;
  onSetReadingWidth: (width: ReadingWidth) => void;
  onSetReaderTheme: (theme: ReaderTheme) => void;
  onSetLineHeight: (mode: LineHeightMode) => void;
  onResetSettings: () => void;
  onClearReadHistory: () => void;
  onNotify: (msg: string) => void;
}

const WIDTH_OPTIONS: Array<{ id: ReadingWidth; label: string }> = [
  { id: 'standard', label: 'متوسط' },
  { id: 'wide', label: 'عریض' },
  { id: 'full', label: 'تمام‌عرض' },
];

const READER_THEME_OPTIONS: Array<{ id: ReaderTheme; label: string }> = [
  { id: 'light', label: 'پیش‌فرض' },
  { id: 'sepia', label: 'کاغذی' },
  { id: 'oled', label: 'تیره عمیق' },
];

const LINE_HEIGHT_OPTIONS: Array<{ id: LineHeightMode; label: string }> = [
  { id: 'compact', label: 'فشرده' },
  { id: 'normal', label: 'معمولی' },
  { id: 'relaxed', label: 'باز' },
];

export function SettingsModal({
  open,
  isDark,
  settings,
  bookmarks,
  readCount,
  articles,
  onClose,
  onToggleTheme,
  onSetFontScale,
  onSetReadingWidth,
  onSetReaderTheme,
  onSetLineHeight,
  onResetSettings,
  onClearReadHistory,
  onNotify,
}: SettingsModalProps) {
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateResponse | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleCheckUpdate = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const res = await fetch('/api/app/update');
      if (!res.ok) throw new Error('failed');
      const data = (await res.json()) as AppUpdateResponse;
      setUpdateInfo(data);
    } catch {
      onNotify('بررسی به‌روزرسانی در دسترس نبود.');
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
        >
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45"
          />

          <m.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto no-scrollbar winui-card winui-acrylic rounded-[10px] p-5 space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.08] dark:border-white/[0.09]">
              <h2 id="settings-title" className="font-display text-[22px] text-[#1A1A1A] dark:text-white">
                تنظیمات و پشتیبان‌گیری
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن تنظیمات"
                className="winui-control w-8 h-8 rounded-[5px] inline-flex items-center justify-center text-[#1A1A1A] dark:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Theme */}
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-semibold text-[#1A1A1A] dark:text-white">پوسته ظاهری</div>
                  <div className="text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8]">
                    {isDark ? 'حالت تیره فعال است' : 'حالت روشن فعال است'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="winui-control h-9 px-3 rounded-[5px] inline-flex items-center gap-2 text-[12px] font-semibold text-[#1A1A1A] dark:text-white cursor-pointer"
                >
                  {isDark ? <Sun className="w-4 h-4 text-[#60CDFF]" /> : <Moon className="w-4 h-4 text-[#005FB8]" />}
                  <span>{isDark ? 'روشن' : 'تیره'}</span>
                </button>
              </div>

              {/* Font scale */}
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-semibold text-[#1A1A1A] dark:text-white">اندازه فونت مطالعه</div>
                  <div className="text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8]">
                    پیش‌فرض باز شدن مقالات تمام‌صفحه
                  </div>
                </div>
                <div className="flex items-center winui-control rounded-[5px] h-9 px-0.5">
                  <button
                    type="button"
                    onClick={() => onSetFontScale((s) => s - 1)}
                    aria-label="کوچک کردن فونت"
                    className="w-8 h-7 rounded-[4px] inline-flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.08] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono text-[12px] tabular-nums">
                    {toFaNum(settings.fontScale)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSetFontScale((s) => s + 1)}
                    aria-label="بزرگ کردن فونت"
                    className="w-8 h-7 rounded-[4px] inline-flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.08] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Reader theme */}
              <div className="space-y-2">
                <div className="text-[13px] font-semibold text-[#1A1A1A] dark:text-white">رنگ کاغذ مطالعه</div>
                <div className="grid grid-cols-3 gap-2">
                  {READER_THEME_OPTIONS.map((opt) => {
                    const active = settings.readerTheme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSetReaderTheme(opt.id)}
                        className={`h-9 rounded-[5px] text-[12px] font-semibold cursor-pointer ${
                          active ? 'winui-accent-btn' : 'winui-control text-[#1A1A1A] dark:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Line height */}
              <div className="space-y-2">
                <div className="text-[13px] font-semibold text-[#1A1A1A] dark:text-white">فاصله خطوط متن</div>
                <div className="grid grid-cols-3 gap-2">
                  {LINE_HEIGHT_OPTIONS.map((opt) => {
                    const active = settings.lineHeight === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSetLineHeight(opt.id)}
                        className={`h-9 rounded-[5px] text-[12px] font-semibold cursor-pointer ${
                          active ? 'winui-accent-btn' : 'winui-control text-[#1A1A1A] dark:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Default reading width */}
              <div className="space-y-2">
                <div className="text-[13px] font-semibold text-[#1A1A1A] dark:text-white">عرض پیش‌فرض متن</div>
                <div className="grid grid-cols-3 gap-2">
                  {WIDTH_OPTIONS.map((opt) => {
                    const active = settings.readingWidth === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSetReadingWidth(opt.id)}
                        className={`h-9 rounded-[5px] text-[12px] font-semibold cursor-pointer ${
                          active ? 'winui-accent-btn' : 'winui-control text-[#1A1A1A] dark:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Export bookmarks */}
              <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.09] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[#1A1A1A] dark:text-white">
                    خروجی نشان‌شده‌ها
                  </span>
                  <span className="text-[11.5px] font-mono tabular-nums text-[#5C5C5C] dark:text-[#A8A8A8]">
                    {toFaNum(bookmarks.length)} مورد
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={bookmarks.length === 0}
                    onClick={() => {
                      exportBookmarksJson(articles, bookmarks);
                      onNotify('فایل JSON نشان‌شده‌ها دانلود شد.');
                    }}
                    className="winui-control h-9 px-3 rounded-[5px] inline-flex items-center justify-center gap-1.5 text-[12px] font-semibold text-[#1A1A1A] dark:text-white disabled:opacity-45 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#005FB8] dark:text-[#60CDFF]" />
                    <span>خروجی JSON</span>
                  </button>
                  <button
                    type="button"
                    disabled={bookmarks.length === 0}
                    onClick={() => {
                      exportBookmarksCsv(articles, bookmarks);
                      onNotify('فایل CSV نشان‌شده‌ها دانلود شد.');
                    }}
                    className="winui-control h-9 px-3 rounded-[5px] inline-flex items-center justify-center gap-1.5 text-[12px] font-semibold text-[#1A1A1A] dark:text-white disabled:opacity-45 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#005FB8] dark:text-[#60CDFF]" />
                    <span>خروجی CSV</span>
                  </button>
                </div>
              </div>

              {/* PWA install & app update check */}
              <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.09] space-y-2">
                <PWAInstallButton fullWidth />

                <button
                  type="button"
                  disabled={checkingUpdate}
                  onClick={() => void handleCheckUpdate()}
                  className="winui-control w-full h-9 px-3 rounded-[5px] inline-flex items-center justify-center gap-2 text-[12px] font-medium text-[#1A1A1A] dark:text-white disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 text-[#005FB8] dark:text-[#60CDFF] ${checkingUpdate ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{checkingUpdate ? 'در حال بررسی...' : 'بررسی نسخه جدید'}</span>
                </button>

                {updateInfo && (
                  <div className="text-[12px] rounded-[5px] border border-black/[0.07] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.03] px-3 py-2 flex items-center justify-between gap-2 text-[#4A4A4A] dark:text-[#CFCFCF]">
                    <span>
                      {updateInfo.updateAvailable
                        ? `نسخه جدید (${updateInfo.latestVersion}) در دسترس است.`
                        : updateInfo.checked
                        ? `شما از آخرین نسخه (${updateInfo.currentVersion}) استفاده می‌کنید.`
                        : `نسخه فعلی: ${updateInfo.currentVersion} — مخزن به‌روزرسانی پیکربندی نشده است.`}
                    </span>
                    {updateInfo.updateAvailable && isSafeHttpUrl(updateInfo.releaseUrl) && (
                      <a
                        href={updateInfo.releaseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#005FB8] dark:text-[#60CDFF] font-semibold shrink-0 hover:underline"
                      >
                        <span>دریافت</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Read history & reset */}
              <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.09] grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={readCount === 0}
                  onClick={() => {
                    onClearReadHistory();
                    onNotify('تاریخچه خبرهای خوانده‌شده پاک شد.');
                  }}
                  className="winui-control h-9 px-3 rounded-[5px] inline-flex items-center justify-center gap-1.5 text-[12px] font-medium text-[#1A1A1A] dark:text-white disabled:opacity-45 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-[#5C5C5C] dark:text-[#A8A8A8]" />
                  <span>پاک‌سازی ({toFaNum(readCount)})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetSettings();
                    onNotify('تنظیمات مطالعه به حالت پیش‌فرض برگشت.');
                  }}
                  className="winui-control h-9 px-3 rounded-[5px] inline-flex items-center justify-center gap-1.5 text-[12px] font-medium text-[#1A1A1A] dark:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#5C5C5C] dark:text-[#A8A8A8]" />
                  <span>بازنشانی پیش‌فرض</span>
                </button>
              </div>
            </div>
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );
}
