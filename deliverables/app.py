"""
دیده‌بان فناوری (DidebanTech) — اپلیکیشن دسکتاپ خبرخوان فارسی
معماری: بک‌اند محلی Python + رابط کاربری WinUI 3 / Fluent 2 در پنجره بومی Edge WebView2 (pywebview)

این برنامه دقیقاً همان رابط کاربری پیش‌نمایش وب (WinUI 3، فونت‌های لاله‌زار و وزیرمتن،
منوی ناوبری جمع‌شونده، لوگوی واقعی ۱۱ رسانه فارسی، افزودن فید دلخواه، مطالعه تمام‌صفحه مقاله)
را بدون نیاز به Node.js در یک فایل اجرایی مستقل ویندوز (EXE) اجرا می‌کند.
"""

from __future__ import annotations

import concurrent.futures
import hashlib
import html
import ipaddress
import json
import mimetypes
import os
import re
import socket
import ssl
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

# وابستگی‌های اختیاری (در فایل EXE توسط PyInstaller بسته‌بندی می‌شوند)
try:
    import feedparser  # type: ignore
except ImportError:
    feedparser = None

try:
    from bs4 import BeautifulSoup  # type: ignore
except ImportError:
    BeautifulSoup = None

try:
    import certifi  # type: ignore
except ImportError:
    certifi = None

try:
    import webview  # type: ignore
except ImportError:
    webview = None


APP_VERSION = "1.0.0"


# ---------------------------------------------------------------------------
# مسیرهای منابع (پشتیبانی از حالت سورس و فایل EXE ساخته‌شده با PyInstaller)
# ---------------------------------------------------------------------------
def resource_path(relative_path: str) -> Path:
    base = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
    return base / relative_path


def find_web_dist_dir() -> Path:
    candidates = [
        resource_path("dist_web"),
        Path(__file__).resolve().parent / "dist_web",
        Path(__file__).resolve().parent.parent / "dist",
    ]
    for path in candidates:
        if (path / "index.html").is_file():
            return path
    return candidates[0]


def find_data_file() -> Path:
    candidates = [
        resource_path("news_data.json"),
        Path(__file__).resolve().parent / "news_data.json",
        Path(__file__).resolve().parent.parent / "data" / "news_data.json",
        Path(__file__).resolve().parent / "DidebanTech_Data.json",
    ]
    for path in candidates:
        if path.is_file():
            return path
    return candidates[0]


def find_sources_file() -> Optional[Path]:
    candidates = [
        resource_path("sources.json"),
        Path(__file__).resolve().parent / "sources.json",
        Path(__file__).resolve().parent.parent / "shared" / "sources.json",
    ]
    for path in candidates:
        if path.is_file():
            return path
    return None


def _get_app_data_dir() -> Path:
    data_dir = Path.home() / ".didebantech"
    try:
        data_dir.mkdir(parents=True, exist_ok=True)
        return data_dir
    except Exception:
        return Path(__file__).resolve().parent


def get_cache_file() -> Path:
    return _get_app_data_dir() / "rss_cache.json"


def get_custom_sources_file() -> Path:
    return _get_app_data_dir() / "custom_sources.json"


def get_window_state_file() -> Path:
    return _get_app_data_dir() / "window_state.json"


def load_window_state(state_file: Path) -> Dict[str, Any]:
    defaults: Dict[str, Any] = {"width": 1360, "height": 860, "x": None, "y": None}
    if not state_file.is_file():
        return defaults
    try:
        raw = json.loads(state_file.read_text(encoding="utf-8"))
        if not isinstance(raw, dict):
            return defaults
        width = int(raw.get("width", defaults["width"]))
        height = int(raw.get("height", defaults["height"]))
        width = max(900, min(3840, width))
        height = max(620, min(2160, height))
        x = raw.get("x")
        y = raw.get("y")
        x_val = int(x) if isinstance(x, (int, float)) and -200 <= int(x) <= 7680 else None
        y_val = int(y) if isinstance(y, (int, float)) and -200 <= int(y) <= 4320 else None
        return {"width": width, "height": height, "x": x_val, "y": y_val}
    except Exception:
        return defaults


def save_window_state(state_file: Path, state: Dict[str, Any]) -> None:
    try:
        payload = {
            "width": max(900, min(3840, int(state.get("width", 1360)))),
            "height": max(620, min(2160, int(state.get("height", 860)))),
            "x": int(state["x"]) if isinstance(state.get("x"), (int, float)) else None,
            "y": int(state["y"]) if isinstance(state.get("y"), (int, float)) else None,
        }
        state_file.parent.mkdir(parents=True, exist_ok=True)
        state_file.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception:
        return


# ---------------------------------------------------------------------------
# ثابت‌ها و تنظیمات دسته‌بندی فارسی
# ---------------------------------------------------------------------------
PERSIAN_REGEX = re.compile(r"[\u0600-\u06FF]")
VALID_CATEGORIES: Set[str] = {"all", "ai", "programming", "hardware", "cybersecurity", "cloud"}
VALID_NON_ALL_CATEGORIES: Set[str] = {"ai", "programming", "hardware", "cybersecurity", "cloud"}
CATEGORY_LABELS: Dict[str, str] = {
    "ai": "هوش مصنوعی",
    "programming": "برنامه‌نویسی",
    "hardware": "سخت‌افزار",
    "cybersecurity": "امنیت سایبری",
    "cloud": "ابری و آی‌تی",
}

BAD_IMAGE_URL_REGEX = re.compile(
    r"s\.w\.org/images/core/emoji|/emoji/|wp-smiley|wp-includes/images|gravatar|"
    r"pixel|tracker|1x1|feedburner|doubleclick|adsense|favicon|apple-touch-icon|"
    r"/icons?/|badge|sprite|placeholder|blank\.gif|data:image",
    re.IGNORECASE,
)

NOISE_LINE_REGEX = re.compile(
    r"^(اشتراک|کپی لینک|نظرات|دیدگاه|تبلیغات|منبع:|برچسب‌ها|برچسب|این مطلب|"
    r"ارسال دیدگاه|ثبت دیدگاه|کانال تلگرام|اینستاگرام|آپارات|بیشتر بخوانید|"
    r"مطالب مرتبط|ادامه مطلب|تمام حقوق)",
    re.IGNORECASE,
)

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
)

PERSIAN_MONTHS = [
    "",
    "فروردین",
    "اردیبهشت",
    "خرداد",
    "تیر",
    "مرداد",
    "شهریور",
    "مهر",
    "آبان",
    "آذر",
    "دی",
    "بهمن",
    "اسفند",
]
PERSIAN_DIGITS = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")


def build_ssl_context() -> ssl.SSLContext:
    if certifi is not None:
        try:
            return ssl.create_default_context(cafile=certifi.where())
        except Exception:
            pass
    return ssl.create_default_context()


SSL_CONTEXT = build_ssl_context()


def to_persian_digits(value: Any) -> str:
    return str(value).translate(PERSIAN_DIGITS)


def gregorian_to_jalali(gy: int, gm: int, gd: int) -> Tuple[int, int, int]:
    g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
    gy2 = gy + 1 if gm > 2 else gy
    days = (
        355666
        + (365 * gy)
        + ((gy2 + 3) // 4)
        - ((gy2 + 99) // 100)
        + ((gy2 + 399) // 400)
        + gd
        + g_d_m[gm - 1]
    )
    jy = -1595 + (33 * (days // 12053))
    days %= 12053
    jy += 4 * (days // 1461)
    days %= 1461
    if days > 365:
        jy += (days - 1) // 365
        days = (days - 1) % 365
    if days < 186:
        jm = 1 + (days // 31)
        jd = 1 + (days % 31)
    else:
        jm = 7 + ((days - 186) // 30)
        jd = 1 + ((days - 186) % 30)
    return jy, jm, jd


def format_date_fa(iso_date: str) -> str:
    try:
        cleaned = iso_date.replace("Z", "+00:00")
        dt = datetime.fromisoformat(cleaned)
        jy, jm, jd = gregorian_to_jalali(dt.year, dt.month, dt.day)
        return f"{to_persian_digits(jd)} {PERSIAN_MONTHS[jm]} {to_persian_digits(jy)}"
    except Exception:
        return "تازه"


def compare_semver(a: str, b: str) -> int:
    def parse_parts(v: str) -> List[int]:
        cleaned = v.strip().lstrip("vV")
        parts: List[int] = []
        for token in cleaned.split("."):
            m = re.match(r"\d+", token)
            parts.append(int(m.group(0)) if m else 0)
        return parts

    pa = parse_parts(a)
    pb = parse_parts(b)
    for i in range(max(len(pa), len(pb))):
        diff = (pa[i] if i < len(pa) else 0) - (pb[i] if i < len(pb) else 0)
        if diff != 0:
            return diff
    return 0


def strip_html_tags(raw: Optional[str]) -> str:
    if not raw:
        return ""
    text = re.sub(r"<[^>]*>", " ", raw)
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def sanitize_safe_url(raw_url: Optional[str], fallback: str = "") -> str:
    if not raw_url:
        return fallback
    try:
        parsed = urllib.parse.urlparse(raw_url.strip())
        if parsed.scheme in ("http", "https") and parsed.netloc:
            return urllib.parse.urlunparse(parsed)
    except Exception:
        return fallback
    return fallback


def parse_safe_https_feed_url(raw_url: str) -> Optional[urllib.parse.ParseResult]:
    try:
        parsed = urllib.parse.urlparse(raw_url.strip())
        if parsed.scheme != "https":
            return None
        if parsed.username or parsed.password:
            return None
        host = (parsed.hostname or "").lower().removeprefix("www.")
        if not host or host == "localhost" or host.endswith(".local"):
            return None
        try:
            ipaddress.ip_address(host)
            return None
        except ValueError:
            pass
        return parsed
    except Exception:
        return None


def assert_public_dns(hostname: str) -> bool:
    try:
        infos = socket.getaddrinfo(hostname, None, proto=socket.IPPROTO_TCP)
        if not infos:
            return False
        for info in infos:
            addr = info[4][0]
            ip = ipaddress.ip_address(addr)
            if not ip.is_global:
                return False
        return True
    except Exception:
        return False


def is_usable_article_image_url(raw_url: Optional[str]) -> Optional[str]:
    if not raw_url:
        return None
    trimmed = raw_url.strip()
    if trimmed.startswith("http://"):
        trimmed = "https://" + trimmed[7:]
    safe = sanitize_safe_url(trimmed, "")
    if not safe:
        return None
    if BAD_IMAGE_URL_REGEX.search(safe):
        return None
    if re.search(r"\.svg(\?|$)", safe, re.IGNORECASE):
        return None
    return safe


def detect_persian_category(text: str, fallback: str) -> str:
    t = text.lower()
    if re.search(
        r"هوش مصنوعی|مدل زبانی|یادگیری ماشین|چت‌جی‌پی‌تی|چت جی پی تی|اپن‌ای‌آی|جمینای|کلاد|دیپ‌سیک|chatgpt|gemini|openai|claude|llm|\bai\b",
        t,
    ):
        return "ai"
    if re.search(
        r"برنامه‌نویسی|برنامه نویسی|کدنویسی|پایتون|جاوااسکریپت|تایپ‌اسکریپت|لاراول|ری‌اکت|الگوریتم|مهندسی نرم‌افزار|python|rust|javascript|typescript|react|github|developer",
        t,
    ):
        return "programming"
    if re.search(
        r"امنیت|هک|هکر|آسیب‌پذیری|باج‌افزار|فیشینگ|حریم خصوصی|رمزنگاری|سایبری|بدافزار|passkey|firewall",
        t,
    ):
        return "cybersecurity"
    if re.search(
        r"رایانش ابری|سرور|شبکه|اینترنت|وای‌فای|استارتاپ|اپراتور|فیبر نوری|لینوکس|داکر|کلود|فناوری اطلاعات|cloud|linux|devops|wi-fi|5g",
        t,
    ):
        return "cloud"
    if re.search(
        r"پردازنده|تراشه|کارت گرافیک|مادربرد|حافظه رم|اس‌اس‌دی|لپ‌تاپ|نمایشگر|مانیتور|موبایل|گوشی|سامسونگ|اپل|اینتل|انویدیا|cpu|gpu|ssd|nvme|amd|intel|nvidia",
        t,
    ):
        return "hardware"
    return fallback if fallback in CATEGORY_LABELS else "cloud"


def get_allowed_hosts(dataset: Dict[str, Any]) -> Set[str]:
    hosts: Set[str] = set()
    for src in dataset.get("feedSources", []):
        for key in ("website", "url"):
            try:
                host = urllib.parse.urlparse(src.get(key, "")).hostname
                if host:
                    hosts.add(host.lower().removeprefix("www."))
            except Exception:
                continue
    return hosts


def is_allowed_article_url(raw_url: str, allowed_hosts: Set[str]) -> Optional[str]:
    try:
        parsed = urllib.parse.urlparse(raw_url.strip())
        if parsed.scheme not in ("http", "https"):
            return None
        if parsed.username or parsed.password:
            return None
        host = (parsed.hostname or "").lower().removeprefix("www.")
        if not host or host == "localhost" or host.endswith(".local"):
            return None
        try:
            ipaddress.ip_address(host)
            return None
        except ValueError:
            pass
        for allowed in allowed_hosts:
            if host == allowed or host.endswith("." + allowed):
                return urllib.parse.urlunparse(parsed)
    except Exception:
        return None
    return None


def _make_soup(html_text: str):
    if BeautifulSoup is None:
        return None
    try:
        return BeautifulSoup(html_text, "lxml")
    except Exception:
        return BeautifulSoup(html_text, "html.parser")


def http_get_text(
    url: str,
    timeout: float = 7.5,
    max_bytes: int = 1_800_000,
    extra_headers: Optional[Dict[str, str]] = None,
) -> Tuple[int, str, str, str, Dict[str, str]]:
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,application/rss+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "fa-IR,fa;q=0.9,en;q=0.5",
    }
    if extra_headers:
        headers.update(extra_headers)
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=SSL_CONTEXT) as resp:
            status = getattr(resp, "status", 200)
            final_url = resp.geturl()
            content_type = resp.headers.get("Content-Type", "")
            meta_headers = {
                "etag": resp.headers.get("ETag", "") or "",
                "last_modified": resp.headers.get("Last-Modified", "") or "",
            }
            raw = resp.read(max_bytes)
            charset = "utf-8"
            m = re.search(r"charset=([\w\-]+)", content_type, re.IGNORECASE)
            if m:
                charset = m.group(1)
            try:
                text = raw.decode(charset, errors="replace")
            except LookupError:
                text = raw.decode("utf-8", errors="replace")
            return status, text, final_url, content_type, meta_headers
    except urllib.error.HTTPError as exc:
        if exc.code == 304:
            meta_headers = {
                "etag": exc.headers.get("ETag", "") if exc.headers else "",
                "last_modified": exc.headers.get("Last-Modified", "") if exc.headers else "",
            }
            return 304, "", url, "", meta_headers
        raise


def extract_image_from_html_snippet(raw_html: str) -> Optional[str]:
    if not raw_html:
        return None
    soup = _make_soup(raw_html)
    if soup is not None:
        for img in soup.find_all("img"):
            cls = " ".join(img.get("class", []) or [])
            if re.search(r"wp-smiley|emoji", cls, re.IGNORECASE):
                continue
            width_raw = str(img.get("width", "") or "")
            if width_raw.isdigit() and 0 < int(width_raw) <= 72:
                continue
            candidate = img.get("data-lazy-src") or img.get("data-src") or img.get("src")
            usable = is_usable_article_image_url(str(candidate) if candidate else None)
            if usable:
                return usable
        return None

    for tag_match in re.finditer(r"<img\b[^>]*>", raw_html, re.IGNORECASE):
        tag = tag_match.group(0)
        if re.search(r'wp-smiley|class=["\'][^"\']*emoji|width=["\'](?:[1-9]|[1-6]\d|72)["\']', tag, re.IGNORECASE):
            continue
        src_match = (
            re.search(r'\bdata-lazy-src=["\'](https?://[^"\']+)["\']', tag, re.IGNORECASE)
            or re.search(r'\bdata-src=["\'](https?://[^"\']+)["\']', tag, re.IGNORECASE)
            or re.search(r'\bsrc=["\'](https?://[^"\']+)["\']', tag, re.IGNORECASE)
        )
        if src_match:
            usable = is_usable_article_image_url(src_match.group(1))
            if usable:
                return usable
    return None


def extract_og_image(html_text: str) -> Optional[str]:
    head = html_text[:65000]
    soup = _make_soup(head)
    if soup is not None:
        meta = soup.find("meta", attrs={"property": "og:image"}) or soup.find("meta", attrs={"name": "twitter:image"})
        candidate = meta.get("content") if meta else None
        usable = is_usable_article_image_url(str(candidate) if candidate else None)
        if usable and not re.search(r"logo|default-og|site-icon|avatar|pixel|tracker", usable, re.IGNORECASE):
            return usable
        return None

    match = (
        re.search(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\'](https?://[^"\']+)["\']', head, re.IGNORECASE)
        or re.search(r'<meta[^>]+content=["\'](https?://[^"\']+)["\'][^>]+property=["\']og:image["\']', head, re.IGNORECASE)
        or re.search(r'<meta[^>]+name=["\']twitter:image["\'][^>]+content=["\'](https?://[^"\']+)["\']', head, re.IGNORECASE)
        or re.search(r'<meta[^>]+content=["\'](https?://[^"\']+)["\'][^>]+name=["\']twitter:image["\']', head, re.IGNORECASE)
    )
    if not match:
        return None
    usable = is_usable_article_image_url(match.group(1))
    if usable and not re.search(r"logo|default-og|site-icon", usable, re.IGNORECASE):
        return usable
    return None


def extract_structured_article(html_text: str) -> Tuple[List[Dict[str, str]], Optional[str]]:
    lead_image = extract_og_image(html_text)
    soup = _make_soup(html_text)

    if soup is not None:
        for unwanted in soup.select(
            "script, style, noscript, svg, iframe, form, nav, footer, aside, button, select, textarea, .comments, #comments, .related-posts"
        ):
            unwanted.decompose()

        scope = soup.body or soup
        best_len = 0
        for art in soup.find_all("article"):
            length = len(art.get_text(" ", strip=True))
            if length > best_len and length > 350:
                best_len = length
                scope = art
        if best_len == 0:
            main_el = soup.find("main")
            if main_el and len(main_el.get_text(" ", strip=True)) > 350:
                scope = main_el

        seen: Set[str] = set()
        blocks: List[Dict[str, str]] = []
        for el in scope.find_all(["h2", "h3", "blockquote", "p"]):
            tag = el.name.lower()
            text = re.sub(r"\s+", " ", el.get_text(" ", strip=True)).strip()
            if not text or not PERSIAN_REGEX.search(text):
                continue
            if tag == "p":
                if len(text) < 36 or NOISE_LINE_REGEX.search(text):
                    continue
            elif tag in ("h2", "h3"):
                if len(text) < 8 or len(text) > 160 or NOISE_LINE_REGEX.search(text):
                    continue
            elif tag == "blockquote" and len(text) < 20:
                continue
            key = text[:90]
            if key in seen:
                continue
            seen.add(key)
            blocks.append({"type": tag, "text": text})
            if len(blocks) >= 65:
                break
        return blocks, lead_image

    # Regex fallback if BeautifulSoup isn't installed
    cleaned = re.sub(r"<!--[\s\S]*?-->", " ", html_text)
    cleaned = re.sub(
        r"<(script|style|noscript|svg|iframe|form|nav|footer|aside|button|select|textarea)\b[^>]*>[\s\S]*?</\1>",
        " ",
        cleaned,
        flags=re.IGNORECASE,
    )

    scope_html = cleaned
    article_blocks = re.findall(r"<article\b[^>]*>([\s\S]*?)</article>", cleaned, re.IGNORECASE)
    if article_blocks:
        article_blocks.sort(key=len, reverse=True)
        if len(strip_html_tags(article_blocks[0])) > 350:
            scope_html = article_blocks[0]
    else:
        main_match = re.search(r"<main\b[^>]*>([\s\S]*?)</main>", cleaned, re.IGNORECASE)
        if main_match and len(strip_html_tags(main_match.group(1))) > 350:
            scope_html = main_match.group(1)

    seen_fb: Set[str] = set()
    blocks_fb: List[Dict[str, str]] = []
    for m in re.finditer(r"<(h2|h3|blockquote|p)\b[^>]*>([\s\S]*?)</\1>", scope_html, re.IGNORECASE):
        tag = m.group(1).lower()
        text = strip_html_tags(m.group(2))
        if not text or not PERSIAN_REGEX.search(text):
            continue
        if tag == "p":
            if len(text) < 36 or NOISE_LINE_REGEX.search(text):
                continue
        elif tag in ("h2", "h3"):
            if len(text) < 8 or len(text) > 160 or NOISE_LINE_REGEX.search(text):
                continue
        elif tag == "blockquote" and len(text) < 20:
            continue
        key = text[:90]
        if key in seen_fb:
            continue
        seen_fb.add(key)
        blocks_fb.append({"type": tag, "text": text})
        if len(blocks_fb) >= 65:
            break

    return blocks_fb, lead_image


# ---------------------------------------------------------------------------
# تجزیه فید RSS / Atom با پشتیبانی از ETag / If-Modified-Since
# ---------------------------------------------------------------------------
def parse_pubdate_iso(raw: str) -> str:
    if not raw:
        return datetime.now(timezone.utc).isoformat()
    try:
        return datetime.fromisoformat(raw.replace("Z", "+00:00")).astimezone(timezone.utc).isoformat()
    except Exception:
        pass
    try:
        dt = parsedate_to_datetime(raw)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    except Exception:
        return datetime.now(timezone.utc).isoformat()


def parse_feed_with_conditional_headers(
    source: Dict[str, Any],
    prev_health: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    parsed_url = parse_safe_https_feed_url(str(source.get("url", "")))
    if not parsed_url:
        return {"status": "error", "items": [], "error": "نشانی فید نامعتبر است"}
    if not assert_public_dns(parsed_url.hostname or ""):
        return {"status": "error", "items": [], "error": "دسترسی به این دامنه مجاز نیست"}

    extra_headers: Dict[str, str] = {}
    if prev_health:
        if prev_health.get("etag"):
            extra_headers["If-None-Match"] = str(prev_health["etag"])
        if prev_health.get("lastModified"):
            extra_headers["If-Modified-Since"] = str(prev_health["lastModified"])

    try:
        status, raw_xml, final_url, _, resp_meta = http_get_text(
            parsed_url.geturl(),
            timeout=8.0,
            max_bytes=2_000_000,
            extra_headers=extra_headers,
        )
    except Exception as exc:
        return {"status": "error", "items": [], "error": str(exc)[:80] or "خطا در دریافت فید"}

    if status == 304:
        return {
            "status": "not_modified",
            "items": [],
            "etag": resp_meta.get("etag") or (prev_health.get("etag") if prev_health else None),
            "lastModified": resp_meta.get("last_modified") or (prev_health.get("lastModified") if prev_health else None),
        }

    if final_url and not parse_safe_https_feed_url(final_url):
        return {"status": "error", "items": [], "error": "تغییر مسیر نامعتبر"}

    entries: List[Dict[str, Any]] = []
    if feedparser is not None:
        parsed = feedparser.parse(raw_xml)
        for e in (parsed.entries or [])[:25]:
            raw_content = ""
            if getattr(e, "content", None):
                raw_content = " ".join(c.get("value", "") for c in e.content if isinstance(c, dict))
            raw_summary = str(e.get("summary", "") or e.get("description", ""))
            pub_raw = str(e.get("published", "") or e.get("updated", ""))
            pub_iso = parse_pubdate_iso(pub_raw)
            img = None
            for enc in e.get("enclosures", []) or []:
                if isinstance(enc, dict) and str(enc.get("type", "image/")).startswith("image/"):
                    img = is_usable_article_image_url(enc.get("href") or enc.get("url"))
                    if img:
                        break
            if not img:
                for mc in e.get("media_content", []) or []:
                    if isinstance(mc, dict):
                        img = is_usable_article_image_url(mc.get("url"))
                        if img:
                            break
            if not img:
                for mt in e.get("media_thumbnail", []) or []:
                    if isinstance(mt, dict):
                        img = is_usable_article_image_url(mt.get("url"))
                        if img:
                            break
            if not img:
                img = extract_image_from_html_snippet(raw_content + " " + raw_summary)

            entries.append(
                {
                    "title": strip_html_tags(str(e.get("title", ""))),
                    "link": sanitize_safe_url(str(e.get("link", "")), source["website"]),
                    "summary_html": raw_summary,
                    "content_html": raw_content or raw_summary,
                    "author": strip_html_tags(str(e.get("author", ""))),
                    "published_at": pub_iso,
                    "image_url": img,
                }
            )
    else:
        try:
            root = ET.fromstring(raw_xml)
        except ET.ParseError as exc:
            return {"status": "error", "items": [], "error": f"خطا در تجزیه XML: {exc}"[:80]}
        ns = {
            "content": "http://purl.org/rss/1.0/modules/content/",
            "dc": "http://purl.org/dc/elements/1.1/",
            "media": "http://search.yahoo.com/mrss/",
            "atom": "http://www.w3.org/2005/Atom",
        }
        xml_items = root.findall(".//item")[:25]
        if xml_items:
            for item in xml_items:
                title = strip_html_tags(item.findtext("title", ""))
                link = sanitize_safe_url(item.findtext("link", ""), source["website"])
                desc = item.findtext("description", "")
                encoded = item.findtext("content:encoded", "", ns)
                author = strip_html_tags(item.findtext("dc:creator", "", ns) or item.findtext("author", ""))
                pub_iso = parse_pubdate_iso(item.findtext("pubDate", ""))
                img = None
                enc = item.find("enclosure")
                if enc is not None:
                    img = is_usable_article_image_url(enc.attrib.get("url"))
                if not img:
                    for tag_name in ("media:content", "media:thumbnail"):
                        el = item.find(tag_name, ns)
                        if el is not None:
                            img = is_usable_article_image_url(el.attrib.get("url"))
                            if img:
                                break
                if not img:
                    img = extract_image_from_html_snippet(encoded + " " + desc)
                entries.append(
                    {
                        "title": title,
                        "link": link,
                        "summary_html": desc,
                        "content_html": encoded or desc,
                        "author": author,
                        "published_at": pub_iso,
                        "image_url": img,
                    }
                )
        else:
            for entry in root.findall(".//atom:entry", ns)[:25]:
                title = strip_html_tags(entry.findtext("atom:title", "", ns))
                link_el = entry.find("atom:link", ns)
                link = sanitize_safe_url(link_el.attrib.get("href", "") if link_el is not None else "", source["website"])
                summary_el = entry.findtext("atom:summary", "", ns)
                content_el = entry.findtext("atom:content", "", ns)
                author_el = entry.find("atom:author/atom:name", ns)
                author = strip_html_tags(author_el.text if author_el is not None else "")
                pub_iso = parse_pubdate_iso(
                    entry.findtext("atom:published", "", ns) or entry.findtext("atom:updated", "", ns)
                )
                img = extract_image_from_html_snippet(content_el + " " + summary_el)
                entries.append(
                    {
                        "title": title,
                        "link": link,
                        "summary_html": summary_el,
                        "content_html": content_el or summary_el,
                        "author": author,
                        "published_at": pub_iso,
                        "image_url": img,
                    }
                )

    is_custom = bool(source.get("isCustom"))
    articles: List[Dict[str, Any]] = []
    for e in entries:
        title = e["title"]
        if not title:
            continue
        if not is_custom and not PERSIAN_REGEX.search(title):
            continue
        raw_summary = strip_html_tags(e["summary_html"] or e["content_html"])
        summary = (
            raw_summary[:260]
            if raw_summary
            else f"گزارش منتشرشده در وب‌سایت {source['name']}. برای مطالعه کامل کلیک کنید."
        )
        full_text = strip_html_tags(e["content_html"] or raw_summary)
        paragraphs = [
            p.strip()
            for p in re.split(r"\s{2,}|\.\s+(?=[\u0600-\u06FF])", full_text)
            if len(p.strip()) > 40
        ][:6] or [summary]

        detected_cat = detect_persian_category(f"{title} {summary}", source["category"])
        safe_link = e["link"]
        id_hash = hashlib.sha256(safe_link.encode("utf-8")).hexdigest()[:16]
        pub_iso = e["published_at"]

        articles.append(
            {
                "id": f"{source['id']}-{id_hash}",
                "title": title,
                "subtitle": f"گزارش منتشرشده در تحریریه {source['name']}",
                "summary": summary,
                "content": paragraphs,
                "keyTakeaways": [
                    f"منتشرشده در رسانه «{source['name']}»",
                    f"دسته‌بندی موضوعی: {CATEGORY_LABELS[detected_cat]}",
                ],
                "category": detected_cat,
                "categoryLabel": CATEGORY_LABELS[detected_cat],
                "source": source["name"],
                "sourceId": source["id"],
                "author": e["author"] or f"تحریریه {source['name']}",
                "publishedAt": pub_iso,
                "jalaliDate": format_date_fa(pub_iso),
                "readTimeMinutes": max(2, min(10, round(len(full_text.split()) / 180) or 3)),
                "imageUrl": e["image_url"],
                "sourceUrl": safe_link,
                "tags": [CATEGORY_LABELS[detected_cat], source["name"]],
                "featured": False,
                "isLive": True,
                "language": "fa",
            }
        )

    return {
        "status": "ok",
        "items": articles,
        "etag": resp_meta.get("etag") or None,
        "lastModified": resp_meta.get("last_modified") or None,
    }


# ---------------------------------------------------------------------------
# لایه داده درون‌حافظه‌ای، منابع دلخواه، سلامت فیدها و همگام‌سازی موازی
# ---------------------------------------------------------------------------
class NewsStore:
    def __init__(
        self,
        data_file: Path,
        sources_file: Optional[Path] = None,
        cache_file: Optional[Path] = None,
        custom_sources_file: Optional[Path] = None,
    ) -> None:
        self.data_file = data_file
        self.sources_file = sources_file
        self.cache_file = cache_file
        self.custom_sources_file = custom_sources_file
        self.lock = threading.Lock()
        self.live_articles: List[Dict[str, Any]] = []
        self.last_refresh_iso: Optional[str] = None
        self.sources_online: int = 0
        self.og_image_cache: Dict[str, Optional[str]] = {}
        self.full_article_cache: Dict[str, Tuple[float, Dict[str, Any]]] = {}
        self.source_health: Dict[str, Dict[str, Any]] = {}
        self._refresh_in_progress = False
        self._enrich_in_progress = False
        self._load_disk_cache()

    def _load_disk_cache(self) -> None:
        if not self.cache_file or not self.cache_file.is_file():
            return
        try:
            raw = json.loads(self.cache_file.read_text(encoding="utf-8"))
            if isinstance(raw.get("liveArticles"), list):
                self.live_articles = raw["liveArticles"][:300]
            if isinstance(raw.get("updatedAt"), str):
                self.last_refresh_iso = raw["updatedAt"]
            if isinstance(raw.get("sourcesOnline"), int):
                self.sources_online = raw["sourcesOnline"]
            if isinstance(raw.get("ogImageCache"), dict):
                self.og_image_cache = dict(raw["ogImageCache"])
            if isinstance(raw.get("sourceHealth"), dict):
                self.source_health = dict(raw["sourceHealth"])
            now = time.time()
            full_raw = raw.get("fullArticles")
            if isinstance(full_raw, dict):
                for url, entry in full_raw.items():
                    if isinstance(entry, dict) and isinstance(entry.get("data"), dict):
                        ts = float(entry.get("cachedAt", 0))
                        if now - ts < 21600:
                            self.full_article_cache[url] = (ts, entry["data"])
        except Exception:
            return

    def _save_disk_cache(self) -> None:
        if not self.cache_file:
            return
        try:
            with self.lock:
                payload = {
                    "updatedAt": self.last_refresh_iso,
                    "sourcesOnline": self.sources_online,
                    "liveArticles": self.live_articles[:300],
                    "ogImageCache": dict(list(self.og_image_cache.items())[-350:]),
                    "sourceHealth": dict(self.source_health),
                    "fullArticles": {
                        k: {"cachedAt": v[0], "data": v[1]}
                        for k, v in list(self.full_article_cache.items())[-100:]
                    },
                }
            self.cache_file.parent.mkdir(parents=True, exist_ok=True)
            self.cache_file.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        except Exception:
            return

    def read_custom_sources_store(self) -> Dict[str, Any]:
        if not self.custom_sources_file or not self.custom_sources_file.is_file():
            return {"customSources": [], "disabledIds": []}
        try:
            raw = json.loads(self.custom_sources_file.read_text(encoding="utf-8"))
            if not isinstance(raw, dict):
                return {"customSources": [], "disabledIds": []}
            return {
                "customSources": raw.get("customSources", []) if isinstance(raw.get("customSources"), list) else [],
                "disabledIds": raw.get("disabledIds", []) if isinstance(raw.get("disabledIds"), list) else [],
            }
        except Exception:
            return {"customSources": [], "disabledIds": []}

    def write_custom_sources_store(self, custom_store: Dict[str, Any]) -> None:
        if not self.custom_sources_file:
            return
        self.custom_sources_file.parent.mkdir(parents=True, exist_ok=True)
        self.custom_sources_file.write_text(
            json.dumps(custom_store, ensure_ascii=False, indent=2), encoding="utf-8"
        )

    def read_dataset(self) -> Dict[str, Any]:
        dataset = json.loads(self.data_file.read_text(encoding="utf-8"))
        base_sources = dataset.get("feedSources", [])
        if self.sources_file and self.sources_file.is_file():
            try:
                shared = json.loads(self.sources_file.read_text(encoding="utf-8"))
                if isinstance(shared, list) and shared:
                    base_sources = shared
            except Exception:
                pass

        custom_store = self.read_custom_sources_store()
        disabled_set = set(custom_store["disabledIds"])
        built_in = [
            {**s, "isCustom": False, "enabled": s.get("id") not in disabled_set}
            for s in base_sources
            if isinstance(s, dict)
        ]
        custom = [
            {**s, "isCustom": True, "enabled": s.get("id") not in disabled_set}
            for s in custom_store["customSources"]
            if isinstance(s, dict)
        ]
        dataset["feedSources"] = [*built_in, *custom]
        return dataset

    def add_custom_source(self, body: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
        name = str(body.get("name", "")).strip()[:60]
        url = str(body.get("url", "")).strip()[:500]
        description = str(body.get("description", "")).strip()[:180] or "فید خبری افزوده‌شده توسط کاربر"
        raw_cat = str(body.get("category", "ai"))
        category = raw_cat if raw_cat in VALID_NON_ALL_CATEGORIES else "ai"

        if len(name) < 2:
            return 400, {"error": "نام منبع باید حداقل ۲ نویسه باشد."}
        parsed_url = parse_safe_https_feed_url(url)
        if not parsed_url:
            return 400, {"error": "فقط نشانی‌های معتبر HTTPS مجاز هستند."}
        if not assert_public_dns(parsed_url.hostname or ""):
            return 400, {"error": "دامنه واردشده مجاز یا در دسترس نیست."}

        id_hash = hashlib.sha256(parsed_url.geturl().encode("utf-8")).hexdigest()[:8]
        new_source: Dict[str, Any] = {
            "id": f"custom-{id_hash}",
            "name": name,
            "category": category,
            "url": parsed_url.geturl(),
            "website": f"{parsed_url.scheme}://{parsed_url.netloc}",
            "description": description,
            "isCustom": True,
            "enabled": True,
        }

        custom_store = self.read_custom_sources_store()
        if any(s.get("id") == new_source["id"] for s in custom_store["customSources"]):
            return 409, {"error": "این فید قبلاً اضافه شده است."}
        custom_store["customSources"].append(new_source)
        self.write_custom_sources_store(custom_store)

        threading.Thread(target=self.sync_feeds, args=(new_source["id"],), daemon=True).start()
        return 201, {"source": new_source}

    def toggle_source(self, source_id: str, enabled: bool) -> Tuple[int, Dict[str, Any]]:
        if not source_id:
            return 400, {"error": "شناسه منبع نامعتبر است."}
        dataset = self.read_dataset()
        if not any(s.get("id") == source_id for s in dataset.get("feedSources", [])):
            return 404, {"error": "منبع پیدا نشد."}
        custom_store = self.read_custom_sources_store()
        disabled = set(custom_store["disabledIds"])
        if enabled:
            disabled.discard(source_id)
        else:
            disabled.add(source_id)
        custom_store["disabledIds"] = sorted(disabled)
        self.write_custom_sources_store(custom_store)
        return 200, {"id": source_id, "enabled": enabled}

    def delete_custom_source(self, source_id: str) -> Tuple[int, Dict[str, Any]]:
        if not source_id.startswith("custom-"):
            return 400, {"error": "تنها منابع دلخواه قابل حذف هستند؛ منابع پیش‌فرض را می‌توانید غیرفعال کنید."}
        custom_store = self.read_custom_sources_store()
        next_custom = [s for s in custom_store["customSources"] if s.get("id") != source_id]
        if len(next_custom) == len(custom_store["customSources"]):
            return 404, {"error": "منبع دلخواه پیدا نشد."}
        custom_store["customSources"] = next_custom
        custom_store["disabledIds"] = [x for x in custom_store["disabledIds"] if x != source_id]
        self.write_custom_sources_store(custom_store)
        with self.lock:
            self.live_articles = [a for a in self.live_articles if a.get("sourceId") != source_id]
            self.source_health.pop(source_id, None)
        self._save_disk_cache()
        return 200, {"deleted": source_id}

    def get_merged_articles(self, dataset: Dict[str, Any]) -> List[Dict[str, Any]]:
        disabled_set = {s.get("id") for s in dataset.get("feedSources", []) if s.get("enabled") is False}
        seen: Set[str] = set()
        merged: List[Dict[str, Any]] = []
        curated = dataset.get("articles", [])
        curated_lead = curated[:5]
        curated_archive = sorted(curated[5:], key=lambda a: a.get("publishedAt", ""), reverse=True)
        with self.lock:
            live_copy = list(self.live_articles)
        for art in [*curated_lead, *live_copy, *curated_archive]:
            sid = art.get("sourceId")
            if sid and sid in disabled_set:
                continue
            key = str(art.get("title", "")).strip()
            if not key or key in seen:
                continue
            seen.add(key)
            merged.append(art)
        return merged

    def compute_stats(self, articles: List[Dict[str, Any]]) -> Dict[str, Any]:
        by_cat = {k: 0 for k in CATEGORY_LABELS}
        by_src: Dict[str, int] = {}
        for a in articles:
            cat = a.get("category", "cloud")
            by_cat[cat] = by_cat.get(cat, 0) + 1
            sid = a.get("sourceId")
            if sid:
                by_src[sid] = by_src.get(sid, 0) + 1
        with self.lock:
            live_count = len(self.live_articles)
            online = self.sources_online
        return {
            "totalAll": len(articles),
            "liveCount": live_count,
            "sourcesOnline": online,
            "byCategory": by_cat,
            "bySource": by_src,
        }

    def get_source_health_snapshot(self) -> Dict[str, Dict[str, Any]]:
        with self.lock:
            return dict(self.source_health)

    def sync_feeds(self, only_source_id: Optional[str] = None) -> Dict[str, Any]:
        if not only_source_id:
            with self.lock:
                if self._refresh_in_progress:
                    return {
                        "addedCount": 0,
                        "totalLiveCount": len(self.live_articles),
                        "sourcesChecked": 0,
                        "sourcesSucceeded": self.sources_online,
                        "updatedAt": self.last_refresh_iso or datetime.now(timezone.utc).isoformat(),
                    }
                self._refresh_in_progress = True

        try:
            dataset = self.read_dataset()
            sources = [
                s
                for s in dataset.get("feedSources", [])
                if s.get("enabled") is not False
                and (not only_source_id or s.get("id") == only_source_id)
                and parse_safe_https_feed_url(str(s.get("url", ""))) is not None
            ]
            with self.lock:
                prev_health_map = dict(self.source_health)

            collected: List[Dict[str, Any]] = []
            succeeded = 0
            now_iso = datetime.now(timezone.utc).isoformat()
            health_updates: Dict[str, Dict[str, Any]] = {}

            with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
                future_map = {
                    pool.submit(parse_feed_with_conditional_headers, s, prev_health_map.get(str(s["id"]))): s
                    for s in sources
                }
                for fut in concurrent.futures.as_completed(future_map):
                    src = future_map[fut]
                    sid = str(src["id"])
                    prev_h = prev_health_map.get(sid) or {}
                    try:
                        outcome = fut.result()
                    except Exception as exc:
                        outcome = {"status": "error", "items": [], "error": str(exc)[:80]}

                    status = outcome.get("status")
                    if status == "ok":
                        items = outcome.get("items", [])
                        succeeded += 1
                        collected.extend(items)
                        health_updates[sid] = {
                            "id": sid,
                            "lastFetchedAt": now_iso,
                            "lastStatus": "ok",
                            "itemCount": len(items),
                            "etag": outcome.get("etag"),
                            "lastModified": outcome.get("lastModified"),
                        }
                    elif status == "not_modified":
                        succeeded += 1
                        health_updates[sid] = {
                            "id": sid,
                            "lastFetchedAt": now_iso,
                            "lastStatus": "not_modified",
                            "itemCount": int(prev_h.get("itemCount", 0)),
                            "etag": outcome.get("etag") or prev_h.get("etag"),
                            "lastModified": outcome.get("lastModified") or prev_h.get("lastModified"),
                        }
                    else:
                        health_updates[sid] = {
                            "id": sid,
                            "lastFetchedAt": prev_h.get("lastFetchedAt"),
                            "lastStatus": "error",
                            "itemCount": int(prev_h.get("itemCount", 0)),
                            "etag": prev_h.get("etag"),
                            "lastModified": prev_h.get("lastModified"),
                            "error": outcome.get("error"),
                        }

            with self.lock:
                self.source_health.update(health_updates)
                prev_map = {a["id"]: a for a in self.live_articles}
                existing_ids = set(prev_map.keys())
                added = sum(1 for a in collected if a["id"] not in existing_ids)
                if collected:
                    deduped: Dict[str, Dict[str, Any]] = {}
                    for item in [*collected, *self.live_articles]:
                        if not item.get("imageUrl"):
                            cached_og = self.og_image_cache.get(item["sourceUrl"])
                            prev = prev_map.get(item["id"])
                            if cached_og:
                                item["imageUrl"] = cached_og
                            elif prev and prev.get("imageUrl"):
                                item["imageUrl"] = prev["imageUrl"]
                        deduped[item["id"]] = item
                    sorted_items = sorted(
                        deduped.values(),
                        key=lambda a: a.get("publishedAt", ""),
                        reverse=True,
                    )
                    self.live_articles = sorted_items[:300]
                if not only_source_id:
                    self.sources_online = succeeded
                else:
                    self.sources_online = sum(
                        1
                        for h in self.source_health.values()
                        if h.get("lastStatus") in ("ok", "not_modified")
                    )
                self.last_refresh_iso = now_iso
                total_live = len(self.live_articles)
                updated_at = self.last_refresh_iso

            allowed_hosts = get_allowed_hosts(dataset)
            self._save_disk_cache()
            threading.Thread(target=self._enrich_images, args=(allowed_hosts,), daemon=True).start()

            result: Dict[str, Any] = {
                "addedCount": added,
                "totalLiveCount": total_live,
                "sourcesChecked": len(sources),
                "sourcesSucceeded": succeeded,
                "updatedAt": updated_at,
            }
            if only_source_id:
                result["sourceId"] = only_source_id
            return result
        finally:
            if not only_source_id:
                with self.lock:
                    self._refresh_in_progress = False

    def _enrich_images(self, allowed_hosts: Set[str]) -> None:
        with self.lock:
            if self._enrich_in_progress:
                return
            self._enrich_in_progress = True
            targets = [
                a
                for a in self.live_articles
                if not a.get("imageUrl") and a.get("sourceUrl") not in self.og_image_cache
            ][:40]

        def fetch_one(article: Dict[str, Any]) -> None:
            url = article.get("sourceUrl", "")
            safe = is_allowed_article_url(url, allowed_hosts)
            if not safe:
                with self.lock:
                    self.og_image_cache[url] = None
                return
            try:
                _, html_text, final_url, ct, _ = http_get_text(safe, timeout=5.5, max_bytes=120_000)
                if "html" not in ct.lower() or not is_allowed_article_url(final_url, allowed_hosts):
                    raise ValueError("Invalid response")
                og = extract_og_image(html_text)
                with self.lock:
                    self.og_image_cache[url] = og
                    if og:
                        article["imageUrl"] = og
            except Exception:
                with self.lock:
                    self.og_image_cache[url] = None

        try:
            with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
                list(pool.map(fetch_one, targets))
            self._save_disk_cache()
        finally:
            with self.lock:
                self._enrich_in_progress = False

    def fetch_full_article(self, raw_url: str) -> Tuple[int, Dict[str, Any]]:
        dataset = self.read_dataset()
        allowed_hosts = get_allowed_hosts(dataset)
        valid_url = is_allowed_article_url(raw_url, allowed_hosts)
        if not valid_url:
            return 403, {
                "url": raw_url,
                "fetchedFull": False,
                "blocks": [],
                "wordCount": 0,
                "readTimeMinutes": 0,
                "note": "دامنه این مقاله در فهرست رسانه‌های متصل نیست.",
            }

        now = time.time()
        with self.lock:
            cached = self.full_article_cache.get(valid_url)
            if cached and now - cached[0] < 1800:
                return 200, cached[1]

        host = urllib.parse.urlparse(valid_url).hostname or ""
        if not assert_public_dns(host):
            return 403, {
                "url": valid_url,
                "fetchedFull": False,
                "blocks": [],
                "wordCount": 0,
                "readTimeMinutes": 0,
                "note": "دسترسی به نشانی این مقاله مجاز نیست.",
            }

        try:
            _, html_text, final_url, ct, _ = http_get_text(valid_url, timeout=8.0, max_bytes=1_800_000)
            if not is_allowed_article_url(final_url, allowed_hosts) or "html" not in ct.lower():
                raise ValueError("Unsupported content")
            blocks, lead_image = extract_structured_article(html_text)
            word_count = sum(len(b["text"].split()) for b in blocks)
            fetched_full = len(blocks) >= 2 and word_count >= 80
            payload: Dict[str, Any] = {
                "url": valid_url,
                "fetchedFull": fetched_full,
                "blocks": blocks if fetched_full else [],
                "leadImage": lead_image,
                "wordCount": word_count,
                "readTimeMinutes": max(1, round(word_count / 180)),
                "note": None
                if fetched_full
                else "سایت منبع متن کامل را به صورت مستقیم ارائه نداد؛ خلاصه فید نمایش داده می‌شود.",
            }
            with self.lock:
                if len(self.full_article_cache) >= 140:
                    oldest = next(iter(self.full_article_cache))
                    self.full_article_cache.pop(oldest, None)
                self.full_article_cache[valid_url] = (now, payload)
            self._save_disk_cache()
            return 200, payload
        except Exception:
            return 200, {
                "url": valid_url,
                "fetchedFull": False,
                "blocks": [],
                "wordCount": 0,
                "readTimeMinutes": 0,
                "note": "دریافت مستقیم متن کامل از سایت منبع در دسترس نبود؛ می‌توانید از نسخه منبع اصلی استفاده کنید.",
            }


def check_app_update() -> Dict[str, Any]:
    repo = os.environ.get("DIDEBAN_GITHUB_REPO", "").strip()
    if not repo or not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo):
        return {
            "checked": False,
            "currentVersion": APP_VERSION,
            "updateAvailable": False,
            "reason": "not_configured",
        }
    api_url = f"https://api.github.com/repos/{repo}/releases/latest"
    try:
        req = urllib.request.Request(
            api_url,
            headers={
                "Accept": "application/vnd.github+json",
                "User-Agent": "DidebanTechNewsReader",
            },
        )
        with urllib.request.urlopen(req, timeout=5.0, context=SSL_CONTEXT) as resp:
            rel = json.loads(resp.read(100_000).decode("utf-8", errors="replace"))
        latest = str(rel.get("tag_name", "")).strip()
        release_url = sanitize_safe_url(rel.get("html_url"), "")
        return {
            "checked": True,
            "currentVersion": APP_VERSION,
            "latestVersion": latest or None,
            "updateAvailable": bool(latest and compare_semver(latest, APP_VERSION) > 0),
            "releaseUrl": release_url or None,
        }
    except Exception:
        return {
            "checked": False,
            "currentVersion": APP_VERSION,
            "updateAvailable": False,
            "reason": "network_unavailable",
        }


# ---------------------------------------------------------------------------
# سرور HTTP محلی (ارائه‌دهنده فرانت‌اند WinUI 3 + مسیرهای API)
# ---------------------------------------------------------------------------
def make_handler(store: NewsStore, dist_dir: Path):
    dist_root = dist_dir.resolve()

    class DidebanHandler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:
            return

        def _send_json(self, status: int, payload: Dict[str, Any]) -> None:
            data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)

        def _read_json_body(self, max_bytes: int = 100_000) -> Dict[str, Any]:
            length_raw = self.headers.get("Content-Length", "0")
            try:
                length = min(max_bytes, max(0, int(length_raw)))
            except ValueError:
                return {}
            if length == 0:
                return {}
            raw = self.rfile.read(length)
            try:
                parsed = json.loads(raw.decode("utf-8", errors="replace"))
                return parsed if isinstance(parsed, dict) else {}
            except Exception:
                return {}

        def do_POST(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            qs = urllib.parse.parse_qs(parsed.query)
            if parsed.path == "/api/feeds/refresh":
                source_id = qs.get("source", [""])[0].strip()[:64] or None
                self._send_json(200, store.sync_feeds(source_id))
                return
            if parsed.path == "/api/sources":
                body = self._read_json_body()
                status, payload = store.add_custom_source(body)
                self._send_json(status, payload)
                return
            self._send_json(404, {"error": "مسیر پیدا نشد"})

        def do_PATCH(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            if parsed.path.startswith("/api/sources/"):
                source_id = urllib.parse.unquote(parsed.path.removeprefix("/api/sources/")).strip()[:64]
                body = self._read_json_body()
                status, payload = store.toggle_source(source_id, bool(body.get("enabled")))
                self._send_json(status, payload)
                return
            self._send_json(404, {"error": "مسیر پیدا نشد"})

        def do_DELETE(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            if parsed.path.startswith("/api/sources/"):
                source_id = urllib.parse.unquote(parsed.path.removeprefix("/api/sources/")).strip()[:64]
                status, payload = store.delete_custom_source(source_id)
                self._send_json(status, payload)
                return
            self._send_json(404, {"error": "مسیر پیدا نشد"})

        def do_GET(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            qs = urllib.parse.parse_qs(parsed.query)

            if parsed.path == "/api/news":
                try:
                    dataset = store.read_dataset()
                    all_articles = store.get_merged_articles(dataset)
                    stats = store.compute_stats(all_articles)

                    raw_cat = qs.get("category", ["all"])[0]
                    category = raw_cat if raw_cat in VALID_CATEGORIES else "all"
                    source = qs.get("source", [""])[0].strip()[:64]
                    q = qs.get("q", [""])[0].strip().lower()[:120]
                    raw_range = qs.get("range", ["all"])[0]
                    time_range = raw_range if raw_range in ("today", "week") else "all"
                    raw_sort = qs.get("sort", ["newest"])[0]
                    sort_order = "shortest" if raw_sort == "shortest" else "newest"
                    ids_raw = qs.get("ids", [""])[0].strip()
                    saved_ids = set(x for x in ids_raw.split(",") if x) if ids_raw else None

                    cutoff_ts = 0.0
                    now_ts = time.time()
                    if time_range == "today":
                        cutoff_ts = now_ts - 86400
                    elif time_range == "week":
                        cutoff_ts = now_ts - 7 * 86400

                    try:
                        offset = max(0, int(qs.get("offset", ["0"])[0]))
                    except ValueError:
                        offset = 0
                    try:
                        limit = min(40, max(1, int(qs.get("limit", ["18"])[0])))
                    except ValueError:
                        limit = 18

                    filtered = []
                    for a in all_articles:
                        if saved_ids is not None and a["id"] not in saved_ids:
                            continue
                        if category != "all" and a.get("category") != category:
                            continue
                        if source and a.get("sourceId") != source:
                            continue
                        if cutoff_ts > 0:
                            try:
                                dt = datetime.fromisoformat(str(a.get("publishedAt", "")).replace("Z", "+00:00"))
                                if dt.timestamp() < cutoff_ts:
                                    continue
                            except Exception:
                                pass
                        if q:
                            hay = " ".join(
                                [
                                    str(a.get("title", "")),
                                    str(a.get("subtitle", "")),
                                    str(a.get("summary", "")),
                                    str(a.get("source", "")),
                                    str(a.get("categoryLabel", "")),
                                    " ".join(a.get("tags", [])),
                                ]
                            ).lower()
                            if q not in hay:
                                continue
                        filtered.append(a)

                    if sort_order == "shortest":
                        filtered.sort(key=lambda item: int(item.get("readTimeMinutes", 5)))

                    page = filtered[offset : offset + limit]
                    next_offset = offset + len(page) if offset + len(page) < len(filtered) else None

                    self._send_json(
                        200,
                        {
                            "appName": dataset.get("appName", "دیده‌بان فناوری"),
                            "appNameEn": dataset.get("appNameEn", "DidebanTech"),
                            "version": APP_VERSION,
                            "updatedAt": store.last_refresh_iso or dataset.get("updatedAt"),
                            "updatedAtJalali": dataset.get("updatedAtJalali", "۳۰ آذر ۱۴۰۵"),
                            "description": dataset.get("description", ""),
                            "categories": dataset.get("categories", []),
                            "feedSources": dataset.get("feedSources", []),
                            "sourceHealth": store.get_source_health_snapshot(),
                            "articles": page,
                            "total": len(filtered),
                            "offset": offset,
                            "limit": limit,
                            "hasMore": next_offset is not None,
                            "nextOffset": next_offset,
                            "stats": stats,
                        },
                    )
                except Exception as exc:
                    self._send_json(500, {"error": f"خطا در خواندن فهرست اخبار: {exc}"})
                return

            if parsed.path == "/api/sources":
                try:
                    dataset = store.read_dataset()
                    self._send_json(
                        200,
                        {
                            "sources": dataset.get("feedSources", []),
                            "health": store.get_source_health_snapshot(),
                        },
                    )
                except Exception:
                    self._send_json(500, {"error": "خطا در دریافت فهرست منابع"})
                return

            if parsed.path == "/api/article/full":
                raw_url = qs.get("url", [""])[0].strip()
                if not raw_url or len(raw_url) > 1200:
                    self._send_json(400, {"error": "نشانی مقاله معتبر نیست"})
                    return
                status, payload = store.fetch_full_article(raw_url)
                self._send_json(status, payload)
                return

            if parsed.path == "/api/app/update":
                self._send_json(200, check_app_update())
                return

            # سرو فایل‌های استاتیک فرانت‌اند WinUI 3 (با جلوگیری از Path Traversal)
            rel_path = urllib.parse.unquote(parsed.path).lstrip("/")
            candidate = (dist_root / rel_path).resolve()
            if not candidate.is_relative_to(dist_root) or not candidate.is_file():
                candidate = dist_root / "index.html"

            if not candidate.is_file():
                self._send_json(404, {"error": "فایل‌های رابط کاربری یافت نشدند."})
                return

            mime_type, _ = mimetypes.guess_type(str(candidate))
            if not mime_type:
                mime_type = "application/octet-stream"
            data = candidate.read_bytes()
            suffix = candidate.suffix.lower()
            if "/assets/" in candidate.as_posix():
                cache_hdr = "public, max-age=31536000, immutable"
            elif suffix in {".webp", ".png", ".jpg", ".jpeg", ".ico", ".woff2", ".woff"}:
                cache_hdr = "public, max-age=604800"
            elif suffix == ".html":
                cache_hdr = "no-cache"
            else:
                cache_hdr = "public, max-age=3600"
            self.send_response(200)
            self.send_header("Content-Type", mime_type)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", cache_hdr)
            self.end_headers()
            self.wfile.write(data)

    return DidebanHandler


def pick_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def main() -> None:
    mimetypes.add_type("application/javascript", ".js")
    mimetypes.add_type("text/css", ".css")
    mimetypes.add_type("image/webp", ".webp")
    mimetypes.add_type("font/woff2", ".woff2")
    mimetypes.add_type("application/manifest+json", ".webmanifest")

    dist_dir = find_web_dist_dir()
    data_file = find_data_file()
    sources_file = find_sources_file()
    cache_file = get_cache_file()
    custom_sources_file = get_custom_sources_file()
    window_state_file = get_window_state_file()
    store = NewsStore(
        data_file,
        sources_file=sources_file,
        cache_file=cache_file,
        custom_sources_file=custom_sources_file,
    )

    port = pick_free_port()
    server = ThreadingHTTPServer(("127.0.0.1", port), make_handler(store, dist_dir))
    server_url = f"http://127.0.0.1:{port}"

    server_thread = threading.Thread(target=server.serve_forever, daemon=True)
    server_thread.start()

    # همگام‌سازی اولیه فیدهای فارسی در پس‌زمینه بدون کند کردن باز شدن پنجره
    threading.Thread(target=store.sync_feeds, daemon=True).start()

    if "--server-only" in sys.argv:
        print(f"DidebanTech Python server listening at {server_url} (dist={dist_dir})")
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            server.shutdown()
        return

    if webview is not None:
        win_state = load_window_state(window_state_file)
        window = webview.create_window(
            title="دیده‌بان فناوری — خبرخوان هوش مصنوعی، برنامه‌نویسی و تکنولوژی",
            url=server_url,
            width=win_state["width"],
            height=win_state["height"],
            x=win_state["x"],
            y=win_state["y"],
            min_size=(900, 620),
            background_color="#1B1E24",
            text_select=True,
        )

        state_lock = threading.Lock()
        current_state = dict(win_state)

        def on_resized(width: int, height: int) -> None:
            with state_lock:
                current_state["width"] = width
                current_state["height"] = height

        def on_moved(x: int, y: int) -> None:
            with state_lock:
                current_state["x"] = x
                current_state["y"] = y

        def on_closing() -> None:
            with state_lock:
                save_window_state(window_state_file, current_state)

        try:
            window.events.resized += on_resized
            window.events.moved += on_moved
            window.events.closing += on_closing
        except Exception:
            pass

        try:
            webview.start(gui="edgechromium" if os.name == "nt" else None)
        except Exception:
            try:
                webview.start()
            except Exception:
                webbrowser.open(server_url)
                input("برای بستن برنامه کلید Enter را بزنید...")
        finally:
            save_window_state(window_state_file, current_state)
            server.shutdown()
    else:
        print(f"کتابخانه pywebview نصب نیست؛ برنامه در مرورگر باز شد: {server_url}")
        webbrowser.open(server_url)
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            server.shutdown()


if __name__ == "__main__":
    main()
