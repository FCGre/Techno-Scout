"""
تولید خودکار گزارش Word پروژه دیده‌بان فناوری با فرمت DOCX و چیدمان راست‌به‌چپ (RTL)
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
    rtl = OxmlElement("w:rtl")
    r_pr.append(rtl)
    return p


def build_report() -> None:
    data = json.loads(Path("news_data.json").read_text(encoding="utf-8"))
    articles = data.get("articles", [])

    doc = Document()
    add_rtl_paragraph(doc, "گزارش جامع پروژه اپلیکیشن خبرخوان دیده‌بان فناوری", bold=True, size=18)
    add_rtl_paragraph(doc, f"تعداد کل اخبار ذخیره‌شده: {len(articles)} مقاله تخصصی", size=12)
    add_rtl_paragraph(
        doc,
        "این نرم‌افزار با زبان پایتون و کتابخانه PyQt6 جهت پوشش اخبار کامپیوتر، هوش مصنوعی، برنامه‌نویسی، سخت‌افزار و امنیت سایبری طراحی شده است.",
        size=11,
    )

    add_rtl_paragraph(doc, "فهرست اخبار نمونه موجود در پایگاه داده:", bold=True, size=14)
    for idx, item in enumerate(articles, 1):
        add_rtl_paragraph(
            doc,
            f"{idx}. {item.get('title', '')} — منبع: {item.get('source', '')} ({item.get('jalaliDate', '')})",
            size=10,
        )

    out_path = Path("Gozaresh_Dideban_Fannavari.docx")
    doc.save(out_path)
    print(f"گزارش Word با موفقیت ساخته شد: {out_path.resolve()}")


if __name__ == "__main__":
    build_report()
