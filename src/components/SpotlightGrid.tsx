import { m } from 'framer-motion';
import { Bookmark, Check } from 'lucide-react';
import type { Article } from '../../shared/types.ts';
import { formatRelativeTimeFa, toFaNum } from '../utils/format.ts';
import { EditorialImage } from './EditorialImage.tsx';
import { HighlightText } from './HighlightText.tsx';
import { SourceLogo } from './SourceLogo.tsx';

interface SpotlightGridProps {
  articles: Article[];
  bookmarks: string[];
  readIds: Set<string>;
  searchQuery?: string;
  onOpen: (article: Article) => void;
  onToggleBookmark: (id: string, article?: Article) => void;
  onFilterBySource: (sourceId: string) => void;
}

export function SpotlightGrid({
  articles,
  bookmarks,
  readIds,
  searchQuery,
  onOpen,
  onToggleBookmark,
  onFilterBySource,
}: SpotlightGridProps) {
  return (
    <section aria-labelledby="spotlight-heading" className="space-y-3.5">
      <div className="flex items-baseline justify-between px-0.5">
        <h2 id="spotlight-heading" className="font-display text-[24px] text-[#1A1A1A] dark:text-white">
          گزارش‌های ویژه فناوری
        </h2>
        <span className="text-[12px] text-[#5C5C5C] dark:text-[#A8A8A8] tabular-nums">
          {toFaNum(articles.length)} گزارش منتخب
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {articles.map((article, idx) => {
          const saved = bookmarks.includes(article.id);
          const isRead = readIds.has(article.id);
          return (
            <m.article
              key={article.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
              className="winui-card winui-card-interactive rounded-[10px] overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0F172A]">
                <button
                  type="button"
                  onClick={() => onOpen(article)}
                  className="group block w-full h-full cursor-pointer"
                  aria-label={`مطالعه ${article.title}`}
                >
                  <EditorialImage
                    src={article.imageUrl}
                    alt={article.title}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />
                </button>
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 pointer-events-none">
                  <span className="winui-glass-badge px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                    {article.categoryLabel}
                  </span>
                  {isRead && (
                    <span className="winui-glass-badge px-1.5 py-0.5 rounded-full text-[10.5px] inline-flex items-center gap-1">
                      <Check className="w-3 h-3" aria-hidden="true" />
                      خوانده‌شده
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col">
                <div className="flex items-center gap-1.5 text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8] mb-1.5">
                  {article.sourceId ? (
                    <button
                      type="button"
                      onClick={() => onFilterBySource(article.sourceId!)}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#005FB8] dark:text-[#60CDFF] hover:underline truncate cursor-pointer"
                    >
                      <SourceLogo sourceId={article.sourceId} name={article.source} size="sm" />
                      <span className="truncate">{article.source}</span>
                    </button>
                  ) : (
                    <span className="font-semibold text-[#005FB8] dark:text-[#60CDFF] truncate">
                      {article.source}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpen(article)}
                  className="group text-right w-full cursor-pointer"
                >
                  <h3 className="font-display text-[19.5px] leading-[1.32] text-[#1A1A1A] dark:text-white group-hover:text-[#005FB8] dark:group-hover:text-[#60CDFF] transition-colors mb-2 line-clamp-2">
                    <HighlightText text={article.title} query={searchQuery} />
                  </h3>
                  <p className="text-[12.5px] leading-relaxed text-[#4A4A4A] dark:text-[#C4C4C4] line-clamp-2">
                    <HighlightText text={article.summary} query={searchQuery} />
                  </p>
                </button>
              </div>

              <div className="px-4 py-2.5 border-t border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8]">
                <span className="tabular-nums">
                  {formatRelativeTimeFa(article.publishedAt, article.jalaliDate)} · {toFaNum(article.readTimeMinutes)} دقیقه
                </span>
                <button
                  type="button"
                  onClick={() => onToggleBookmark(article.id, article)}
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
            </m.article>
          );
        })}
      </div>
    </section>
  );
}
