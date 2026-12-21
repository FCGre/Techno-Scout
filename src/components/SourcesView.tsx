import { motion } from 'framer-motion';
import { ArrowLeft, ExternalLink, Globe } from 'lucide-react';
import type { CategoryId, FeedSource } from '../../shared/types.ts';

interface SourcesViewProps {
  sources: FeedSource[];
  bySource: Record<string, number>;
  onFilterBySource: (sourceId: string) => void;
}

const CATEGORY_LABEL: Record<Exclude<CategoryId, 'all'>, string> = {
  ai: 'هوش مصنوعی',
  programming: 'برنامه‌نویسی',
  hardware: 'سخت‌افزار',
  cybersecurity: 'امنیت سایبری',
  cloud: 'ابری و آی‌تی',
};

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
function toFaNum(num: number): string {
  return String(num).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function SourcesView({ sources, bySource, onFilterBySource }: SourcesViewProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-6"
    >
      {/* WinUI 3 Header Card */}
      <div className="winui-card rounded-[8px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#005FB8] dark:text-[#60CDFF]">
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span>شبکه رسانه‌های فناوری متصل</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl text-[#1A1A1A] dark:text-white leading-tight">
            {toFaNum(sources.length)} مرجع رسمی و فارسی فناوری
          </h2>
          <p className="text-[13.5px] text-[#5C5C5C] dark:text-[#B8B8B8] leading-relaxed">
            تمامی خبرها به‌صورت مستقیم از فید RSS رسمی این وب‌سایت‌ها دریافت و برای مطالعه سریع یا تمام‌صفحه آماده می‌شوند.
          </p>
        </div>

        <div className="winui-card rounded-[6px] px-4 py-3 text-center shrink-0">
          <div className="font-display text-3xl text-[#005FB8] dark:text-[#60CDFF] tabular-nums leading-none">
            {toFaNum(Object.values(bySource).reduce((a, b) => a + b, 0))}
          </div>
          <div className="text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8] mt-1">
            مجموع خبرها
          </div>
        </div>
      </div>

      {/* WinUI 3 Settings-Style List Cards Grid (No Horizontal Scrollbars) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {sources.map((src, idx) => {
          const count = bySource[src.id] ?? 0;
          const safeWebsite = src.website.startsWith('https://') ? src.website : undefined;

          return (
            <motion.article
              key={src.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: Math.min(idx * 0.025, 0.2) }}
              className="winui-card winui-card-interactive rounded-[8px] p-4 sm:p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-[6px] bg-[#005FB8]/10 dark:bg-[#60CDFF]/12 text-[#005FB8] dark:text-[#60CDFF] flex items-center justify-center shrink-0 font-display text-xl leading-none">
                    {src.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-[21px] leading-tight text-[#1A1A1A] dark:text-white truncate">
                      {src.name}
                    </h3>
                    <div className="flex items-center gap-2 text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8] mt-0.5">
                      <span className="font-medium text-[#005FB8] dark:text-[#60CDFF]">
                        {CATEGORY_LABEL[src.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{toFaNum(count)} خبر در آرشیو</span>
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-[13px] text-[#4A4A4A] dark:text-[#C4C4C4] leading-relaxed line-clamp-2">
                {src.description}
              </p>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-black/[0.06] dark:border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => onFilterBySource(src.id)}
                  className="winui-accent-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[5px] text-[12px] font-semibold cursor-pointer"
                >
                  <span>مشاهده خبرها</span>
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                {safeWebsite && (
                  <a
                    href={safeWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="winui-control inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium text-[#1A1A1A] dark:text-white transition-colors"
                  >
                    <span>وب‌سایت</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#5C5C5C] dark:text-[#A8A8A8]" aria-hidden="true" />
                  </a>
                )}
              </div>
            </motion.article>
          );
        })}
      </div>
    </motion.section>
  );
}
