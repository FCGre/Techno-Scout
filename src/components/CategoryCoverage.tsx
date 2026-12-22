import type { CategoryId } from '../../shared/types.ts';
import { toFaNum } from '../utils/format.ts';

export interface CategoryBreakdownItem {
  id: Exclude<CategoryId, 'all'>;
  label: string;
  count: number;
  pct: number;
}

interface CategoryCoverageProps {
  totalAll: number;
  items: CategoryBreakdownItem[];
  onSelectCategory: (id: Exclude<CategoryId, 'all'>) => void;
}

export function CategoryCoverage({ totalAll, items, onSelectCategory }: CategoryCoverageProps) {
  return (
    <section aria-label="توزیع موضوعی آرشیو" className="winui-card rounded-[10px] p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h2 className="font-display text-[20px] text-[#1A1A1A] dark:text-white">
          پوشش موضوعی آرشیو زنده
        </h2>
        <span className="text-[12px] text-[#5C5C5C] dark:text-[#A8A8A8] tabular-nums">
          مجموع {toFaNum(totalAll)} خبر فارسی
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {items.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelectCategory(cat.id)}
            className="group text-right space-y-2 p-3 rounded-[7px] bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07] hover:border-[#005FB8]/35 dark:hover:border-[#60CDFF]/35 hover:bg-white dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[12.5px] font-semibold text-[#1A1A1A] dark:text-white group-hover:text-[#005FB8] dark:group-hover:text-[#60CDFF] transition-colors">
                {cat.label}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[#5C5C5C] dark:text-[#A8A8A8]">
                {toFaNum(cat.pct)}٪
              </span>
            </div>
            <div className="h-[5px] w-full rounded-full bg-black/[0.08] dark:bg-white/[0.1] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#005FB8] dark:bg-[#60CDFF] transition-all duration-300"
                style={{ width: `${Math.max(10, cat.pct)}%` }}
              />
            </div>
            <div className="text-[11px] text-[#5C5C5C] dark:text-[#9E9E9E] tabular-nums">
              {toFaNum(cat.count)} مقاله
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
