"""
تولید خودکار گزارش Word پروژه دیده‌بان فناوری (DOCX - چیدمان RTL)
"""

from __future__ import annotations

import json
from pathlib import Path
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn


def set_paragraph_rtl(paragraph) -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    bidi = OxmlElement("w:bidi")
    bidi.set(qn("w:val"), "1")
    p_pr.append(bidi)
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT


def add_rtl_paragraph(doc: Document, text: str, bold: bool = False, size: int = 11):
    p = doc.add_paragraph()
    set_paragraph_rtl(p)
    run = p.add_run(text)
    run.bold = bold
    run.font.name = "Vazirmatn"
    run.font.size = size * 12700
    r_pr = run._r.get_or_add_rPr()
    r_pr.append(OxmlElement("w:rtl"))
    return p


def build_report() -> None:
    data_path = Path("news_data.json")
    if not data_path.is_file():
        data_path = Path("../data/news_data.json")
    data = json.loads(data_path.read_text(encoding="utf-8"))
    sources = data.get("feedSources", [])
    articles = data.get("articles", [])

    doc = Document()
    add_rtl_paragraph(doc, "گزارش جامع پروژه اپلیکیشن خبرخوان «دیده‌بان فناوری»", bold=True, size=18)
    add_rtl_paragraph(
        doc,
        f"نسخه ۳.۰ — رابط کاربری WinUI 3 / Fluent 2 و فایل اجرایی ویندوز مبتنی بر Python + Edge WebView2 ({len(sources)} منبع فارسی زنده و {len(articles)} مقاله آرشیوی پایه)",
        size=12,
    )
    add_rtl_paragraph(
        doc,
        "این نرم‌افزار برای پوشش تخصصی اخبار کامپیوتر، فناوری اطلاعات، هوش مصنوعی، برنامه‌نویسی، سخت‌افزار و امنیت سایبری از معتبرترین رسانه‌های فارسی طراحی شده است.",
        size=11,
    )
    out_path = Path("Gozaresh_Dideban_Fannavari.docx")
    doc.save(out_path)
    print(f"Saved: {out_path.resolve()}")


if __name__ == "__main__":
    build_report()
