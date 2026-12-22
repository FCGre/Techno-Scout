# دیده‌بان فناوری (DidebanTech)

خبرخوان تخصصی فارسی در حوزه **کامپیوتر، فناوری اطلاعات، هوش مصنوعی، برنامه‌نویسی، سخت‌افزار و امنیت سایبری** با رابط کاربری **WinUI 3 / Windows 11 Fluent 2**، پوشش زنده از **۱۱ رسانه معتبر فناوری فارسی** و خروجی مستقل ویندوز (**EXE**) مبتنی بر **Python + Edge WebView2 (pywebview)**.

---

## ویژگی‌های کلیدی

- **رابط کاربری یکپارچه WinUI 3 / Fluent 2 (RTL فارسی)**: سطوح Mica و Acrylic، منوی ناوبری کناری جمع‌شونده (`NavigationView`) با نشانگر آبی انتخاب، نوار جست‌وجوی `AutoSuggestBox` با میانبر `/`, کارت‌های لایه‌دار با کنتراست تأییدشده **WCAG AA** در دو تم روشن (`#005FB8`) و تیره (`#60CDFF`).
- **بدون اسکرول‌بار مزاحم**: اسکرول نرم و روان در تمامی بخش‌ها بدون نمایش اسکرول‌بارهای پیش‌فرض مرورگر.
- **تایپوگرافی هدفمند**: فونت **لاله‌زار (Lalezar)** برای تیترها و عنوان‌های نمایشی، فونت **وزیرمتن (Vazirmatn)** برای متون خواندنی و خلاصه‌ها، و **JetBrains Mono** برای اعداد هم‌عرض.
- **۱۱ منبع زنده فارسی با لوگوی واقعی**: دریافت هم‌زمان فیدهای RSS فارسی، فیلتر سخت‌گیرانه محتوای فارسی، حذف خودکار ایموجی‌ها و آیکون‌های متفرقه (`wp-smiley`) و غنی‌سازی خودکار تصاویر واقعی مقالات از `og:image`.
- **کاور اختصاصی برای مقالات بدون عکس**: نمایش تصویر مرتبط با حوزه برنامه‌نویسی و فناوری برای مقالاتی که فاقد تصویر هستند.
- **اسکرول بی‌نهایت (Infinite Scroll)**: صفحه‌بندی سمت سرور (`offset`/`limit`) برای بارگذاری پیوسته و روان خبرهای قدیمی‌تر.
- **مطالعه مقاله کامل و تمام‌صفحه (Fullscreen Reader)**: دریافت ایمن و مستقیم متن کامل مقاله از سایت منبع با ساختار تیتر/پاراگراف/نقل‌قول، نوار پیشرفت مطالعه، کنترل اندازه فونت، عرض متن، تم، نشانک‌گذاری، کپی نشانی و دکمه‌های مقاله قبلی/بعدی.
- **امنیت سمت سرور (Web و Python)**: محدودسازی دامنه‌ها (SSRF Allowlist) به ۱۱ رسانه مجاز، پاک‌سازی کامل HTML، نمایش امن متن در React و عدم تزریق HTML خام، به همراه تولید شناسه یکتای SHA-256 برای حذف تکراری‌ها.
- **خروجی EXE کاملاً همسان با پیش‌نمایش**: فایل اجرایی `DidebanTech.exe` دقیقاً همان رابط کاربری WinUI 3 ساخته‌شده را در پنجره بومی Windows WebView2 و با بک‌اند محلی پایتون اجرا می‌کند (بدون نیاز به نصب Node.js روی سیستم کاربر).

---

## منابع خبری فارسی متصل (۱۱ وب‌سایت)

| ردیف | نام رسانه | حوزه اصلی | آدرس وب‌سایت |
| :---: | :--- | :--- | :--- |
| ۰۱ | زومیت | سخت‌افزار | [zoomit.ir](https://www.zoomit.ir) |
| ۰۲ | دیجیاتو | هوش مصنوعی | [digiato.com](https://digiato.com) |
| ۰۳ | کوئرا بلاگ | برنامه‌نویسی | [quera.org/blog](https://quera.org/blog) |
| ۰۴ | آی‌تی‌رسان | سخت‌افزار | [itresan.com](https://itresan.com) |
| ۰۵ | ترنجی | سخت‌افزار | [toranji.ir](https://toranji.ir) |
| ۰۶ | سخت‌افزارمگ | سخت‌افزار | [sakhtafzarmag.com](https://www.sakhtafzarmag.com) |
| ۰۷ | گجت‌نیوز | هوش مصنوعی | [gadgetnews.net](https://gadgetnews.net) |
| ۰۸ | پیوست | ابری و آی‌تی | [peivast.com](https://peivast.com) |
| ۰۹ | آی‌تی‌ایران | ابری و آی‌تی | [itiran.com](https://www.itiran.com) |
| ۱۰ | زوم‌تک | برنامه‌نویسی | [zoomtech.org](https://zoomtech.org) |
| ۱۱ | تک‌را | امنیت سایبری | [techrato.com](https://techrato.com) |

---

## ساختار پروژه

```text
├── .github/workflows/
│   └── build-exe.yml            # بیلد خودکار DidebanTech.exe روی ویندوز در GitHub Actions
├── data/
│   └── news_data.json           # لیست منابع فارسی و داده‌های آرشیو پایه
├── deliverables/
│   ├── app.py                   # اپلیکیشن دسکتاپ پایتون (سرور محلی + پنجره WebView2)
│   ├── build_exe.spec           # تنظیمات بسته‌بندی PyInstaller (شامل رابط کاربری و گواهی SSL)
│   ├── build_exe.bat            # اسکریپت بیلد محلی EXE روی ویندوز
│   ├── dideban.ico              # آیکون چندسایزه ویندوز
│   ├── requirements.txt         # وابستگی‌های پایتون
│   ├── Gozaresh_Dideban_Fannavari.docx  # گزارش کامل پروژه در قالب Word
│   ├── DidebanTech_Data.json / .csv     # فایل داده‌های پروژه
│   └── README_FA.md             # راهنمای اجرای نسخه پایتون
├── shared/
│   └── types.ts                 # تایپ‌های مشترک میان فرانت‌اند و بک‌اند
├── src/
│   ├── assets/
│   │   ├── images/              # تصاویر سرمقاله و کاور پیش‌فرض مرتبط با فناوری
│   │   └── logos/               # لوگوی واقعی هر ۱۱ رسانه فارسی
│   ├── components/
│   │   ├── Header.tsx           # منوی ناوبری WinUI 3 و نوار فرمان Acrylic
│   │   ├── ArticleReader.tsx    # مطالعه تمام‌صفحه و دریافت متن کامل مقاله
│   │   ├── SourcesView.tsx      # کارت‌های منابع فارسی با لوگوی واقعی
│   │   ├── SourceLogo.tsx       # نمایشگر لوگوی رسانه‌ها
│   │   └── EditorialImage.tsx   # نمایشگر تصویر با کاور جایگزین اختصاصی
│   ├── App.tsx                  # صفحه اصلی و مدیریت اسکرول بی‌نهایت
│   └── index.css                # توکن‌های Mica/Acrylic/Fluent 2 و پنهان‌سازی اسکرول‌بارها
├── DESIGN.md                    # سند جهت‌دهی طراحی و استاندارد کنتراست رنگ‌ها
├── server.ts                    # سرور Express توسعه وب و پراکسی RSS/متن کامل
└── package.json
```

---

## نحوه اجرا

### ۱. اجرای نسخه وب (محیط توسعه)
```bash
npm install
npm run dev
```
برنامه روی آدرس `http://localhost:3000` در دسترس خواهد بود.

### ۲. ساخت فایل اجرایی ویندوز (`DidebanTech.exe`) از طریق GitHub Actions
1. پروژه را به گیت‌هاب ارسال کنید.
2. وارد تب **Actions** شوید و workflow با نام **Build Windows EXE (DidebanTech)** را انتخاب کنید.
3. در صورت نیاز دکمه **Run workflow** را بزنید (یا هنگام push روی `main` به‌صورت خودکار اجرا می‌شود).
4. پس از پایان بیلد، فایل `DidebanTech.exe` از بخش **Artifacts** با نام `DidebanTech-Windows-EXE` قابل دانلود است (روی تگ‌های `v*` در بخش **Releases** نیز منتشر می‌شود).

### ۳. اجرای مستقیم یا بیلد محلی با پایتون روی ویندوز
```bat
cd deliverables
build_exe.bat
```
خروجی در مسیر `deliverables/dist/DidebanTech.exe` ساخته می‌شود. همچنین برای اجرای بدون بیلد پس از `npm run build`:
```bash
pip install -r deliverables/requirements.txt
python deliverables/app.py
```

---

## معماری سیستم

```text
[۱۱ فید RSS فارسی + صفحات مقاله]
               │  (HTTPS + SSRF Allowlist + حذف ایموجی + استخراج og:image)
               ▼
   ┌─────────────────────────────────────┐
   │  بک‌اند محلی API                     │
   │  • نسخه وب: Express (server.ts)     │
   │  • نسخه EXE: Python (app.py)        │
   │    /api/news | /api/feeds/refresh   │
   │    /api/article/full                │
   └──────────────────┬──────────────────┘
                      ▼
   ┌─────────────────────────────────────┐
   │  رابط کاربری واحد WinUI 3 / Fluent 2 │
   │  React 19 + TypeScript + Tailwind   │
   │  (در پنجره Edge WebView2 یا مرورگر) │
   └─────────────────────────────────────┘
```

---

## مدارک پروژه (پوشه `deliverables/`)
- **`Gozaresh_Dideban_Fannavari.docx`**: گزارش کامل پروژه شامل معرفی، معماری، طراحی WinUI 3، امنیت، لیست منابع و مستندات فنی.
- **`DidebanTech_Data.json` و `DidebanTech_Data.csv`**: فایل داده‌های ساخت‌یافته اپلیکیشن.
- **`app.py`، `build_exe.spec`، `build_exe.bat` و `dideban.ico`**: مجموعه کامل ساخت خروجی اجرایی ویندوز (`DidebanTech.exe`).

---

## بررسی کیفیت کد
```bash
npm run lint     # بررسی خطاهای TypeScript
npm run build    # بیلد نهایی فرانت‌اند در پوشه dist/
```
