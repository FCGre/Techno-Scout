import { useState, type FormEvent } from 'react';
import { m } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { CategoryId, FeedSource, SourceHealth } from '../../shared/types.ts';
import { formatRelativeTimeFa, toFaNum } from '../utils/format.ts';
import { isSafeHttpUrl } from '../utils/storage.ts';
import { SourceLogo } from './SourceLogo.tsx';

interface SourcesViewProps {
  sources: FeedSource[];
  bySource: Record<string, number>;
  sourceHealth?: Record<string, SourceHealth>;
  refreshingSourceId?: string | null;
  onFilterBySource: (sourceId: string) => void;
  onRefreshSource: (sourceId: string) => void;
  onAddSource: (payload: {
    name: string;
    url: string;
    category: Exclude<CategoryId, 'all'>;
    description: string;
  }) => Promise<string | null>;
  onToggleSource: (sourceId: string, enabled: boolean) => void;
  onDeleteSource: (sourceId: string) => void;
}

const CATEGORY_LABEL: Record<Exclude<CategoryId, 'all'>, string> = {
  ai: 'هوش مصنوعی',
  programming: 'برنامه‌نویسی',
  hardware: 'سخت‌افزار',
  cybersecurity: 'امنیت سایبری',
  cloud: 'ابری و آی‌تی',
};

const CATEGORY_OPTIONS: Array<Exclude<CategoryId, 'all'>> = [
  'ai',
  'programming',
  'hardware',
  'cybersecurity',
  'cloud',
];

export function SourcesView({
  sources,
  bySource,
  sourceHealth = {},
  refreshingSourceId = null,
  onFilterBySource,
  onRefreshSource,
  onAddSource,
  onToggleSource,
  onDeleteSource,
}: SourcesViewProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState<Exclude<CategoryId, 'all'>>('ai');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedName = name.trim();
    const trimmedUrl = url.trim();
    if (trimmedName.length < 2) {
      setFormError('نام منبع باید حداقل ۲ نویسه باشد.');
      return;
    }
    if (!trimmedUrl.startsWith('https://')) {
      setFormError('فقط نشانی‌های معتبر HTTPS مجاز هستند.');
      return;
    }
    setSubmitting(true);
    try {
      const errMsg = await onAddSource({
        name: trimmedName,
        url: trimmedUrl,
        category,
        description: description.trim(),
      });
      if (errMsg) {
        setFormError(errMsg);
      } else {
        setName('');
        setUrl('');
        setDescription('');
        setCategory('ai');
        setShowAddForm(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeCount = sources.filter((s) => s.enabled !== false).length;

  return (
    <m.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      {/* WinUI 3 Header Card */}
      <div className="winui-card rounded-[8px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#005FB8] dark:text-[#60CDFF]">
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span>شبکه رسانه‌های فناوری متصل</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl text-[#1A1A1A] dark:text-white leading-tight">
            {toFaNum(activeCount)} منبع فعال از {toFaNum(sources.length)} مرجع
          </h2>
          <p className="text-[13.5px] text-[#5C5C5C] dark:text-[#B8B8B8] leading-relaxed">
            وضعیت همگام‌سازی هر فید به‌صورت زنده پایش می‌شود؛ می‌توانید منابع دلخواه HTTPS خود را اضافه، غیرفعال یا به‌صورت تکی به‌روزرسانی کنید.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="winui-card rounded-[6px] px-4 py-2.5 text-center">
            <div className="font-display text-2xl text-[#005FB8] dark:text-[#60CDFF] tabular-nums leading-none">
              {toFaNum(Object.values(bySource).reduce((a, b) => a + b, 0))}
            </div>
            <div className="text-[11px] text-[#5C5C5C] dark:text-[#A8A8A8] mt-1">مجموع خبرها</div>
          </div>

          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowAddForm((v) => !v);
            }}
            className="winui-accent-btn h-10 px-4 rounded-[5px] inline-flex items-center gap-1.5 text-[12.5px] font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{showAddForm ? 'بستن فرم' : 'افزودن منبع'}</span>
          </button>
        </div>
      </div>

      {/* Add Custom RSS Source Form */}
      {showAddForm && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="winui-card rounded-[8px] p-5 space-y-4 border border-[#005FB8]/25 dark:border-[#60CDFF]/25"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[20px] text-[#1A1A1A] dark:text-white">
              افزودن فید RSS دلخواه
            </h3>
            <span className="text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8]">
              فقط نشانی‌های HTTPS معتبر
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <label className="space-y-1.5 text-[12.5px]">
              <span className="block font-semibold text-[#1A1A1A] dark:text-white">نام رسانه</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً: وبلاگ فنی ..."
                className="winui-input w-full h-9 px-3 rounded-[4px] text-[13px] text-[#1A1A1A] dark:text-white"
              />
            </label>

            <label className="space-y-1.5 text-[12.5px]">
              <span className="block font-semibold text-[#1A1A1A] dark:text-white">دسته‌بندی پیش‌فرض</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Exclude<CategoryId, 'all'>)}
                className="winui-input w-full h-9 px-3 rounded-[4px] text-[13px] text-[#1A1A1A] dark:text-white"
              >
                {CATEGORY_OPTIONS.map((catId) => (
                  <option key={catId} value={catId} className="bg-white dark:bg-[#232730]">
                    {CATEGORY_LABEL[catId]}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-[12.5px] md:col-span-2">
              <span className="block font-semibold text-[#1A1A1A] dark:text-white">نشانی فید RSS یا Atom</span>
              <input
                type="url"
                required
                dir="ltr"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/feed.xml"
                className="winui-input w-full h-9 px-3 rounded-[4px] text-[13px] font-mono text-[#1A1A1A] dark:text-white"
              />
            </label>

            <label className="space-y-1.5 text-[12.5px] md:col-span-2">
              <span className="block font-semibold text-[#1A1A1A] dark:text-white">توضیح کوتاه (اختیاری)</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="موضوع اصلی این منبع خبری..."
                className="winui-input w-full h-9 px-3 rounded-[4px] text-[13px] text-[#1A1A1A] dark:text-white"
              />
            </label>
          </div>

          {formError && (
            <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="winui-control h-9 px-4 rounded-[5px] text-[12.5px] font-medium text-[#1A1A1A] dark:text-white cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="winui-accent-btn h-9 px-4 rounded-[5px] text-[12.5px] font-semibold disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'در حال ثبت...' : 'افزودن و دریافت خبرها'}
            </button>
          </div>
        </form>
      )}

      {/* Sources Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {sources.map((src, idx) => {
          const count = bySource[src.id] ?? 0;
          const isEnabled = src.enabled !== false;
          const health = sourceHealth[src.id];
          const isRefreshingOne = refreshingSourceId === src.id;
          const safeWebsite = isSafeHttpUrl(src.website) ? src.website : undefined;

          return (
            <m.article
              key={src.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: Math.min(idx * 0.02, 0.18) }}
              className={`winui-card winui-card-interactive rounded-[8px] p-4 sm:p-5 flex flex-col justify-between gap-3.5 ${
                !isEnabled ? 'opacity-65' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <SourceLogo sourceId={src.id} name={src.name} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display text-[20px] leading-tight text-[#1A1A1A] dark:text-white truncate">
                        {src.name}
                      </h3>
                      {src.isCustom && (
                        <span className="px-1.5 py-0.5 rounded-[4px] border border-[#005FB8]/25 dark:border-[#60CDFF]/25 bg-[#005FB8]/10 dark:bg-[#60CDFF]/12 text-[10.5px] font-semibold text-[#005FB8] dark:text-[#60CDFF]">
                          دلخواه
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8] mt-0.5">
                      <span className="font-medium text-[#005FB8] dark:text-[#60CDFF]">
                        {CATEGORY_LABEL[src.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{toFaNum(count)} خبر</span>
                    </div>
                  </div>
                </div>

                {/* Enable/Disable Flat Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={isEnabled}
                  aria-label={isEnabled ? `غیرفعال کردن ${src.name}` : `فعال کردن ${src.name}`}
                  onClick={() => onToggleSource(src.id, !isEnabled)}
                  className={`h-7 px-2.5 rounded-[5px] text-[11px] font-semibold shrink-0 cursor-pointer transition-colors ${
                    isEnabled
                      ? 'bg-[#005FB8]/12 dark:bg-[#60CDFF]/14 text-[#005FB8] dark:text-[#60CDFF] border border-[#005FB8]/25 dark:border-[#60CDFF]/25'
                      : 'winui-control text-[#5C5C5C] dark:text-[#A8A8A8]'
                  }`}
                >
                  {isEnabled ? 'فعال' : 'غیرفعال'}
                </button>
              </div>

              <p className="text-[12.5px] text-[#4A4A4A] dark:text-[#C4C4C4] leading-relaxed line-clamp-2">
                {src.description}
              </p>

              {/* Health Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C5C5C] dark:text-[#A8A8A8] bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06] rounded-[5px] px-2.5 py-1.5">
                {health?.lastStatus === 'ok' || health?.lastStatus === 'not_modified' ? (
                  <span className="inline-flex items-center gap-1.5 text-[#0F766E] dark:text-[#5EEAD4] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {health.lastStatus === 'not_modified' ? 'به‌روز (بدون تغییر)' : `سالم · ${toFaNum(health.itemCount)} خبر تازه`}
                    </span>
                  </span>
                ) : health?.lastStatus === 'error' ? (
                  <span className="inline-flex items-center gap-1.5 text-[#B91C1C] dark:text-[#FCA5A5] font-medium truncate">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">خطا در همگام‌سازی</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>آماده بررسی</span>
                  </span>
                )}

                {health?.lastFetchedAt && (
                  <span className="tabular-nums">
                    {formatRelativeTimeFa(health.lastFetchedAt, 'تازه')}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-black/[0.06] dark:border-white/[0.07]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onFilterBySource(src.id)}
                    className="winui-accent-btn inline-flex items-center gap-1.5 h-8 px-3 rounded-[5px] text-[12px] font-semibold cursor-pointer"
                  >
                    <span>خبرها</span>
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    disabled={!isEnabled || isRefreshingOne}
                    onClick={() => onRefreshSource(src.id)}
                    title={`به‌روزرسانی ${src.name}`}
                    aria-label={`به‌روزرسانی ${src.name}`}
                    className="winui-control w-8 h-8 rounded-[5px] inline-flex items-center justify-center text-[#1A1A1A] dark:text-white disabled:opacity-45 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 text-[#005FB8] dark:text-[#60CDFF] ${isRefreshingOne ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {src.isCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteSource(src.id)}
                      title={`حذف ${src.name}`}
                      aria-label={`حذف ${src.name}`}
                      className="winui-control w-8 h-8 rounded-[5px] inline-flex items-center justify-center text-[#B91C1C] dark:text-[#FCA5A5] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}

                  {safeWebsite && (
                    <a
                      href={safeWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="winui-control inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[5px] text-[11.5px] font-medium text-[#1A1A1A] dark:text-white"
                    >
                      <span>وب‌سایت</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#5C5C5C] dark:text-[#A8A8A8]" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </m.article>
          );
        })}
      </div>
    </m.section>
  );
}
