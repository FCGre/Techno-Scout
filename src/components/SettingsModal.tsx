import { useEffect } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Download, Minus, Moon, Plus, RotateCcw, Sun, Trash2, X } from 'lucide-react';
import type { Article } from '../../shared/types.ts';
import { toFaNum } from '../utils/format.ts';
import {
  exportBookmarksCsv,
  exportBookmarksJson,
  type ReaderSettings,
  type ReadingWidth,
} from '../utils/storage.ts';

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
  onResetSettings: () => void;
  onClearReadHistory: () => void;
  onNotify: (msg: string) => void;
}

const WIDTH_OPTIONS: Array<{ id: ReadingWidth; label: string }> = [
  { id: 'standard', label: 'متوسط' },
  { id: 'wide', label: 'عریض' },
  { id: 'full', label: 'تمام‌عرض' },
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
  onResetSettings,
  onClearReadHistory,
  onNotify,
}: SettingsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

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
            className="relative z-10 w-full max-w-md winui-card winui-acrylic rounded-[10px] p-5 space-y-5"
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

              {/* Default font scale */}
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
