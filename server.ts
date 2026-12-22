import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Parser from 'rss-parser';
import { createServer as createViteServer } from 'vite';
import type {
  Article,
  ArticleBlock,
  CategoryId,
  FeedSource,
  FullArticleResponse,
  NewsPageResponse,
  NewsStats,
  RefreshResponse,
} from './shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_FILE = path.resolve(__dirname, 'data', 'news_data.json');
const SOURCES_FILE = path.resolve(__dirname, 'shared', 'sources.json');
const CACHE_FILE = path.resolve(__dirname, 'data', 'rss_cache.json');
const PORT = Number(process.env.PORT) || 3000;

interface RawDataset {
  appName: string;
  appNameEn: string;
  version: string;
  updatedAt: string;
  updatedAtJalali: string;
  description: string;
  categories: Array<{ id: CategoryId; label: string }>;
  feedSources: FeedSource[];
  articles: Article[];
}

const rssParser = new Parser({
  timeout: 7500,
  headers: {
    'User-Agent': 'DidebanTechNewsReader/3.0',
    Accept: 'application/rss+xml, application/xml, text/xml, application/atom+xml',
  },
  customFields: {
    item: [
      ['media:content', 'mediaContent', { keepArray: true }],
      ['media:thumbnail', 'mediaThumbnail', { keepArray: true }],
    ],
  },
});

const CATEGORY_LABELS: Record<Exclude<CategoryId, 'all'>, string> = {
  ai: 'هوش مصنوعی',
  programming: 'برنامه‌نویسی',
  hardware: 'سخت‌افزار',
  cybersecurity: 'امنیت سایبری',
  cloud: 'ابری و آی‌تی',
};

const VALID_CATEGORIES = new Set<string>(['all', 'ai', 'programming', 'hardware', 'cybersecurity', 'cloud']);
const PERSIAN_REGEX = /[\u0600-\u06FF]/;

function readDataset(): RawDataset {
  const raw = fs.readFileSync(DATA_FILE, 'utf-8');
  const dataset = JSON.parse(raw) as RawDataset;
  try {
    if (fs.existsSync(SOURCES_FILE)) {
      const sharedSources = JSON.parse(fs.readFileSync(SOURCES_FILE, 'utf-8')) as FeedSource[];
      if (Array.isArray(sharedSources) && sharedSources.length > 0) {
        dataset.feedSources = sharedSources;
      }
    }
  } catch {
    // Fallback to dataset.feedSources if shared/sources.json is unreadable
  }
  return dataset;
}

interface DiskCachePayload {
  updatedAt: string | null;
  sourcesOnline: number;
  liveArticles: Article[];
  ogImageCache: Record<string, string | null>;
  fullArticles: Record<string, { data: FullArticleResponse; cachedAt: number }>;
}

let diskSaveTimer: ReturnType<typeof setTimeout> | null = null;

function loadDiskCache(): void {
  try {
    if (!fs.existsSync(CACHE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8')) as Partial<DiskCachePayload>;
    if (Array.isArray(raw.liveArticles)) {
      cachedLiveArticles = raw.liveArticles.slice(0, 260);
    }
    if (typeof raw.updatedAt === 'string') lastRefreshIso = raw.updatedAt;
    if (typeof raw.sourcesOnline === 'number') lastSourcesOnline = raw.sourcesOnline;
    if (raw.ogImageCache && typeof raw.ogImageCache === 'object') {
      for (const [k, v] of Object.entries(raw.ogImageCache)) {
        ogImageCache.set(k, v);
      }
    }
    if (raw.fullArticles && typeof raw.fullArticles === 'object') {
      const now = Date.now();
      for (const [k, v] of Object.entries(raw.fullArticles)) {
        if (v && v.data && typeof v.cachedAt === 'number' && now - v.cachedAt < FULL_ARTICLE_CACHE_TTL_MS * 12) {
          fullArticleCache.set(k, v);
        }
      }
    }
  } catch {
    // Ignore corrupted cache file
  }
}

function scheduleDiskCacheSave(): void {
  if (diskSaveTimer) return;
  diskSaveTimer = setTimeout(() => {
    diskSaveTimer = null;
    try {
      const payload: DiskCachePayload = {
        updatedAt: lastRefreshIso,
        sourcesOnline: lastSourcesOnline,
        liveArticles: cachedLiveArticles.slice(0, 260),
        ogImageCache: Object.fromEntries(Array.from(ogImageCache.entries()).slice(-300)),
        fullArticles: Object.fromEntries(Array.from(fullArticleCache.entries()).slice(-80)),
      };
      fs.writeFileSync(CACHE_FILE, JSON.stringify(payload), 'utf-8');
    } catch {
      // Ignore write failures in read-only environments
    }
  }, 800);
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&zwnj;/gi, '\u200c')
    .replace(/&zwj;/gi, '\u200d')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&hellip;/gi, '…')
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : ' ';
    })
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : ' ';
    });
}

function stripHtmlTags(input: string | undefined): string {
  if (!input) return '';
  return decodeHtmlEntities(input.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function getAllowedSourceHosts(dataset: RawDataset): Set<string> {
  const hosts = new Set<string>();
  for (const src of dataset.feedSources) {
    for (const raw of [src.website, src.url]) {
      try {
        const h = new URL(raw).hostname.toLowerCase().replace(/^www\./, '');
        if (h) hosts.add(h);
      } catch {
        // Ignore invalid source URL
      }
    }
  }
  return hosts;
}

function isAllowedArticleUrl(rawUrl: string, allowedHosts: Set<string>): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
      host.includes(':')
    ) {
      return null;
    }
    for (const allowed of allowedHosts) {
      if (host === allowed || host.endsWith(`.${allowed}`)) {
        return parsed;
      }
    }
    return null;
  } catch {
    return null;
  }
}

const fullArticleCache = new Map<string, { data: FullArticleResponse; cachedAt: number }>();
const FULL_ARTICLE_CACHE_TTL_MS = 30 * 60 * 1000;
const NOISE_LINE_REGEX =
  /^(اشتراک|کپی لینک|نظرات|دیدگاه|تبلیغات|منبع:|برچسب‌ها|برچسب|این مطلب|ارسال دیدگاه|ثبت دیدگاه|کانال تلگرام|اینستاگرام|آپارات|بیشتر بخوانید|مطالب مرتبط|ادامه مطلب|تمام حقوق)/i;

function extractStructuredArticle(html: string): { blocks: ArticleBlock[]; leadImage?: string } {
  // Prefer og:image / twitter:image as clean lead image
  let leadImage: string | undefined;
  const ogImgMatch =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["'](https:\/\/[^"']+)["']/i) ??
    html.match(/<meta[^>]+content=["'](https:\/\/[^"']+)["'][^>]+property=["']og:image["']/i) ??
    html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["'](https:\/\/[^"']+)["']/i);
  if (ogImgMatch?.[1]) {
    const safe = sanitizeSafeUrl(ogImgMatch[1], '');
    if (safe && !/logo|icon|avatar|pixel|tracker/i.test(safe)) {
      leadImage = safe;
    }
  }

  // Strip scripts, styles, SVGs, forms, nav, footer, header, comments
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|iframe|form|nav|footer|aside|button|select|textarea)[^>]*>[\s\S]*?<\/\1>/gi, ' ');

  // Try to isolate the largest <article> or <main> region if present
  let scope = cleaned;
  const articleMatches = Array.from(cleaned.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi));
  if (articleMatches.length > 0) {
    articleMatches.sort((a, b) => (b[1]?.length ?? 0) - (a[1]?.length ?? 0));
    const best = articleMatches[0]?.[1];
    if (best && stripHtmlTags(best).length > 350) {
      scope = best;
    }
  } else {
    const mainMatch = cleaned.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    if (mainMatch?.[1] && stripHtmlTags(mainMatch[1]).length > 350) {
      scope = mainMatch[1];
    }
  }

  const blockRegex = /<(h2|h3|blockquote|p)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  const seen = new Set<string>();
  const blocks: ArticleBlock[] = [];
  let match: RegExpExecArray | null;

  while ((match = blockRegex.exec(scope)) !== null) {
    const tag = match[1].toLowerCase() as ArticleBlock['type'];
    const text = stripHtmlTags(match[2]);
    if (!text || !PERSIAN_REGEX.test(text)) continue;

    if (tag === 'p') {
      if (text.length < 38) continue;
      if (NOISE_LINE_REGEX.test(text)) continue;
    } else if (tag === 'h2' || tag === 'h3') {
      if (text.length < 8 || text.length > 160) continue;
      if (NOISE_LINE_REGEX.test(text)) continue;
    } else if (tag === 'blockquote') {
      if (text.length < 20) continue;
    }

    const dedupeKey = text.slice(0, 90);
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    blocks.push({ type: tag, text });
    if (blocks.length >= 60) break;
  }

  return { blocks, leadImage };
}

function sanitizeSafeUrl(rawUrl: string | undefined, fallback: string): string {
  if (!rawUrl) return fallback;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function detectPersianCategory(
  text: string,
  fallback: Exclude<CategoryId, 'all'>
): Exclude<CategoryId, 'all'> {
  const t = text.toLowerCase();
  if (
    /هوش مصنوعی|مدل زبانی|یادگیری ماشین|چت‌جی‌پی‌تی|چت جی پی تی|اپن‌ای‌آی|جمینای|کلاد|دیپ‌سیک|chatgpt|gemini|openai|claude|llm|\bai\b/.test(
      t
    )
  ) {
    return 'ai';
  }
  if (
    /برنامه‌نویسی|برنامه نویسی|کدنویسی|پایتون|جاوااسکریپت|تایپ‌اسکریپت|لاراول|ری‌اکت|الگوریتم|مهندسی نرم‌افزار|python|rust|javascript|typescript|react|github|developer/.test(
      t
    )
  ) {
    return 'programming';
  }
  if (
    /امنیت|هک|هکر|آسیب‌پذیری|باج‌افزار|فیشینگ|حریم خصوصی|رمزنگاری|سایبری|بدافزار|passkey|firewall/.test(
      t
    )
  ) {
    return 'cybersecurity';
  }
  if (
    /رایانش ابری|سرور|شبکه|اینترنت|وای‌فای|استارتاپ|اپراتور|فیبر نوری|لینوکس|داکر|کلود|فناوری اطلاعات|cloud|linux|devops|wi-fi|5g/.test(
      t
    )
  ) {
    return 'cloud';
  }
  if (
    /پردازنده|تراشه|کارت گرافیک|مادربرد|حافظه رم|اس‌اس‌دی|لپ‌تاپ|نمایشگر|مانیتور|موبایل|گوشی|سامسونگ|اپل|اینتل|انویدیا|cpu|gpu|ssd|nvme|amd|intel|nvidia/.test(
      t
    )
  ) {
    return 'hardware';
  }
  return fallback;
}

const BAD_IMAGE_URL_REGEX =
  /s\.w\.org\/images\/core\/emoji|\/emoji\/|wp-smiley|wp-includes\/images|gravatar|pixel|tracker|1x1|feedburner|doubleclick|adsense|favicon|apple-touch-icon|\/icons?\/|badge|sprite|placeholder|blank\.gif|data:image/i;

function isUsableArticleImageUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim().replace(/^http:\/\//i, 'https://');
  const safe = sanitizeSafeUrl(trimmed, '');
  if (!safe) return undefined;
  if (BAD_IMAGE_URL_REGEX.test(safe)) return undefined;
  if (/\.svg(\?|$)/i.test(safe)) return undefined;
  return safe;
}

function extractUrlFromMediaField(field: unknown): string | undefined {
  if (!field) return undefined;
  const arr = Array.isArray(field) ? field : [field];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as { $?: { url?: string; medium?: string; type?: string }; url?: string };
    const candidate = obj.$?.url ?? obj.url;
    const usable = isUsableArticleImageUrl(candidate);
    if (usable) return usable;
  }
  return undefined;
}

function extractImageFromEntry(entry: Record<string, unknown>): string | undefined {
  const enclosure = entry.enclosure as { url?: string; type?: string } | undefined;
  if (enclosure?.url && (!enclosure.type || enclosure.type.startsWith('image/'))) {
    const usable = isUsableArticleImageUrl(enclosure.url);
    if (usable) return usable;
  }

  const fromMediaContent = extractUrlFromMediaField(entry.mediaContent);
  if (fromMediaContent) return fromMediaContent;

  const fromMediaThumb = extractUrlFromMediaField(entry.mediaThumbnail);
  if (fromMediaThumb) return fromMediaThumb;

  const rawHtml = [
    entry['content:encoded'],
    entry.content,
    entry.description,
    entry.summary,
  ]
    .filter(Boolean)
    .map(String)
    .join(' ');

  const imgTagRegex = /<img\b[^>]*>/gi;
  let tagMatch: RegExpExecArray | null;
  while ((tagMatch = imgTagRegex.exec(rawHtml)) !== null) {
    const tag = tagMatch[0];
    // Skip WordPress inline emojis and tiny smiley icons immediately
    if (/wp-smiley|class=["'][^"']*emoji|width=["'](?:[1-9]|[1-6]\d|72)["']/i.test(tag)) {
      continue;
    }
    const srcMatch =
      tag.match(/\bdata-lazy-src=["'](https?:\/\/[^"']+)["']/i) ??
      tag.match(/\bdata-src=["'](https?:\/\/[^"']+)["']/i) ??
      tag.match(/\bsrc=["'](https?:\/\/[^"']+)["']/i);
    const usable = isUsableArticleImageUrl(srcMatch?.[1]);
    if (usable) return usable;
  }

  return undefined;
}

const ogImageCache = new Map<string, string | null>();
let enrichInFlight = false;

async function enrichMissingArticleImages(allowedHosts: Set<string>): Promise<void> {
  if (enrichInFlight) return;
  enrichInFlight = true;
  try {
    const targets = cachedLiveArticles
      .filter((a) => !a.imageUrl && !ogImageCache.has(a.sourceUrl))
      .slice(0, 45);

    const concurrency = 5;
    let cursor = 0;

    async function worker() {
      while (cursor < targets.length) {
        const idx = cursor++;
        const article = targets[idx];
        if (!article) break;

        const validUrl = isAllowedArticleUrl(article.sourceUrl, allowedHosts);
        if (!validUrl) {
          ogImageCache.set(article.sourceUrl, null);
          continue;
        }

        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 5500);
        try {
          const res = await fetch(validUrl.toString(), {
            signal: ctrl.signal,
            redirect: 'follow',
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
              Accept: 'text/html,application/xhtml+xml;q=0.8,*/*;q=0.5',
            },
          });
          if (!res.ok) {
            ogImageCache.set(article.sourceUrl, null);
            continue;
          }
          if (res.url && !isAllowedArticleUrl(res.url, allowedHosts)) {
            ogImageCache.set(article.sourceUrl, null);
            continue;
          }
          const ct = res.headers.get('content-type') ?? '';
          if (!ct.includes('html')) {
            ogImageCache.set(article.sourceUrl, null);
            continue;
          }
          const text = await res.text();
          // Head slice contains og:image/twitter:image
          const head = text.slice(0, 65000);
          const match =
            head.match(/<meta[^>]+property=["']og:image["'][^>]+content=["'](https?:\/\/[^"']+)["']/i) ??
            head.match(/<meta[^>]+content=["'](https?:\/\/[^"']+)["'][^>]+property=["']og:image["']/i) ??
            head.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["'](https?:\/\/[^"']+)["']/i) ??
            head.match(/<meta[^>]+content=["'](https?:\/\/[^"']+)["'][^>]+name=["']twitter:image["']/i);
          const usable = isUsableArticleImageUrl(match?.[1]);
          if (usable && !/logo|default-og|site-icon/i.test(usable)) {
            ogImageCache.set(article.sourceUrl, usable);
            article.imageUrl = usable;
          } else {
            ogImageCache.set(article.sourceUrl, null);
          }
        } catch {
          ogImageCache.set(article.sourceUrl, null);
        } finally {
          clearTimeout(timer);
        }
      }
    }

    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    scheduleDiskCacheSave();
  } finally {
    enrichInFlight = false;
  }
}

function formatDateFa(isoDate: string): string {
  try {
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return 'تازه';
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return 'تازه';
  }
}

let cachedLiveArticles: Article[] = [];
let lastRefreshIso: string | null = null;
let lastSourcesOnline = 0;
let refreshInFlight: Promise<RefreshResponse> | null = null;

async function syncPersianFeeds(): Promise<RefreshResponse> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const dataset = readDataset();
    const allowedSources = dataset.feedSources.filter((src) => {
      try {
        const parsed = new URL(src.url);
        return parsed.protocol === 'https:';
      } catch {
        return false;
      }
    });

    const results = await Promise.allSettled(
      allowedSources.map(async (source) => {
        const feed = await rssParser.parseURL(source.url);
        // Pull deep history (up to 25 items per Persian site) for smooth infinite scroll
        const entries = (feed.items ?? []).slice(0, 25);
        const items: Article[] = [];

        for (const rawEntry of entries) {
          const entry = rawEntry as unknown as Record<string, unknown>;
          const title = stripHtmlTags(String(entry.title ?? ''));
          if (!title || !PERSIAN_REGEX.test(title)) continue;

          const rawSummary = stripHtmlTags(
            String(entry.contentSnippet ?? entry.summary ?? entry.content ?? '')
          );
          const summary =
            rawSummary.slice(0, 260) ||
            `گزارش منتشرشده در وب‌سایت ${source.name}. برای مطالعه کامل روی لینک منبع کلیک کنید.`;
          const fullText = stripHtmlTags(String(entry['content:encoded'] ?? entry.content ?? rawSummary));
          const paragraphs = fullText
            ? fullText
                .split(/\s{2,}|\.\s+(?=[\u0600-\u06FF])/)
                .map((s) => s.trim())
                .filter((s) => s.length > 40)
                .slice(0, 6)
            : [summary];

          const detectedCategory = detectPersianCategory(`${title} ${summary}`, source.category);
          const pubIso = String(entry.isoDate ?? entry.pubDate ?? new Date().toISOString());
          const safeLink = sanitizeSafeUrl(String(entry.link ?? ''), source.website);
          const idHash = crypto.createHash('sha256').update(safeLink).digest('hex').slice(0, 16);
          const idSlug = `${source.id}-${idHash}`;
          const imageUrl = extractImageFromEntry(entry);

          items.push({
            id: idSlug,
            title,
            subtitle: `گزارش منتشرشده در تحریریه ${source.name}`,
            summary,
            content: paragraphs.length > 0 ? paragraphs : [summary],
            keyTakeaways: [
              `منتشرشده در رسانه فارسی «${source.name}»`,
              `دسته‌بندی موضوعی: ${CATEGORY_LABELS[detectedCategory]}`,
            ],
            category: detectedCategory,
            categoryLabel: CATEGORY_LABELS[detectedCategory],
            source: source.name,
            sourceId: source.id,
            author: stripHtmlTags(String(entry.creator ?? entry.author ?? '')) || `تحریریه ${source.name}`,
            publishedAt: pubIso,
            jalaliDate: formatDateFa(pubIso),
            readTimeMinutes: Math.max(2, Math.min(9, Math.round(fullText.split(/\s+/).length / 180) || 3)),
            imageUrl,
            sourceUrl: safeLink,
            tags: [CATEGORY_LABELS[detectedCategory], source.name],
            featured: false,
            isLive: true,
            language: 'fa',
          });
        }

        return items;
      })
    );

    let sourcesSucceeded = 0;
    const collected: Article[] = [];
    for (const result of results) {
      if (result.status === 'fulfilled' && result.value.length > 0) {
        sourcesSucceeded += 1;
        collected.push(...result.value);
      }
    }

    const existingIds = new Set(cachedLiveArticles.map((a) => a.id));
    const addedCount = collected.filter((a) => !existingIds.has(a.id)).length;

    if (collected.length > 0) {
      const deduped = new Map<string, Article>();
      const prevById = new Map(cachedLiveArticles.map((a) => [a.id, a]));
      for (const item of [...collected, ...cachedLiveArticles]) {
        const existing = deduped.get(item.id) ?? prevById.get(item.id);
        if (!item.imageUrl) {
          const cachedOg = ogImageCache.get(item.sourceUrl);
          if (cachedOg) item.imageUrl = cachedOg;
          else if (existing?.imageUrl) item.imageUrl = existing.imageUrl;
        }
        deduped.set(item.id, item);
      }
      const sorted = Array.from(deduped.values()).sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
      cachedLiveArticles = sorted.slice(0, 260);
    }

    // Fire-and-forget polite og:image enrichment for imageless live articles (e.g. Digiato, Toranji)
    const allowedHosts = getAllowedSourceHosts(dataset);
    void enrichMissingArticleImages(allowedHosts);

    lastRefreshIso = new Date().toISOString();
    lastSourcesOnline = sourcesSucceeded;
    scheduleDiskCacheSave();

    return {
      addedCount,
      totalLiveCount: cachedLiveArticles.length,
      sourcesChecked: allowedSources.length,
      sourcesSucceeded,
      updatedAt: lastRefreshIso,
    };
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

function getAllMergedArticles(dataset: RawDataset): Article[] {
  const seenTitles = new Set<string>();
  const combined: Article[] = [];

  // Keep featured curated articles with high-res generated photography leading the front page
  const curatedLead = dataset.articles.slice(0, 5);
  const curatedArchive = dataset.articles.slice(5).sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  // Live RSS sorted newest -> oldest, followed by older curated archive
  for (const article of [...curatedLead, ...cachedLiveArticles, ...curatedArchive]) {
    const key = article.title.trim();
    if (seenTitles.has(key)) continue;
    seenTitles.add(key);
    combined.push(article);
  }
  return combined;
}

function computeStats(articles: Article[]): NewsStats {
  const byCategory: Record<Exclude<CategoryId, 'all'>, number> = {
    ai: 0,
    programming: 0,
    hardware: 0,
    cybersecurity: 0,
    cloud: 0,
  };
  const bySource: Record<string, number> = {};

  for (const a of articles) {
    byCategory[a.category] = (byCategory[a.category] ?? 0) + 1;
    if (a.sourceId) {
      bySource[a.sourceId] = (bySource[a.sourceId] ?? 0) + 1;
    }
  }

  return {
    totalAll: articles.length,
    liveCount: cachedLiveArticles.length,
    sourcesOnline: lastSourcesOnline,
    byCategory,
    bySource,
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/news', (req, res) => {
    try {
      const dataset = readDataset();
      const allArticles = getAllMergedArticles(dataset);
      const stats = computeStats(allArticles);

      const rawCategory = String(req.query.category ?? 'all');
      const category = VALID_CATEGORIES.has(rawCategory) ? (rawCategory as CategoryId) : 'all';
      const source = typeof req.query.source === 'string' ? req.query.source.trim().slice(0, 64) : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase().slice(0, 120) : '';
      const savedIdsRaw = typeof req.query.ids === 'string' ? req.query.ids.trim() : '';
      const savedIds = savedIdsRaw ? new Set(savedIdsRaw.split(',').filter(Boolean).slice(0, 200)) : null;

      const offsetParam = Number.parseInt(String(req.query.offset ?? '0'), 10);
      const limitParam = Number.parseInt(String(req.query.limit ?? '18'), 10);
      const offset = Number.isFinite(offsetParam) && offsetParam >= 0 ? offsetParam : 0;
      const limit = Number.isFinite(limitParam) ? Math.min(40, Math.max(1, limitParam)) : 18;

      const filtered = allArticles.filter((article) => {
        if (savedIds && !savedIds.has(article.id)) return false;
        if (category !== 'all' && article.category !== category) return false;
        if (source && article.sourceId !== source) return false;
        if (q) {
          const hay = `${article.title} ${article.subtitle} ${article.summary} ${article.source} ${article.categoryLabel} ${article.tags.join(' ')}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      });

      const pageArticles = filtered.slice(offset, offset + limit);
      const nextOffset = offset + pageArticles.length < filtered.length ? offset + pageArticles.length : null;

      const payload: NewsPageResponse = {
        appName: dataset.appName,
        appNameEn: dataset.appNameEn,
        version: dataset.version,
        updatedAt: lastRefreshIso ?? dataset.updatedAt,
        updatedAtJalali: dataset.updatedAtJalali,
        description: dataset.description,
        categories: dataset.categories,
        feedSources: dataset.feedSources,
        articles: pageArticles,
        total: filtered.length,
        offset,
        limit,
        hasMore: nextOffset !== null,
        nextOffset,
        stats,
      };
      res.json(payload);
    } catch (err) {
      console.error('Failed to read dataset:', err);
      res.status(500).json({ error: 'خطا در خواندن فهرست اخبار' });
    }
  });

  app.post('/api/feeds/refresh', async (_req, res) => {
    try {
      const payload = await syncPersianFeeds();
      res.json(payload);
    } catch (err) {
      console.error('RSS refresh error:', err);
      res.status(500).json({ error: 'خطا در همگام‌سازی منابع فارسی' });
    }
  });

  app.get('/api/article/full', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 1200) {
      res.status(400).json({ error: 'نشانی مقاله معتبر نیست' });
      return;
    }

    const dataset = readDataset();
    const allowedHosts = getAllowedSourceHosts(dataset);
    const validatedUrl = isAllowedArticleUrl(rawUrl, allowedHosts);

    if (!validatedUrl) {
      res.status(403).json({
        url: rawUrl,
        fetchedFull: false,
        blocks: [],
        wordCount: 0,
        readTimeMinutes: 0,
        note: 'دامنه این مقاله در فهرست رسانه‌های متصل نیست.',
      } satisfies FullArticleResponse);
      return;
    }

    const cacheKey = validatedUrl.toString();
    const cached = fullArticleCache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < FULL_ARTICLE_CACHE_TTL_MS) {
      res.json(cached.data);
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(cacheKey, {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.5',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      // Verify final URL after redirects is still within trusted hosts
      if (response.url) {
        const finalCheck = isAllowedArticleUrl(response.url, allowedHosts);
        if (!finalCheck) {
          throw new Error('Disallowed redirect host');
        }
      }

      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        throw new Error('Unsupported content type');
      }

      const rawText = await response.text();
      const html = rawText.length > 1_800_000 ? rawText.slice(0, 1_800_000) : rawText;
      const { blocks, leadImage } = extractStructuredArticle(html);
      const wordCount = blocks.reduce((acc, b) => acc + b.text.split(/\s+/).filter(Boolean).length, 0);
      const fetchedFull = blocks.length >= 2 && wordCount >= 80;

      const payload: FullArticleResponse = {
        url: cacheKey,
        fetchedFull,
        blocks: fetchedFull ? blocks : [],
        leadImage,
        wordCount,
        readTimeMinutes: Math.max(1, Math.round(wordCount / 180)),
        note: fetchedFull
          ? undefined
          : 'سایت منبع متن کامل را به صورت مستقیم ارائه نداد؛ خلاصه فید نمایش داده می‌شود.',
      };

      if (fullArticleCache.size >= 120) {
        const oldestKey = fullArticleCache.keys().next().value;
        if (oldestKey) fullArticleCache.delete(oldestKey);
      }
      fullArticleCache.set(cacheKey, { data: payload, cachedAt: Date.now() });
      scheduleDiskCacheSave();

      res.json(payload);
    } catch {
      res.json({
        url: cacheKey,
        fetchedFull: false,
        blocks: [],
        wordCount: 0,
        readTimeMinutes: 0,
        note: 'دریافت مستقیم متن کامل از سایت منبع در دسترس نبود؛ می‌توانید از نسخه منبع اصلی استفاده کنید.',
      } satisfies FullArticleResponse);
    } finally {
      clearTimeout(timeoutId);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use('/src/assets', express.static(path.resolve(__dirname, 'src/assets'), {
      maxAge: '7d',
      etag: true,
    }));
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use('/assets', express.static(path.join(distDir, 'assets'), {
      maxAge: '365d',
      immutable: true,
    }));
    app.use('/src/assets', express.static(path.join(distDir, 'src/assets'), {
      maxAge: '30d',
      etag: true,
    }));
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  loadDiskCache();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DidebanTech server running on http://0.0.0.0:${PORT} (cached=${cachedLiveArticles.length})`);
    syncPersianFeeds()
      .then((r) => {
        console.log(
          `Deep Persian RSS sync complete: ${r.totalLiveCount} live articles from ${r.sourcesSucceeded}/${r.sourcesChecked} sources`
        );
      })
      .catch(() => {
        console.log('Initial RSS sync deferred; curated Persian archive active.');
      });
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
