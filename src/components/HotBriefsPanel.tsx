import { ArrowDown, Bookmark, Check } from 'lucide-react';
import type { Article } from '../../shared/types.ts';
import { toFaNum } from '../utils/format.ts';
import { EditorialImage } from './EditorialImage.tsx';
import { HighlightText } from './HighlightText.tsx';
import { SourceLogo } from './SourceLogo.tsx';

interface HotBriefsPanelProps {
  articles: Article[];
  bookmarks: string[];
  readIds: Set<string>;
  searchQuery?: string;
  onOpen: (article: Article) => void;
  onToggleBookmark: (id: string, article?: Article) => void;
  onFilterBySource: (sourceId: string) => void;
}

export function HotBriefsPanel({
  articles,
  bookmarks,
  readIds,
  searchQuery,
  onOpen,
  onToggleBookmark,
  onFilterBySource,
}: HotBriefsPanelProps) {
  return (
    <aside className="xl:col-span-4 winui-card rounded-[10px] p-4 flex flex-col">
      <div className="pb-3 mb-3 border-b border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <span className="w-[3px] h-5 rounded-full bg-[#005FB8] dark:bg-[#60CDFF]" aria-hidden="true" />
          <h2 className="font-display text-[22px] leading-none text-[#1A1A1A] dark:text-white">
            سرخط‌های داغ
          </h2>
        </div>
        <span className="px-2 py-0.5 rounded-[4px] border border-[#005FB8]/25 dark:border-[#60CDFF]/25 bg-[#005FB8]/8 dark:bg-[#60CDFF]/10 text-[11px] font-semibold text-[#005FB8] dark:text-[#60CDFF] tabular-nums">
          {toFaNum(articles.length)} خبر برگزیده
        </span>
      </div>

      <ol className="flex flex-col gap-2">
        {articles.map((item, idx) => {
          const saved = bookmarks.includes(item.id);
          const isRead = readIds.has(item.id);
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
                  {item.sourceId ? (
                    <button
                      type="button"
                      onClick={() => onFilterBySource(item.sourceId!)}
                      className="inline-flex items-center gap-1 min-w-0 hover:text-[#005FB8] dark:hover:text-[#60CDFF] transition-colors cursor-pointer"
                    >
                      <SourceLogo sourceId={item.sourceId} name={item.source} size="xs" />
                      <span className="truncate">{item.source}</span>
                    </button>
                  ) : (
                    <span className="truncate">{item.source}</span>
                  )}
                  {isRead && (
                    <Check className="w-3 h-3 text-[#005FB8] dark:text-[#60CDFF] shrink-0" aria-label="خوانده‌شده" />
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onToggleBookmark(item.id, item)}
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
                onClick={() => onOpen(item)}
                className="w-full text-right flex items-start gap-2.5 cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <h3
                    className={`font-display text-[15.5px] leading-[1.35] group-hover:text-[#005FB8] dark:group-hover:text-[#60CDFF] transition-colors line-clamp-2 ${
                      isRead ? 'text-[#5C5C5C] dark:text-[#B0B0B0]' : 'text-[#1A1A1A] dark:text-white'
                    }`}
                  >
                    <HighlightText text={item.title} query={searchQuery} />
                  </h3>
                  <p className="text-[11.5px] leading-[1.6] text-[#5C5C5C] dark:text-[#B4B4B4] line-clamp-1">
                    <HighlightText text={item.summary} query={searchQuery} />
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
  );
}
