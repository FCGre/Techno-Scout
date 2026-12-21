"""
دیده‌بان فناوری (DidebanTech) - اپلیکیشن دسکتاپ خبرخوان حوزه کامپیوتر، آی‌تی، هوش مصنوعی و برنامه‌نویسی
ساخته‌شده با Python و PyQt6 | رابط کاربری کاملاً فارسی (RTL) با انیمیشن‌های روان
"""

from __future__ import annotations

import csv
import html
import json
import os
import re
import sys
import webbrowser
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

import feedparser
from PyQt6.QtCore import (
    QEasingCurve,
    QPropertyAnimation,
    QSize,
    Qt,
    QThread,
    pyqtSignal,
)
from PyQt6.QtGui import QColor, QFont, QFontDatabase, QIcon
from PyQt6.QtWidgets import (
    QApplication,
    QDialog,
    QFileDialog,
    QFrame,
    QGraphicsDropShadowEffect,
    QGraphicsOpacityEffect,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QMainWindow,
    QMessageBox,
    QPushButton,
    QScrollArea,
    QVBoxLayout,
    QWidget,
)


def resource_path(relative_path: str) -> Path:
    """Resolve bundled resources reliably in both source mode and PyInstaller EXE."""
    base_dir = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
    return base_dir / relative_path


def user_data_path(filename: str) -> Path:
    """Keep writable data beside the executable or in the user's app folder."""
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent / filename
    return Path(__file__).resolve().parent / filename


def strip_html(raw: str) -> str:
    clean = re.sub(r"<[^>]+>", " ", raw or "")
    clean = html.unescape(clean)
    return re.sub(r"\s+", " ", clean).strip()


ALLOWED_RSS_SOURCES = [
    ("زومیت", "zoomit", "hardware", "سخت‌افزار", "https://www.zoomit.ir/feed/"),
    ("دیجیاتو", "digiato", "ai", "هوش مصنوعی", "https://digiato.com/feed"),
    ("کوئرا بلاگ", "quera", "programming", "برنامه‌نویسی", "https://quera.org/blog/feed/"),
    ("آی‌تی‌رسان", "itresan", "hardware", "سخت‌افزار", "https://itresan.com/feed/"),
    ("ترنجی", "toranji", "hardware", "سخت‌افزار", "https://toranji.ir/feed/"),
    ("سخت‌افزارمگ", "sakhtafzarmag", "hardware", "سخت‌افزار", "https://www.sakhtafzarmag.com/feed"),
    ("گجت‌نیوز", "gadgetnews", "ai", "هوش مصنوعی", "https://gadgetnews.net/feed/"),
    ("پیوست", "peivast", "cloud", "ابری و آی‌تی", "https://peivast.com/feed/"),
    ("آی‌تی‌ایران", "itiran", "cloud", "ابری و آی‌تی", "https://www.itiran.com/feed/"),
    ("زوم‌تک", "zoomtech", "programming", "برنامه‌نویسی", "https://zoomtech.org/feed/"),
    ("تک‌را", "techrato", "cybersecurity", "امنیت سایبری", "https://techrato.com/feed/"),
]


def detect_persian_category(text: str, fallback_id: str, fallback_label: str):
    t = text.lower()
    if any(k in t for k in ("هوش مصنوعی", "مدل زبانی", "چت‌جی‌پی‌تی", "chatgpt", "gemini", "openai", "کلاد", "یادگیری ماشین", "ai", "llm")):
        return "ai", "هوش مصنوعی"
    if any(k in t for k in ("برنامه‌نویسی", "برنامه نویسی", "پایتون", "جاوااسکریپت", "python", "rust", "react", "گیت‌هاب", "کدنویسی", "توسعه‌دهنده", "نرم‌افزار", "الگوریتم")):
        return "programming", "برنامه‌نویسی"
    if any(k in t for k in ("امنیت", "هک", "آسیب‌پذیری", "باج‌افزار", "فیشینگ", "رمزنگاری", "حریم خصوصی", "سایبری", "passkey")):
        return "cybersecurity", "امنیت سایبری"
    if any(k in t for k in ("ابری", "کلود", "سرور", "شبکه", "دواپس", "اینترنت", "وای‌فای", "استارتاپ", "اپراتور", "cloud", "linux")):
        return "cloud", "ابری و آی‌تی"
    if any(k in t for k in ("پردازنده", "گرافیک", "تراشه", "اینتل", "انویدیا", "مادربرد", "رم", "حافظه", "ssd", "cpu", "gpu", "npu", "لپ‌تاپ")):
        return "hardware", "سخت‌افزار"
    return fallback_id, fallback_label

LIGHT_QSS = """
QMainWindow, QWidget#rootCanvas {
    background-color: #F8FAFC;
    color: #0F172A;
}
QFrame#headerBar {
    background-color: #FFFFFF;
    border-bottom: 1px solid #E2E8F0;
}
QFrame#newsCard {
    background-color: #FFFFFF;
    border: 1px solid #E2E8F0;
    border-radius: 14px;
}
QFrame#newsCard:hover {
    border: 1px solid #93C5FD;
    background-color: #FFFFFF;
}
QLineEdit#searchInput {
    background-color: #F1F5F9;
    border: 1px solid #CBD5E1;
    border-radius: 10px;
    padding: 8px 14px;
    color: #0F172A;
    font-size: 13px;
}
QLineEdit#searchInput:focus {
    border: 1px solid #1D4ED8;
    background-color: #FFFFFF;
}
QPushButton#primaryBtn {
    background-color: #1D4ED8;
    color: #FFFFFF;
    border: none;
    border-radius: 10px;
    padding: 9px 18px;
    font-weight: 600;
    font-size: 13px;
}
QPushButton#primaryBtn:hover {
    background-color: #1E40AF;
}
QPushButton#secondaryBtn {
    background-color: #FFFFFF;
    color: #1E293B;
    border: 1px solid #CBD5E1;
    border-radius: 10px;
    padding: 8px 14px;
    font-size: 13px;
}
QPushButton#secondaryBtn:hover {
    background-color: #F1F5F9;
}
QPushButton#catTab {
    background-color: transparent;
    color: #475569;
    border: none;
    border-radius: 9px;
    padding: 7px 14px;
    font-size: 13px;
    font-weight: 500;
}
QPushButton#catTab[active="true"] {
    background-color: #EFF6FF;
    color: #1D4ED8;
    font-weight: 700;
}
QLabel#mutedMeta {
    color: #64748B;
    font-size: 12px;
}
QLabel#cardTitle {
    color: #0F172A;
    font-size: 16px;
    font-weight: 700;
}
QLabel#cardSummary {
    color: #334155;
    font-size: 13px;
}
"""

DARK_QSS = """
QMainWindow, QWidget#rootCanvas {
    background-color: #090E17;
    color: #F1F5F9;
}
QFrame#headerBar {
    background-color: #0F172A;
    border-bottom: 1px solid #1E293B;
}
QFrame#newsCard {
    background-color: #0F172A;
    border: 1px solid #1E293B;
    border-radius: 14px;
}
QFrame#newsCard:hover {
    border: 1px solid #3B82F6;
}
QLineEdit#searchInput {
    background-color: #1E293B;
    border: 1px solid #334155;
    border-radius: 10px;
    padding: 8px 14px;
    color: #F1F5F9;
    font-size: 13px;
}
QLineEdit#searchInput:focus {
    border: 1px solid #3B82F6;
}
QPushButton#primaryBtn {
    background-color: #2563EB;
    color: #FFFFFF;
    border: none;
    border-radius: 10px;
    padding: 9px 18px;
    font-weight: 600;
    font-size: 13px;
}
QPushButton#primaryBtn:hover {
    background-color: #1D4ED8;
}
QPushButton#secondaryBtn {
    background-color: #0F172A;
    color: #E2E8F0;
    border: 1px solid #334155;
    border-radius: 10px;
    padding: 8px 14px;
    font-size: 13px;
}
QPushButton#secondaryBtn:hover {
    background-color: #1E293B;
}
QPushButton#catTab {
    background-color: transparent;
    color: #94A3B8;
    border: none;
    border-radius: 9px;
    padding: 7px 14px;
    font-size: 13px;
    font-weight: 500;
}
QPushButton#catTab[active="true"] {
    background-color: #1E3A8A;
    color: #DBEAFE;
    font-weight: 700;
}
QLabel#mutedMeta {
    color: #94A3B8;
    font-size: 12px;
}
QLabel#cardTitle {
    color: #F8FAFC;
    font-size: 16px;
    font-weight: 700;
}
QLabel#cardSummary {
    color: #CBD5E1;
    font-size: 13px;
}
"""


class FeedRefreshWorker(QThread):
    """Background thread for non-blocking RSS synchronization."""

    finished_signal = pyqtSignal(list, int)

    def run(self) -> None:
        fetched: List[Dict[str, Any]] = []
        succeeded = 0
        for source_name, source_id, cat_id, cat_label, url in ALLOWED_RSS_SOURCES:
            try:
                parsed = feedparser.parse(url)
                if not parsed.entries:
                    continue
                succeeded += 1
                for entry in parsed.entries[:5]:
                    title = strip_html(entry.get("title", ""))
                    if not title or not re.search(r"[\u0600-\u06FF]", title):
                        continue
                    summary = strip_html(entry.get("summary", entry.get("description", "")))[:280]
                    detected_id, detected_label = detect_persian_category(f"{title} {summary}", cat_id, cat_label)
                    link = entry.get("link", url)
                    if not link.startswith(("https://", "http://")):
                        link = url
                    fetched.append(
                        {
                            "id": f"{source_id}-{abs(hash(link))}",
                            "title": title,
                            "subtitle": f"منتشرشده در وب‌سایت {source_name}",
                            "summary": summary or "برای مطالعه متن کامل خبر روی دکمه مشاهده منبع کلیک کنید.",
                            "content": [summary or "این خبر به‌صورت زنده از فید RSS فارسی دریافت شده است."],
                            "keyTakeaways": [f"منبع اصلی: {source_name}"],
                            "category": detected_id,
                            "categoryLabel": detected_label,
                            "source": source_name,
                            "author": source_name,
                            "publishedAt": datetime.utcnow().isoformat() + "Z",
                            "jalaliDate": "همگام‌سازی زنده",
                            "readTimeMinutes": 3,
                            "sourceUrl": link,
                            "tags": [cat_label, source_name],
                            "isLive": True,
                        }
                    )
            except Exception:
                continue
        self.finished_signal.emit(fetched, succeeded)


class ArticleReaderDialog(QDialog):
    """Clean RTL editorial article reader with font zoom and external link."""

    def __init__(self, article: Dict[str, Any], is_dark: bool, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self.article = article
        self.font_size = 14
        self.setWindowTitle(article.get("title", "مطالعه خبر"))
        self.setMinimumSize(680, 560)
        self.setLayoutDirection(Qt.LayoutDirection.RightToLeft)

        bg = "#0F172A" if is_dark else "#FFFFFF"
        fg = "#F1F5F9" if is_dark else "#0F172A"
        muted = "#94A3B8" if is_dark else "#64748B"
        border = "#1E293B" if is_dark else "#E2E8F0"
        self.setStyleSheet(f"QDialog {{ background-color: {bg}; color: {fg}; }}")

        root = QVBoxLayout(self)
        root.setContentsMargins(28, 24, 28, 24)
        root.setSpacing(14)

        meta = QLabel(
            f"{article.get('categoryLabel', '')}  ·  {article.get('source', '')}  ·  "
            f"{article.get('jalaliDate', '')}  ·  {article.get('readTimeMinutes', 3)} دقیقه مطالعه"
        )
        meta.setStyleSheet(f"color: {muted}; font-size: 12px;")
        root.addWidget(meta)

        title = QLabel(article.get("title", ""))
        title.setWordWrap(True)
        title.setStyleSheet(f"color: {fg}; font-size: 20px; font-weight: 800;")
        root.addWidget(title)

        sep = QFrame()
        sep.setFixedHeight(1)
        sep.setStyleSheet(f"background-color: {border};")
        root.addWidget(sep)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)
        body_wrap = QWidget()
        body_layout = QVBoxLayout(body_wrap)
        body_layout.setContentsMargins(0, 8, 0, 8)
        body_layout.setSpacing(14)

        paragraphs = article.get("content") or [article.get("summary", "")]
        self.body_labels: List[QLabel] = []
        for para in paragraphs:
            lbl = QLabel(para)
            lbl.setWordWrap(True)
            lbl.setStyleSheet(f"color: {fg}; font-size: {self.font_size}px; line-height: 1.9;")
            self.body_labels.append(lbl)
            body_layout.addWidget(lbl)

        takeaways = article.get("keyTakeaways") or []
        if takeaways:
            t_head = QLabel("نکات کلیدی:")
            t_head.setStyleSheet(f"color: {fg}; font-size: 14px; font-weight: 700; margin-top: 8px;")
            body_layout.addWidget(t_head)
            for item in takeaways:
                t_lbl = QLabel(f"•  {item}")
                t_lbl.setWordWrap(True)
                t_lbl.setStyleSheet(f"color: {muted}; font-size: 13px;")
                body_layout.addWidget(t_lbl)

        body_layout.addStretch()
        scroll.setWidget(body_wrap)
        root.addWidget(scroll, 1)

        actions = QHBoxLayout()
        zoom_out = QPushButton("کوچک‌تر (-A)")
        zoom_out.setObjectName("secondaryBtn")
        zoom_out.clicked.connect(lambda: self._change_font(-1))

        zoom_in = QPushButton("بزرگ‌تر (+A)")
        zoom_in.setObjectName("secondaryBtn")
        zoom_in.clicked.connect(lambda: self._change_font(1))

        open_src = QPushButton("مشاهده منبع اصلی")
        open_src.setObjectName("primaryBtn")
        open_src.clicked.connect(self._open_source)

        close_btn = QPushButton("بستن")
        close_btn.setObjectName("secondaryBtn")
        close_btn.clicked.connect(self.accept)

        actions.addWidget(open_src)
        actions.addWidget(zoom_in)
        actions.addWidget(zoom_out)
        actions.addStretch()
        actions.addWidget(close_btn)
        root.addLayout(actions)

    def _change_font(self, delta: int) -> None:
        self.font_size = max(12, min(20, self.font_size + delta))
        for lbl in self.body_labels:
            lbl.setStyleSheet(f"font-size: {self.font_size}px; line-height: 1.9;")

    def _open_source(self) -> None:
        url = self.article.get("sourceUrl", "")
        if url.startswith(("https://", "http://")):
            webbrowser.open(url)


class NewsCardWidget(QFrame):
    """Animated editorial card widget."""

    clicked = pyqtSignal(dict)
    bookmark_toggled = pyqtSignal(str)

    def __init__(self, article: Dict[str, Any], bookmarked: bool, delay_index: int = 0) -> None:
        super().__init__()
        self.article = article
        self.setObjectName("newsCard")
        self.setCursor(Qt.CursorShape.PointingHandCursor)

        layout = QVBoxLayout(self)
        layout.setContentsMargins(20, 18, 20, 18)
        layout.setSpacing(10)

        top = QHBoxLayout()
        meta = QLabel(
            f"{article.get('categoryLabel', '')}  ·  {article.get('source', '')}  ·  "
            f"{article.get('jalaliDate', '')}  ·  {article.get('readTimeMinutes', 3)} دقیقه"
        )
        meta.setObjectName("mutedMeta")
        top.addWidget(meta)
        top.addStretch()

        bm_btn = QPushButton("نشان‌شده" if bookmarked else "نشان کردن")
        bm_btn.setObjectName("secondaryBtn")
        bm_btn.setFixedHeight(30)
        bm_btn.clicked.connect(lambda: self.bookmark_toggled.emit(article["id"]))
        top.addWidget(bm_btn)
        layout.addLayout(top)

        title = QLabel(article.get("title", ""))
        title.setObjectName("cardTitle")
        title.setWordWrap(True)
        layout.addWidget(title)

        summary = QLabel(article.get("summary", ""))
        summary.setObjectName("cardSummary")
        summary.setWordWrap(True)
        layout.addWidget(summary)

        # Smooth fade-in animation using QGraphicsOpacityEffect
        self._effect = QGraphicsOpacityEffect(self)
        self.setGraphicsEffect(self._effect)
        self._anim = QPropertyAnimation(self._effect, b"opacity", self)
        self._anim.setDuration(min(480, 220 + delay_index * 35))
        self._anim.setStartValue(0.0)
        self._anim.setEndValue(1.0)
        self._anim.setEasingCurve(QEasingCurve.Type.OutCubic)
        self._anim.start()

    def mousePressEvent(self, event) -> None:
        if event.button() == Qt.MouseButton.LeftButton:
            self.clicked.emit(self.article)
        super().mousePressEvent(event)


class DidebanTechApp(QMainWindow):
    """Main Persian News Feed Desktop Window."""

    CATEGORIES = [
        ("all", "همه اخبار"),
        ("ai", "هوش مصنوعی"),
        ("programming", "برنامه‌نویسی"),
        ("hardware", "سخت‌افزار"),
        ("cybersecurity", "امنیت سایبری"),
        ("cloud", "ابری و دواپس"),
        ("saved", "نشان‌شده‌ها"),
    ]

    def __init__(self) -> None:
        super().__init__()
        self.setWindowTitle("دیده‌بان فناوری — خبرخوان هوش مصنوعی و برنامه‌نویسی")
        self.resize(1180, 780)
        self.setLayoutDirection(Qt.LayoutDirection.RightToLeft)

        self.is_dark = False
        self.active_category = "all"
        self.search_query = ""
        self.articles: List[Dict[str, Any]] = []
        self.bookmarks: set[str] = set()
        self.worker: Optional[FeedRefreshWorker] = None
        self.cat_buttons: Dict[str, QPushButton] = {}

        self._load_data()
        self._build_ui()
        self._apply_theme()
        self._render_articles()

    def _load_data(self) -> None:
        saved_file = user_data_path("news_data.json")
        bundled_file = resource_path("news_data.json")
        data_file = saved_file if saved_file.exists() else bundled_file
        if data_file.exists():
            try:
                raw = json.loads(data_file.read_text(encoding="utf-8"))
                self.articles = raw.get("articles", [])
                self.bookmarks = set(raw.get("bookmarks", []))
            except Exception:
                self.articles = []

    def _save_data(self) -> None:
        payload = {
            "appName": "دیده‌بان فناوری",
            "version": "1.0.0",
            "updatedAt": datetime.utcnow().isoformat() + "Z",
            "bookmarks": sorted(self.bookmarks),
            "articles": self.articles,
        }
        try:
            user_data_path("news_data.json").write_text(
                json.dumps(payload, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
        except Exception:
            pass

    def _build_ui(self) -> None:
        root = QWidget()
        root.setObjectName("rootCanvas")
        self.setCentralWidget(root)
        outer = QVBoxLayout(root)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.setSpacing(0)

        # Header
        header = QFrame()
        header.setObjectName("headerBar")
        h_layout = QHBoxLayout(header)
        h_layout.setContentsMargins(28, 16, 28, 16)
        h_layout.setSpacing(14)

        brand = QLabel("دیده‌بان فناوری")
        brand.setStyleSheet("font-size: 20px; font-weight: 800;")
        h_layout.addWidget(brand)

        self.search_input = QLineEdit()
        self.search_input.setObjectName("searchInput")
        self.search_input.setPlaceholderText("جست‌وجو در اخبار هوش مصنوعی، پایتون، سخت‌افزار و امنیت...")
        self.search_input.textChanged.connect(self._on_search)
        h_layout.addWidget(self.search_input, 1)

        self.refresh_btn = QPushButton("همگام‌سازی RSS")
        self.refresh_btn.setObjectName("primaryBtn")
        self.refresh_btn.clicked.connect(self._refresh_feeds)
        h_layout.addWidget(self.refresh_btn)

        export_btn = QPushButton("خروجی CSV")
        export_btn.setObjectName("secondaryBtn")
        export_btn.clicked.connect(self._export_csv)
        h_layout.addWidget(export_btn)

        self.theme_btn = QPushButton("حالت تیره")
        self.theme_btn.setObjectName("secondaryBtn")
        self.theme_btn.clicked.connect(self._toggle_theme)
        h_layout.addWidget(self.theme_btn)

        outer.addWidget(header)

        # Category Filter Bar
        filter_bar = QHBoxLayout()
        filter_bar.setContentsMargins(28, 14, 28, 10)
        filter_bar.setSpacing(6)
        for cat_id, label in self.CATEGORIES:
            btn = QPushButton(label)
            btn.setObjectName("catTab")
            btn.setProperty("active", cat_id == self.active_category)
            btn.clicked.connect(lambda _checked=False, cid=cat_id: self._select_category(cid))
            self.cat_buttons[cat_id] = btn
            filter_bar.addWidget(btn)
        filter_bar.addStretch()

        self.count_label = QLabel("")
        self.count_label.setObjectName("mutedMeta")
        filter_bar.addWidget(self.count_label)
        outer.addLayout(filter_bar)

        # Scrollable Feed Container
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)
        self.feed_container = QWidget()
        self.feed_container.setObjectName("rootCanvas")
        self.feed_layout = QVBoxLayout(self.feed_container)
        self.feed_layout.setContentsMargins(28, 8, 28, 28)
        self.feed_layout.setSpacing(14)
        scroll.setWidget(self.feed_container)
        outer.addWidget(scroll, 1)

    def _apply_theme(self) -> None:
        self.setStyleSheet(DARK_QSS if self.is_dark else LIGHT_QSS)
        self.theme_btn.setText("حالت روشن" if self.is_dark else "حالت تیره")

    def _toggle_theme(self) -> None:
        self.is_dark = not self.is_dark
        self._apply_theme()

    def _select_category(self, cat_id: str) -> None:
        self.active_category = cat_id
        for cid, btn in self.cat_buttons.items():
            btn.setProperty("active", cid == cat_id)
            btn.style().unpolish(btn)
            btn.style().polish(btn)
        self._render_articles()

    def _on_search(self, text: str) -> None:
        self.search_query = text.strip().lower()
        self._render_articles()

    def _toggle_bookmark(self, article_id: str) -> None:
        if article_id in self.bookmarks:
            self.bookmarks.remove(article_id)
        else:
            self.bookmarks.add(article_id)
        self._save_data()
        self._render_articles()

    def _open_article(self, article: Dict[str, Any]) -> None:
        dlg = ArticleReaderDialog(article, self.is_dark, self)
        dlg.exec()

    def _filtered_articles(self) -> List[Dict[str, Any]]:
        items = self.articles
        if self.active_category == "saved":
            items = [a for a in items if a.get("id") in self.bookmarks]
        elif self.active_category != "all":
            items = [a for a in items if a.get("category") == self.active_category]
        if self.search_query:
            items = [
                a
                for a in items
                if self.search_query in a.get("title", "").lower()
                or self.search_query in a.get("summary", "").lower()
                or self.search_query in a.get("source", "").lower()
            ]
        return items

    def _render_articles(self) -> None:
        while self.feed_layout.count():
            child = self.feed_layout.takeAt(0)
            if child.widget():
                child.widget().deleteLater()

        items = self._filtered_articles()
        self.count_label.setText(f"{len(items)} خبر")

        if not items:
            empty = QLabel("خبری با این فیلتر پیدا نشد.")
            empty.setAlignment(Qt.AlignmentFlag.AlignCenter)
            empty.setObjectName("mutedMeta")
            empty.setContentsMargins(0, 60, 0, 60)
            self.feed_layout.addWidget(empty)
            self.feed_layout.addStretch()
            return

        for idx, article in enumerate(items):
            card = NewsCardWidget(article, article.get("id") in self.bookmarks, idx)
            card.clicked.connect(self._open_article)
            card.bookmark_toggled.connect(self._toggle_bookmark)
            self.feed_layout.addWidget(card)
        self.feed_layout.addStretch()

    def _refresh_feeds(self) -> None:
        if self.worker and self.worker.isRunning():
            return
        self.refresh_btn.setEnabled(False)
        self.refresh_btn.setText("در حال دریافت...")
        self.worker = FeedRefreshWorker()
        self.worker.finished_signal.connect(self._on_refresh_done)
        self.worker.start()

    def _on_refresh_done(self, fetched: List[Dict[str, Any]], succeeded: int) -> None:
        self.refresh_btn.setEnabled(True)
        self.refresh_btn.setText("همگام‌سازی RSS")
        existing_titles = {a.get("title") for a in self.articles}
        new_items = [a for a in fetched if a.get("title") not in existing_titles]
        if new_items:
            self.articles = new_items + self.articles
            self._save_data()
            self._render_articles()
        QMessageBox.information(
            self,
            "همگام‌سازی انجام شد",
            f"تعداد {len(new_items)} خبر جدید از {succeeded} منبع زنده دریافت و ذخیره شد.",
        )

    def _export_csv(self) -> None:
        target, _ = QFileDialog.getSaveFileName(
            self,
            "ذخیره فایل CSV اخبار",
            "DidebanTech_Data.csv",
            "CSV Files (*.csv)",
        )
        if not target:
            return
        with open(target, "w", encoding="utf-8-sig", newline="") as f:
            writer = csv.writer(f)
            writer.writerow(["عنوان", "دسته‌بندی", "منبع", "نویسنده", "تاریخ", "زمان مطالعه (دقیقه)", "لینک"])
            for a in self._filtered_articles():
                writer.writerow(
                    [
                        a.get("title", ""),
                        a.get("categoryLabel", ""),
                        a.get("source", ""),
                        a.get("author", ""),
                        a.get("jalaliDate", ""),
                        a.get("readTimeMinutes", 3),
                        a.get("sourceUrl", ""),
                    ]
                )
        QMessageBox.information(self, "خروجی ذخیره شد", "فایل CSV با رمزگذاری UTF-8-SIG با موفقیت ذخیره شد.")


def load_persian_font(app: QApplication) -> None:
    font_file = resource_path("fonts/Vazirmatn-Regular.ttf")
    if font_file.exists():
        font_id = QFontDatabase.addApplicationFont(str(font_file))
        families = QFontDatabase.applicationFontFamilies(font_id)
        if families:
            app.setFont(QFont(families[0], 10))
            return
    for candidate in ("Vazirmatn", "Segoe UI", "Tahoma", "Noto Naskh Arabic"):
        if candidate in QFontDatabase.families():
            app.setFont(QFont(candidate, 10))
            return


def main() -> None:
    app = QApplication(sys.argv)
    app.setLayoutDirection(Qt.LayoutDirection.RightToLeft)
    load_persian_font(app)
    window = DidebanTechApp()
    window.show()
    sys.exit(app.exec())


if __name__ == "__main__":
    main()
