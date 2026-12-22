import type { RefObject } from 'react';
import { m } from 'framer-motion';
import { Bookmark, Check, RefreshCw } from 'lucide-react';
import type { Article } from '../../shared/types.ts';
import { formatRelativeTimeFa, toFaNum } from '../utils/format.ts';
import { EditorialImage } from './EditorialImage.tsx';
import { HighlightText } from './HighlightText.tsx';
import { SourceLogo } from './SourceLogo.tsx';

interface ArchiveGridProps {
  heading: string;
  displayedCount: number;
  totalFiltered: number;
  articles: Article[];
  pageSize: number;
  bookmarks: string[];
  readIds: Set<string>;
  searchQuery?: string;
  hasMore: boolean;
  loadingMore: boolean;
  sentinelRef: RefObject<HTMLDivElement | null>;
  onOpen: (article: Article) => void;
  onToggleBookmark: (id: string, article?: Article) => void;
  onFilterBySource: (sourceId: string) => void;
  onLoadMore: () => void;
}

export function ArchiveGrid({
  heading,
  displayedCount,
  totalFiltered,
  articles,
  pageSize,
  bookmarks,
  readIds,
  searchQuery,
  hasMore,
  loadingMore,
  sentinelRef,
  onOpen,
  onToggleBookmark,
  onFilterBySource,
  onLoadMore,
}: ArchiveGridProps) {
  return (
    <section aria-labelledby="archive-heading" className="space-y-3.5">
      <div className="flex items-baseline justify-between px-0.5">
        <h2 id="archive-heading" className="font-display text-[23px] text-[#1A1A1A] dark:text-white">
          {heading}
        </h2>
        <span className="text-[12px] font-mono tabular-nums text-[#5C5C5C] dark:text-[#A8A8A8]">
          نمایش {displayedCount} از {totalFiltered}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {articles.map((article, idx) => {
          const saved = bookmarks.includes(article.id);
          const isRead = readIds.has(article.id);
          return (
            <m.article
              key={article.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.18,
                delay: Math.min((idx % pageSize) * 0.012, 0.12),
                ease: [0.22, 1, 0.36, 1],
              }}
              className="winui-card winui-card-interactive archive-card-cv rounded-[8px] p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-4 flex-1">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8] mb-1.5">
                    <span className="font-semibold text-[#005FB8] dark:text-[#60CDFF]">
                      {article.categoryLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    {article.sourceId ? (
                      <button
                        type="button"
                        onClick={() => onFilterBySource(article.sourceId!)}
                        className="inline-flex items-center gap-1 font-medium text-[#2A2A2A] dark:text-[#EAEAEA] hover:text-[#005FB8] dark:hover:text-[#60CDFF] transition-colors cursor-pointer"
                      >
                        <SourceLogo sourceId={article.sourceId} name={article.source} size="xs" />
                        <span>{article.source}</span>
                      </button>
                    ) : (
                      <span className="font-medium text-[#2A2A2A] dark:text-[#EAEAEA]">
                        {article.source}
                      </span>
                    )}
                    {isRead && (
                      <span className="inline-flex items-center gap-0.5 text-[10.5px] font-medium text-[#005FB8] dark:text-[#60CDFF] bg-[#005FB8]/8 dark:bg-[#60CDFF]/12 px-1.5 py-[1px] rounded-[3px]">
                        <Check className="w-3 h-3" aria-hidden="true" />
                        خوانده‌شده
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpen(article)}
                    className="group text-right w-full cursor-pointer"
                  >
                    <h3
                      className={`font-display text-[19px] leading-[1.35] group-hover:text-[#005FB8] dark:group-hover:text-[#60CDFF] transition-colors mb-1.5 line-clamp-2 ${
                        isRead ? 'text-[#5C5C5C] dark:text-[#B4B4B4]' : 'text-[#1A1A1A] dark:text-white'
                      }`}
                    >
                      <HighlightText text={article.title} query={searchQuery} />
                    </h3>

                    <p className="text-[12.5px] leading-relaxed text-[#4A4A4A] dark:text-[#C0C0C0] line-clamp-2">
                      <HighlightText text={article.summary} query={searchQuery} />
                    </p>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpen(article)}
                  className="group w-24 sm:w-28 aspect-[4/3] rounded-[7px] overflow-hidden bg-[#0F172A] shrink-0 cursor-pointer"
                  aria-label={`مطالعه ${article.title}`}
                >
                  <EditorialImage
                    src={article.imageUrl}
                    alt={article.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </button>
              </div>

              <div className="pt-2.5 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between text-[11.5px] text-[#5C5C5C] dark:text-[#A8A8A8]">
                <span className="tabular-nums">
                  {formatRelativeTimeFa(article.publishedAt, article.jalaliDate)} · {toFaNum(article.readTimeMinutes)} دقیقه
                </span>

                <button
                  type="button"
                  onClick={() => onToggleBookmark(article.id, article)}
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
            </m.article>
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
              onClick={onLoadMore}
              className="winui-control px-6 py-2.5 rounded-[5px] text-[12.5px] font-semibold text-[#1A1A1A] dark:text-white cursor-pointer"
            >
              بارگذاری خبرهای قدیمی‌تر ({toFaNum(Math.max(0, totalFiltered - displayedCount))} باقی‌مانده)
            </button>
          </div>
        )}

        {!hasMore && displayedCount > 0 && (
          <div className="winui-card rounded-[8px] py-3.5 text-center text-[12px] text-[#5C5C5C] dark:text-[#A8A8A8]">
            پایان آرشیو — همه {toFaNum(totalFiltered)} خبر نمایش داده شد
          </div>
        )}
      </div>
    </section>
  );
}
