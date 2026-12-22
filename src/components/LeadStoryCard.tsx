import { m } from 'framer-motion';
import { Bookmark, BookOpen, Check } from 'lucide-react';
import type { Article } from '../../shared/types.ts';
import { formatRelativeTimeFa, toFaNum } from '../utils/format.ts';
import { EditorialImage } from './EditorialImage.tsx';
import { HighlightText } from './HighlightText.tsx';
import { SourceLogo } from './SourceLogo.tsx';

interface LeadStoryCardProps {
  article: Article;
  isBookmarked: boolean;
  isRead: boolean;
  searchQuery?: string;
  onOpen: (article: Article) => void;
  onToggleBookmark: (id: string, article?: Article) => void;
  onFilterBySource: (sourceId: string) => void;
}

export function LeadStoryCard({
  article,
  isBookmarked,
  isRead,
  searchQuery,
  onOpen,
  onToggleBookmark,
  onFilterBySource,
}: LeadStoryCardProps) {
  return (
    <m.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="xl:col-span-8 winui-card winui-card-interactive rounded-[10px] overflow-hidden flex flex-col"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0F172A]">
        <button
          type="button"
          onClick={() => onOpen(article)}
          className="group block w-full h-full cursor-pointer"
          aria-label={`مطالعه ${article.title}`}
        >
          <EditorialImage
            src={article.imageUrl}
            alt={article.title}
            eager
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent pointer-events-none" />
        </button>

        <div className="absolute top-3.5 right-3.5 flex items-center gap-2 pointer-events-none">
          <span className="winui-glass-badge px-3 py-1 rounded-full text-[11.5px] font-semibold">
            {article.categoryLabel}
          </span>
          <span className="winui-glass-badge px-2.5 py-1 rounded-full text-[11px] font-medium">
            تیتر نخست
          </span>
          {isRead && (
            <span className="winui-glass-badge px-2 py-1 rounded-full text-[10.5px] font-medium inline-flex items-center gap-1">
              <Check className="w-3 h-3" aria-hidden="true" />
              خوانده‌شده
            </span>
          )}
        </div>
      </div>

      <div className="p-5 sm:p-6 flex-1 flex flex-col">
        <div className="flex flex-wrap items-center gap-2 text-[12px] mb-2.5 text-[#5C5C5C] dark:text-[#B4B4B4]">
          {article.sourceId ? (
            <button
              type="button"
              onClick={() => onFilterBySource(article.sourceId!)}
              className="inline-flex items-center gap-1.5 font-semibold text-[#1A1A1A] dark:text-white hover:text-[#005FB8] dark:hover:text-[#60CDFF] transition-colors cursor-pointer"
            >
              <SourceLogo sourceId={article.sourceId} name={article.source} size="sm" />
              <span>{article.source}</span>
            </button>
          ) : (
            <span className="font-semibold text-[#1A1A1A] dark:text-white">{article.source}</span>
          )}
          <span aria-hidden="true">·</span>
          <span>{formatRelativeTimeFa(article.publishedAt, article.jalaliDate)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{toFaNum(article.readTimeMinutes)} دقیقه مطالعه</span>
        </div>

        <button
          type="button"
          onClick={() => onOpen(article)}
          className="group text-right w-full cursor-pointer"
        >
          <h2 className="font-display text-[clamp(1.65rem,3vw,2.6rem)] leading-[1.24] text-[#1A1A1A] dark:text-white group-hover:text-[#005FB8] dark:group-hover:text-[#60CDFF] transition-colors mb-3">
            <HighlightText text={article.title} query={searchQuery} />
          </h2>
          <p className="text-[13.5px] sm:text-[14.5px] leading-[1.9] text-[#4A4A4A] dark:text-[#C8C8C8] line-clamp-3">
            <HighlightText text={article.summary} query={searchQuery} />
          </p>
        </button>
      </div>

      <div className="px-5 sm:px-6 py-3.5 border-t border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpen(article)}
          className="winui-accent-btn inline-flex items-center gap-2 px-4 py-2 rounded-[5px] text-[12.5px] font-semibold cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
          <span>مطالعه کامل</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleBookmark(article.id, article)}
          aria-pressed={isBookmarked}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-[12px] font-medium cursor-pointer transition-colors ${
            isBookmarked
              ? 'bg-[#005FB8]/12 dark:bg-[#60CDFF]/16 text-[#005FB8] dark:text-[#60CDFF] border border-[#005FB8]/25 dark:border-[#60CDFF]/25'
              : 'winui-control text-[#1A1A1A] dark:text-white'
          }`}
        >
          <Bookmark
            className="w-3.5 h-3.5"
            fill={isBookmarked ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
          <span>{isBookmarked ? 'نشان‌شده' : 'نشان کردن'}</span>
        </button>
      </div>
    </m.article>
  );
}
