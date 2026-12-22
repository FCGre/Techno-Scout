import type { Article, SavedArticleSnapshot } from '../../shared/types.ts';

export type ReadingWidth = 'standard' | 'wide' | 'full';
export type ReaderTheme = 'light' | 'sepia' | 'oled';
export type LineHeightMode = 'compact' | 'normal' | 'relaxed';

export interface ReaderSettings {
  fontScale: number;
  readingWidth: ReadingWidth;
  readerTheme: ReaderTheme;
  lineHeight: LineHeightMode;
}

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  fontScale: 18,
  readingWidth: 'standard',
  readerTheme: 'light',
  lineHeight: 'normal',
};

const SAVED_SNAPSHOTS_KEY = 'didebantech_saved_articles_v1';
const MAX_SAVED_SNAPSHOTS = 100;

export function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJsonStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function loadSavedSnapshots(): Record<string, SavedArticleSnapshot> {
  return loadJsonStorage<Record<string, SavedArticleSnapshot>>(SAVED_SNAPSHOTS_KEY, {});
}

export function saveSavedSnapshots(snapshots: Record<string, SavedArticleSnapshot>): void {
  const entries = Object.entries(snapshots)
    .sort((a, b) => new Date(b[1].savedAt).getTime() - new Date(a[1].savedAt).getTime())
    .slice(0, MAX_SAVED_SNAPSHOTS);
  saveJsonStorage(SAVED_SNAPSHOTS_KEY, Object.fromEntries(entries));
}

export function isSafeHttpUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportBookmarksJson(articles: Article[], bookmarkIds: string[]): void {
  const idSet = new Set(bookmarkIds);
  const saved = articles.filter((a) => idSet.has(a.id));
  const payload = {
    exportedAt: new Date().toISOString(),
    count: saved.length,
    bookmarkIds,
    articles: saved.map((a) => ({
      id: a.id,
      title: a.title,
      source: a.source,
      category: a.categoryLabel,
      jalaliDate: a.jalaliDate,
      sourceUrl: a.sourceUrl,
      summary: a.summary,
    })),
  };
  triggerDownload('dideban-bookmarks.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function exportBookmarksCsv(articles: Article[], bookmarkIds: string[]): void {
  const idSet = new Set(bookmarkIds);
  const saved = articles.filter((a) => idSet.has(a.id));
  const header = ['عنوان', 'منبع', 'دسته‌بندی', 'تاریخ', 'نشانی'].map(escapeCsvCell).join(',');
  const rows = saved.map((a) =>
    [a.title, a.source, a.categoryLabel, a.jalaliDate, a.sourceUrl].map(escapeCsvCell).join(',')
  );
  // UTF-8 BOM ensures Excel renders Persian characters properly
  const csv = `\uFEFF${[header, ...rows].join('\n')}`;
  triggerDownload('dideban-bookmarks.csv', csv, 'text/csv;charset=utf-8');
}
