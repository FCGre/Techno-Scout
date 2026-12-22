import express from 'express';
import crypto from 'crypto';
import dns from 'dns/promises';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import * as cheerio from 'cheerio';
import Parser from 'rss-parser';
import { createServer as createViteServer } from 'vite';
import type {
  AppUpdateResponse,
  Article,
  ArticleBlock,
  CategoryId,
  FeedSource,
  FullArticleResponse,
  NewsPageResponse,
  NewsStats,
  RefreshResponse,
  SortOrder,
  SourceHealth,
  TimeRangeFilter,
} from './shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_FILE = path.resolve(__dirname, 'data', 'news_data.json');
const SOURCES_FILE = path.resolve(__dirname, 'shared', 'sources.json');
const CUSTOM_SOURCES_FILE = path.resolve(__dirname, 'data', 'custom_sources.json');
const CACHE_FILE = path.resolve(__dirname, 'data', 'rss_cache.json');
const PORT = Number(process.env.PORT) || 3000;
const APP_VERSION = '1.0.0';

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

interface CustomSourcesStore {
  customSources: FeedSource[];
  disabledIds: string[];
}

interface DiskCachePayload {
  updatedAt: string | null;
  sourcesOnline: number;
  liveArticles: Article[];
  ogImageCache: Record<string, string | null>;
  fullArticles: Record<string, { data: FullArticleResponse; cachedAt: number }>;
  sourceHealth: Record<string, SourceHealth>;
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
const VALID_NON_ALL_CATEGORIES = new Set<string>(['ai', 'programming', 'hardware', 'cybersecurity', 'cloud']);
const PERSIAN_REGEX = /[\u0600-\u06FF]/;
const NOISE_LINE_REGEX =
  /^(اشتراک|کپی لینک|نظرات|دیدگاه|تبلیغات|منبع:|برچسب‌ها|برچسب|این مطلب|ارسال دیدگاه|ثبت دیدگاه|کانال تلگرام|اینستاگرام|آپارات|بیشتر بخوانید|مطالب مرتبط|ادامه مطلب|تمام حقوق)/i;
const BAD_IMAGE_URL_REGEX =
  /s\.w\.org\/images\/core\/emoji|\/emoji\/|wp-smiley|wp-includes\/images|gravatar|pixel|tracker|1x1|feedburner|doubleclick|adsense|favicon|apple-touch-icon|\/icons?\/|badge|sprite|placeholder|blank\.gif|data:image/i;

const FULL_ARTICLE_CACHE_TTL_MS = 30 * 60 * 1000;

const fullArticleCache = new Map<string, { data: FullArticleResponse; cachedAt: number }>();
const ogImageCache = new Map<string, string | null>();
const sourceHealthMap = new Map<string, SourceHealth>();

let cachedLiveArticles: Article[] = [];
let lastRefreshIso: string | null = null;
let lastSourcesOnline = 0;
let refreshInFlight: Promise<RefreshResponse> | null = null;
let enrichInFlight = false;
let diskSaveTimer: ReturnType<typeof setTimeout> | null = null;

function readCustomSourcesStore(): CustomSourcesStore {
  try {
    if (!fs.existsSync(CUSTOM_SOURCES_FILE)) return { customSources: [], disabledIds: [] };
    const parsed = JSON.parse(fs.readFileSync(CUSTOM_SOURCES_FILE, 'utf-8')) as Partial<CustomSourcesStore>;
    return {
      customSources: Array.isArray(parsed.customSources) ? parsed.customSources : [],
      disabledIds: Array.isArray(parsed.disabledIds) ? parsed.disabledIds : [],
    };
  } catch {
    return { customSources: [], disabledIds: [] };
  }
}

function writeCustomSourcesStore(store: CustomSourcesStore): void {
  fs.writeFileSync(CUSTOM_SOURCES_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

function readDataset(): RawDataset {
  const raw = fs.readFileSync(DATA_FILE, 'utf-8');
  const dataset = JSON.parse(raw) as RawDataset;

  let baseSources: FeedSource[] = dataset.feedSources;
  try {
    if (fs.existsSync(SOURCES_FILE)) {
      const sharedSources = JSON.parse(fs.readFileSync(SOURCES_FILE, 'utf-8')) as FeedSource[];
      if (Array.isArray(sharedSources) && sharedSources.length > 0) {
        baseSources = sharedSources;
      }
    }
  } catch {
    // Fallback to dataset.feedSources
  }

  const customStore = readCustomSourcesStore();
  const disabledSet = new Set(customStore.disabledIds);
  const builtIn = baseSources.map((src) => ({
    ...src,
    isCustom: false,
    enabled: !disabledSet.has(src.id),
  }));
  const custom = customStore.customSources.map((src) => ({
    ...src,
    isCustom: true,
    enabled: !disabledSet.has(src.id),
  }));

  dataset.feedSources = [...builtIn, ...custom];
  return dataset;
}

function loadDiskCache(): void {
  try {
    if (!fs.existsSync(CACHE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8')) as Partial<DiskCachePayload>;
    if (Array.isArray(raw.liveArticles)) cachedLiveArticles = raw.liveArticles.slice(0, 300);
    if (typeof raw.updatedAt === 'string') lastRefreshIso = raw.updatedAt;
    if (typeof raw.sourcesOnline === 'number') lastSourcesOnline = raw.sourcesOnline;
    if (raw.ogImageCache && typeof raw.ogImageCache === 'object') {
      for (const [k, v] of Object.entries(raw.ogImageCache)) ogImageCache.set(k, v);
    }
    if (raw.sourceHealth && typeof raw.sourceHealth === 'object') {
      for (const [k, v] of Object.entries(raw.sourceHealth)) sourceHealthMap.set(k, v);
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
    // Ignore corrupted cache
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
        liveArticles: cachedLiveArticles.slice(0, 300),
        ogImageCache: Object.fromEntries(Array.from(ogImageCache.entries()).slice(-350)),
        fullArticles: Object.fromEntries(Array.from(fullArticleCache.entries()).slice(-100)),
        sourceHealth: Object.fromEntries(sourceHealthMap.entries()),
      };
      fs.writeFileSync(CACHE_FILE, JSON.stringify(payload), 'utf-8');
    } catch {
      // Ignore write failures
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

function sanitizeSafeUrl(rawUrl: string | undefined, fallback: string): string {
  if (!rawUrl) return fallback;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    return fallback;
  }
  return fallback;
}

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a = 0, b = 0] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) return true;
    if (lower.startsWith('::ffff:')) return isPrivateOrReservedIp(lower.slice(7));
    return false;
  }
  return true;
}

function parseSafeHttpsFeedUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (!host || host === 'localhost' || host.endsWith('.local') || net.isIP(host) !== 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function assertPublicDns(hostname: string): Promise<boolean> {
  try {
    const results = await dns.lookup(hostname, { all: true, verbatim: true });
    if (!results.length) return false;
    return results.every((r) => !isPrivateOrReservedIp(r.address));
  } catch {
    return false;
  }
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
    if (host === 'localhost' || host.endsWith('.local') || net.isIP(host) !== 0) return null;
    for (const allowed of allowedHosts) {
      if (host === allowed || host.endsWith(`.${allowed}`)) return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function isUsableArticleImageUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim().replace(/^http:\/\//i, 'https://');
  const safe = sanitizeSafeUrl(trimmed, '');
  if (!safe || BAD_IMAGE_URL_REGEX.test(safe) || /\.svg(\?|$)/i.test(safe)) return undefined;
  return safe;
}

// Real DOM extraction with Cheerio
function extractStructuredArticle(html: string): { blocks: ArticleBlock[]; leadImage?: string } {
  const $ = cheerio.load(html);

  const ogCandidate =
    $('meta[property="og:image"]').attr('content') ??
    $('meta[name="twitter:image"]').attr('content');
  let leadImage: string | undefined;
  const usableOg = isUsableArticleImageUrl(ogCandidate);
  if (usableOg && !/logo|icon|avatar|pixel|tracker/i.test(usableOg)) {
    leadImage = usableOg;
  }

  $('script, style, noscript, svg, iframe, form, nav, footer, aside, button, select, textarea, .comments, #comments, .related-posts').remove();

  // Pick the richest <article> or <main> container
  let scope = $('body');
  let bestLen = 0;
  $('article').each((_i, el) => {
    const len = $(el).text().trim().length;
    if (len > bestLen && len > 350) {
      bestLen = len;
      scope = $(el);
    }
  });
  if (bestLen === 0) {
    const mainEl = $('main').first();
    if (mainEl.length && mainEl.text().trim().length > 350) {
      scope = mainEl;
    }
  }

  const seen = new Set<string>();
  const blocks: ArticleBlock[] = [];

  scope.find('h2, h3, blockquote, p').each((_i, el) => {
    if (blocks.length >= 65) return false;
    const tag = el.tagName.toLowerCase() as ArticleBlock['type'];
    const text = $(el).text().replace(/\s+/g, ' ').trim();
    if (!text || !PERSIAN_REGEX.test(text)) return;

    if (tag === 'p') {
      if (text.length < 36 || NOISE_LINE_REGEX.test(text)) return;
    } else if (tag === 'h2' || tag === 'h3') {
      if (text.length < 8 || text.length > 160 || NOISE_LINE_REGEX.test(text)) return;
    } else if (tag === 'blockquote') {
      if (text.length < 20) return;
    }

    const dedupeKey = text.slice(0, 90);
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    blocks.push({ type: tag, text });
  });

  return { blocks, leadImage };
}

function detectPersianCategory(text: string, fallback: Exclude<CategoryId, 'all'>): Exclude<CategoryId, 'all'> {
  const t = text.toLowerCase();
  if (/هوش مصنوعی|مدل زبانی|یادگیری ماشین|چت‌جی‌پی‌تی|اپن‌ای‌آی|جمینای|کلاد|دیپ‌سیک|chatgpt|gemini|openai|claude|llm|\bai\b/.test(t)) {
    return 'ai';
  }
  if (/برنامه‌نویسی|برنامه نویسی|کدنویسی|پایتون|جاوااسکریپت|تایپ‌اسکریپت|لاراول|ری‌اکت|الگوریتم|مهندسی نرم‌افزار|python|rust|javascript|typescript|react|github|developer/.test(t)) {
    return 'programming';
  }
  if (/امنیت|هک|هکر|آسیب‌پذیری|باج‌افزار|فیشینگ|حریم خصوصی|رمزنگاری|سایبری|بدافزار|passkey|firewall/.test(t)) {
    return 'cybersecurity';
  }
  if (/رایانش ابری|سرور|شبکه|اینترنت|وای‌فای|استارتاپ|اپراتور|فیبر نوری|لینوکس|داکر|کلود|فناوری اطلاعات|cloud|linux|devops|wi-fi|5g/.test(t)) {
    return 'cloud';
  }
  if (/پردازنده|تراشه|کارت گرافیک|مادربرد|حافظه رم|اس‌اس‌دی|لپ‌تاپ|نمایشگر|مانیتور|موبایل|گوشی|سامسونگ|اپل|اینتل|انویدیا|cpu|gpu|ssd|nvme|amd|intel|nvidia/.test(t)) {
    return 'hardware';
  }
  return fallback;
}

function extractUrlFromMediaField(field: unknown): string | undefined {
  if (!field) return undefined;
  const arr = Array.isArray(field) ? field : [field];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as { $?: { url?: string }; url?: string };
    const usable = isUsableArticleImageUrl(obj.$?.url ?? obj.url);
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

  const rawHtml = [entry['content:encoded'], entry.content, entry.description, entry.summary]
    .filter(Boolean)
    .map(String)
    .join(' ');
  if (!rawHtml) return undefined;

  const $ = cheerio.load(rawHtml);
  let found: string | undefined;
  $('img').each((_i, el) => {
    const cls = $(el).attr('class') ?? '';
    const w = Number.parseInt($(el).attr('width') ?? '', 10);
    if (/wp-smiley|emoji/i.test(cls) || (Number.isFinite(w) && w > 0 && w <= 72)) return;
    const candidate = $(el).attr('data-lazy-src') ?? $(el).attr('data-src') ?? $(el).attr('src');
    const usable = isUsableArticleImageUrl(candidate);
    if (usable) {
      found = usable;
      return false;
    }
  });
  return found;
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

async function fetchSingleFeedWithConditionalHeaders(
  source: FeedSource
): Promise<{ status: 'ok' | 'not_modified' | 'error'; items: Article[]; etag?: string; lastModified?: string; error?: string }> {
  const safeUrl = parseSafeHttpsFeedUrl(source.url);
  if (!safeUrl) {
    return { status: 'error', items: [], error: 'نشانی فید نامعتبر است' };
  }
  const publicDns = await assertPublicDns(safeUrl.hostname);
  if (!publicDns) {
    return { status: 'error', items: [], error: 'دسترسی به این دامنه مجاز نیست' };
  }

  const prevHealth = sourceHealthMap.get(source.id);
  const headers: Record<string, string> = {
    'User-Agent': 'DidebanTechNewsReader/3.0',
    Accept: 'application/rss+xml, application/xml, text/xml, application/atom+xml',
  };
  if (prevHealth?.etag) headers['If-None-Match'] = prevHealth.etag;
  if (prevHealth?.lastModified) headers['If-Modified-Since'] = prevHealth.lastModified;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(safeUrl.toString(), { signal: ctrl.signal, redirect: 'follow', headers });
    if (res.status === 304) {
      return {
        status: 'not_modified',
        items: [],
        etag: res.headers.get('etag') ?? prevHealth?.etag,
        lastModified: res.headers.get('last-modified') ?? prevHealth?.lastModified,
      };
    }
    if (!res.ok) {
      return { status: 'error', items: [], error: `HTTP ${res.status}` };
    }
    if (res.url && !parseSafeHttpsFeedUrl(res.url)) {
      return { status: 'error', items: [], error: 'تغییر مسیر نامعتبر' };
    }
    const xml = await res.text();
    const feed = await rssParser.parseString(xml);
    const entries = (feed.items ?? []).slice(0, 25);
    const items: Article[] = [];

    for (const rawEntry of entries) {
      const entry = rawEntry as unknown as Record<string, unknown>;
      const title = stripHtmlTags(String(entry.title ?? ''));
      if (!title) continue;
      if (!source.isCustom && !PERSIAN_REGEX.test(title)) continue;

      const rawSummary = stripHtmlTags(String(entry.contentSnippet ?? entry.summary ?? entry.content ?? ''));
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
      const imageUrl = extractImageFromEntry(entry);

      items.push({
        id: `${source.id}-${idHash}`,
        title,
        subtitle: `گزارش منتشرشده در تحریریه ${source.name}`,
        summary,
        content: paragraphs.length > 0 ? paragraphs : [summary],
        keyTakeaways: [
          `منتشرشده در رسانه «${source.name}»`,
          `دسته‌بندی موضوعی: ${CATEGORY_LABELS[detectedCategory]}`,
        ],
        category: detectedCategory,
        categoryLabel: CATEGORY_LABELS[detectedCategory],
        source: source.name,
        sourceId: source.id,
        author: stripHtmlTags(String(entry.creator ?? entry.author ?? '')) || `تحریریه ${source.name}`,
        publishedAt: pubIso,
        jalaliDate: formatDateFa(pubIso),
        readTimeMinutes: Math.max(2, Math.min(10, Math.round(fullText.split(/\s+/).length / 180) || 3)),
        imageUrl,
        sourceUrl: safeLink,
        tags: [CATEGORY_LABELS[detectedCategory], source.name],
        featured: false,
        isLive: true,
        language: 'fa',
      });
    }

    return {
      status: 'ok',
      items,
      etag: res.headers.get('etag') ?? undefined,
      lastModified: res.headers.get('last-modified') ?? undefined,
    };
  } catch (err) {
    return {
      status: 'error',
      items: [],
      error: err instanceof Error ? err.message.slice(0, 80) : 'خطا در دریافت فید',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function enrichMissingArticleImages(allowedHosts: Set<string>): Promise<void> {
  if (enrichInFlight) return;
  enrichInFlight = true;
  try {
    const targets = cachedLiveArticles.filter((a) => !a.imageUrl && !ogImageCache.has(a.sourceUrl)).slice(0, 40);
    let cursor = 0;

    async function worker() {
      while (cursor < targets.length) {
        const article = targets[cursor++];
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
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
              Accept: 'text/html,application/xhtml+xml;q=0.8,*/*;q=0.5',
            },
          });
          if (!res.ok || (res.url && !isAllowedArticleUrl(res.url, allowedHosts))) {
            ogImageCache.set(article.sourceUrl, null);
            continue;
          }
          const ct = res.headers.get('content-type') ?? '';
          if (!ct.includes('html')) {
            ogImageCache.set(article.sourceUrl, null);
            continue;
          }
          const head = (await res.text()).slice(0, 65000);
          const $ = cheerio.load(head);
          const candidate =
            $('meta[property="og:image"]').attr('content') ??
            $('meta[name="twitter:image"]').attr('content');
          const usable = isUsableArticleImageUrl(candidate);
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

    await Promise.all(Array.from({ length: 5 }, () => worker()));
    scheduleDiskCacheSave();
  } finally {
    enrichInFlight = false;
  }
}

async function syncPersianFeeds(onlySourceId?: string): Promise<RefreshResponse> {
  if (!onlySourceId && refreshInFlight) return refreshInFlight;

  const runner = (async () => {
    const dataset = readDataset();
    const targets = dataset.feedSources.filter((src) => {
      if (src.enabled === false) return false;
      if (onlySourceId && src.id !== onlySourceId) return false;
      return Boolean(parseSafeHttpsFeedUrl(src.url));
    });

    const results = await Promise.all(
      targets.map(async (source) => ({
        source,
        outcome: await fetchSingleFeedWithConditionalHeaders(source),
      }))
    );

    let sourcesSucceeded = 0;
    const collected: Article[] = [];
    const nowIso = new Date().toISOString();

    for (const { source, outcome } of results) {
      const prev = sourceHealthMap.get(source.id);
      if (outcome.status === 'ok') {
        sourcesSucceeded += 1;
        collected.push(...outcome.items);
        sourceHealthMap.set(source.id, {
          id: source.id,
          lastFetchedAt: nowIso,
          lastStatus: 'ok',
          itemCount: outcome.items.length,
          etag: outcome.etag,
          lastModified: outcome.lastModified,
        });
      } else if (outcome.status === 'not_modified') {
        sourcesSucceeded += 1;
        sourceHealthMap.set(source.id, {
          id: source.id,
          lastFetchedAt: nowIso,
          lastStatus: 'not_modified',
          itemCount: prev?.itemCount ?? 0,
          etag: outcome.etag ?? prev?.etag,
          lastModified: outcome.lastModified ?? prev?.lastModified,
        });
      } else {
        sourceHealthMap.set(source.id, {
          id: source.id,
          lastFetchedAt: prev?.lastFetchedAt ?? null,
          lastStatus: 'error',
          itemCount: prev?.itemCount ?? 0,
          etag: prev?.etag,
          lastModified: prev?.lastModified,
          error: outcome.error,
        });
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
      cachedLiveArticles = Array.from(deduped.values())
        .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
        .slice(0, 300);
    }

    void enrichMissingArticleImages(getAllowedSourceHosts(dataset));

    lastRefreshIso = nowIso;
    if (!onlySourceId) {
      lastSourcesOnline = sourcesSucceeded;
    } else {
      lastSourcesOnline = Array.from(sourceHealthMap.values()).filter(
        (h) => h.lastStatus === 'ok' || h.lastStatus === 'not_modified'
      ).length;
    }
    scheduleDiskCacheSave();

    return {
      addedCount,
      totalLiveCount: cachedLiveArticles.length,
      sourcesChecked: targets.length,
      sourcesSucceeded,
      updatedAt: lastRefreshIso,
      sourceId: onlySourceId,
    };
  })();

  if (!onlySourceId) {
    refreshInFlight = runner.finally(() => {
      refreshInFlight = null;
    });
    return refreshInFlight;
  }
  return runner;
}

function getAllMergedArticles(dataset: RawDataset): Article[] {
  const disabledSet = new Set(dataset.feedSources.filter((s) => s.enabled === false).map((s) => s.id));
  const seenTitles = new Set<string>();
  const combined: Article[] = [];

  const curatedLead = dataset.articles.slice(0, 5);
  const curatedArchive = dataset.articles
    .slice(5)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  for (const article of [...curatedLead, ...cachedLiveArticles, ...curatedArchive]) {
    if (article.sourceId && disabledSet.has(article.sourceId)) continue;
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
    if (a.sourceId) bySource[a.sourceId] = (bySource[a.sourceId] ?? 0) + 1;
  }
  return {
    totalAll: articles.length,
    liveCount: cachedLiveArticles.length,
    sourcesOnline: lastSourcesOnline,
    byCategory,
    bySource,
  };
}

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/news', (req, res) => {
    try {
      const dataset = readDataset();
      const allArticles = getAllMergedArticles(dataset);
      const stats = computeStats(allArticles);

      const rawCategory = String(req.query.category ?? 'all');
      const category = VALID_CATEGORIES.has(rawCategory) ? (rawCategory as CategoryId) : 'all';
      const source = typeof req.query.source === 'string' ? req.query.source.trim().slice(0, 64) : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase().slice(0, 120) : '';
      const rawRange = String(req.query.range ?? 'all');
      const range: TimeRangeFilter = rawRange === 'today' || rawRange === 'week' ? rawRange : 'all';
      const rawSort = String(req.query.sort ?? 'newest');
      const sort: SortOrder = rawSort === 'shortest' ? 'shortest' : 'newest';

      const savedIdsRaw = typeof req.query.ids === 'string' ? req.query.ids.trim() : '';
      const savedIds = savedIdsRaw ? new Set(savedIdsRaw.split(',').filter(Boolean).slice(0, 200)) : null;

      const nowMs = Date.now();
      const cutoffMs =
        range === 'today'
          ? nowMs - 24 * 3600 * 1000
          : range === 'week'
          ? nowMs - 7 * 24 * 3600 * 1000
          : 0;

      const offsetParam = Number.parseInt(String(req.query.offset ?? '0'), 10);
      const limitParam = Number.parseInt(String(req.query.limit ?? '18'), 10);
      const offset = Number.isFinite(offsetParam) && offsetParam >= 0 ? offsetParam : 0;
      const limit = Number.isFinite(limitParam) ? Math.min(40, Math.max(1, limitParam)) : 18;

      let filtered = allArticles.filter((article) => {
        if (savedIds && !savedIds.has(article.id)) return false;
        if (category !== 'all' && article.category !== category) return false;
        if (source && article.sourceId !== source) return false;
        if (cutoffMs > 0) {
          const ts = new Date(article.publishedAt).getTime();
          if (Number.isFinite(ts) && ts < cutoffMs) return false;
        }
        if (q) {
          const hay = `${article.title} ${article.subtitle} ${article.summary} ${article.source} ${article.categoryLabel} ${article.tags.join(' ')}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      });

      if (sort === 'shortest') {
        filtered = [...filtered].sort((a, b) => a.readTimeMinutes - b.readTimeMinutes);
      }

      const pageArticles = filtered.slice(offset, offset + limit);
      const nextOffset = offset + pageArticles.length < filtered.length ? offset + pageArticles.length : null;

      const payload: NewsPageResponse = {
        appName: dataset.appName,
        appNameEn: dataset.appNameEn,
        version: APP_VERSION,
        updatedAt: lastRefreshIso ?? dataset.updatedAt,
        updatedAtJalali: dataset.updatedAtJalali,
        description: dataset.description,
        categories: dataset.categories,
        feedSources: dataset.feedSources,
        sourceHealth: Object.fromEntries(sourceHealthMap.entries()),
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

  app.get('/api/sources', (_req, res) => {
    try {
      const dataset = readDataset();
      res.json({
        sources: dataset.feedSources,
        health: Object.fromEntries(sourceHealthMap.entries()),
      });
    } catch {
      res.status(500).json({ error: 'خطا در دریافت فهرست منابع' });
    }
  });

  app.post('/api/sources', async (req, res) => {
    try {
      const body = req.body as Partial<FeedSource>;
      const name = String(body.name ?? '').trim().slice(0, 60);
      const url = String(body.url ?? '').trim().slice(0, 500);
      const description = String(body.description ?? '').trim().slice(0, 180) || 'فید خبری افزوده‌شده توسط کاربر';
      const rawCat = String(body.category ?? 'ai');
      const category = (VALID_NON_ALL_CATEGORIES.has(rawCat) ? rawCat : 'ai') as Exclude<CategoryId, 'all'>;

      if (!name || name.length < 2) {
        res.status(400).json({ error: 'نام منبع باید حداقل ۲ نویسه باشد.' });
        return;
      }
      const parsedUrl = parseSafeHttpsFeedUrl(url);
      if (!parsedUrl) {
        res.status(400).json({ error: 'فقط نشانی‌های معتبر HTTPS مجاز هستند.' });
        return;
      }
      const isPublic = await assertPublicDns(parsedUrl.hostname);
      if (!isPublic) {
        res.status(400).json({ error: 'دامنه واردشده مجاز یا در دسترس نیست.' });
        return;
      }

      const idHash = crypto.createHash('sha256').update(parsedUrl.toString()).digest('hex').slice(0, 8);
      const newSource: FeedSource = {
        id: `custom-${idHash}`,
        name,
        category,
        url: parsedUrl.toString(),
        website: parsedUrl.origin,
        description,
        isCustom: true,
        enabled: true,
      };

      const store = readCustomSourcesStore();
      if (store.customSources.some((s) => s.id === newSource.id)) {
        res.status(409).json({ error: 'این فید قبلاً اضافه شده است.' });
        return;
      }
      store.customSources.push(newSource);
      writeCustomSourcesStore(store);

      void syncPersianFeeds(newSource.id);
      res.status(201).json({ source: newSource });
    } catch {
      res.status(500).json({ error: 'افزودن منبع جدید ناموفق بود.' });
    }
  });

  app.patch('/api/sources/:id', (req, res) => {
    const id = String(req.params.id ?? '').trim().slice(0, 64);
    const enabled = Boolean((req.body as { enabled?: boolean })?.enabled);
    if (!id) {
      res.status(400).json({ error: 'شناسه منبع نامعتبر است.' });
      return;
    }
    const dataset = readDataset();
    if (!dataset.feedSources.some((s) => s.id === id)) {
      res.status(404).json({ error: 'منبع پیدا نشد.' });
      return;
    }
    const store = readCustomSourcesStore();
    const disabled = new Set(store.disabledIds);
    if (enabled) disabled.delete(id);
    else disabled.add(id);
    store.disabledIds = Array.from(disabled);
    writeCustomSourcesStore(store);
    res.json({ id, enabled });
  });

  app.delete('/api/sources/:id', (req, res) => {
    const id = String(req.params.id ?? '').trim().slice(0, 64);
    if (!id.startsWith('custom-')) {
      res.status(400).json({ error: 'تنها منابع دلخواه قابل حذف هستند؛ منابع پیش‌فرض را می‌توانید غیرفعال کنید.' });
      return;
    }
    const store = readCustomSourcesStore();
    const nextCustom = store.customSources.filter((s) => s.id !== id);
    if (nextCustom.length === store.customSources.length) {
      res.status(404).json({ error: 'منبع دلخواه پیدا نشد.' });
      return;
    }
    store.customSources = nextCustom;
    store.disabledIds = store.disabledIds.filter((x) => x !== id);
    writeCustomSourcesStore(store);
    cachedLiveArticles = cachedLiveArticles.filter((a) => a.sourceId !== id);
    sourceHealthMap.delete(id);
    scheduleDiskCacheSave();
    res.json({ deleted: id });
  });

  app.post('/api/feeds/refresh', async (req, res) => {
    try {
      const sourceId = typeof req.query.source === 'string' ? req.query.source.trim().slice(0, 64) : undefined;
      const payload = await syncPersianFeeds(sourceId || undefined);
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

    const isPublic = await assertPublicDns(validatedUrl.hostname);
    if (!isPublic) {
      res.status(403).json({
        url: cacheKey,
        fetchedFull: false,
        blocks: [],
        wordCount: 0,
        readTimeMinutes: 0,
        note: 'دسترسی به نشانی این مقاله مجاز نیست.',
      } satisfies FullArticleResponse);
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(cacheKey, {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.5',
        },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (response.url && !isAllowedArticleUrl(response.url, allowedHosts)) {
        throw new Error('Disallowed redirect host');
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

      if (fullArticleCache.size >= 140) {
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

  app.get('/api/app/update', async (_req, res) => {
    const repo = (process.env.DIDEBAN_GITHUB_REPO ?? '').trim();
    if (!repo || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
      res.json({
        checked: false,
        currentVersion: APP_VERSION,
        updateAvailable: false,
        reason: 'not_configured',
      } satisfies AppUpdateResponse);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const apiRes = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
        signal: ctrl.signal,
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'DidebanTechNewsReader',
        },
      });
      if (!apiRes.ok) throw new Error(`HTTP ${apiRes.status}`);
      const rel = (await apiRes.json()) as { tag_name?: string; html_url?: string };
      const latest = String(rel.tag_name ?? '').trim();
      const releaseUrl = sanitizeSafeUrl(rel.html_url, '');
      res.json({
        checked: true,
        currentVersion: APP_VERSION,
        latestVersion: latest || undefined,
        updateAvailable: Boolean(latest && compareSemver(latest, APP_VERSION) > 0),
        releaseUrl: releaseUrl || undefined,
      } satisfies AppUpdateResponse);
    } catch {
      res.json({
        checked: false,
        currentVersion: APP_VERSION,
        updateAvailable: false,
        reason: 'network_unavailable',
      } satisfies AppUpdateResponse);
    } finally {
      clearTimeout(timer);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const enableHmr = process.env.ENABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: enableHmr,
        ws: enableHmr ? undefined : false,
      },
      appType: 'spa',
    });
    if (!enableHmr) {
      // Vite 8 still serves /@vite/client calling transport.connect() even with ws: false.
      // Skip only the HMR socket connect call so all client exports (updateStyle, etc.) remain intact.
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed?.code) {
            next();
            return;
          }
          const patched = transformed.code
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR WebSocket disabled */'
            )
            .replace('setupForwardConsoleHandler(transport, forwardConsole);', '')
            .replace(
              'else throw new SendBeforeConnectError("send was called before connect");',
              'else return;'
            );
          res.type('application/javascript; charset=utf-8').send(patched);
        } catch (err) {
          next(err);
        }
      });
    }
    app.use(
      '/src/assets',
      express.static(path.resolve(__dirname, 'src/assets'), {
        maxAge: '7d',
        etag: true,
      })
    );
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '365d',
        immutable: true,
      })
    );
    app.use(
      '/src/assets',
      express.static(path.join(distDir, 'src/assets'), {
        maxAge: '30d',
        etag: true,
      })
    );
    app.use(express.static(distDir, { maxAge: '1h' }));
    // Express 5 wildcard syntax
    app.get('/{*splat}', (_req, res) => {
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
