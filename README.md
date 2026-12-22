# دیده‌بان فناوری (DidebanTech)

خبرخوان تخصصی فارسی در حوزه **کامپیوتر، فناوری اطلاعات، هوش مصنوعی، برنامه‌نویسی، سخت‌افزار و امنیت سایبری** با رابط کاربری مسطح **WinUI 3 / Windows 11 Fluent 2**، پوشش زنده از **۱۱ رسانه معتبر فناوری فارسی** (به‌علاوه امکان افزودن فیدهای دلخواه `HTTPS`)، قابلیت نصب **PWA** با پشتیبانی آفلاین و خروجی مستقل ویندوز (**EXE**) مبتنی بر **Python + Edge WebView2 (`pywebview`)**.

---

## ویژگی‌های کلیدی

- **رابط کاربری یکپارچه WinUI 3 / Fluent 2 (RTL فارسی)**: سطوح Mica و Acrylic، دکمه‌های مسطح دوبعدی، منوی ناوبری کناری جمع‌شونده (`NavigationView`)، جست‌وجوی سریع با میانبر `/`، و دو تم روشن (`#005FB8`) و تیره (`#60CDFF`).
- **بدون اسکرول‌بار مزاحم**: اسکرول روان در کل برنامه بدون نمایش اسکرول‌بارهای پیش‌فرض مرورگر.
- **تایپوگرافی بومی‌شده (آفلاین)**: فونت‌های **لاله‌زار (Lalezar)** برای تیترها، **وزیرمتن (Vazirmatn)** برای متون خواندنی و **JetBrains Mono** برای اعداد هم‌عرض به‌صورت محلی در بسته نهایی قرار گرفته‌اند.
- **۱۱ منبع زنده فارسی + مدیریت منابع دلخواه**:
  - دریافت هم‌زمان فیدهای RSS/Atom با پشتیبانی از هدرهای شرطی (`ETag` / `If-Modified-Since`) و کد پاسخ `304 Not Modified`.
  - پایش وضعیت سلامت هر منبع (زمان آخرین دریافت، تعداد خبرها، وضعیت سالم/بدون تغییر/خطا)، فعال‌سازی/غیرفعال‌سازی و به‌روزرسانی تکی هر فید.
  - امکان افزودن و حذف فیدهای دلخواه با اعتبارسنجی `HTTPS` و بررسی دامنه عمومی.
- **جست‌وجو، فیلتر و هایلایت امن**: فیلتر بازه زمانی (`امروز` / `هفته اخیر` / `همه زمان‌ها`)، مرتب‌سازی (`جدیدترین` / `کوتاه‌ترین مطالعه`)، فیلتر «فقط خوانده‌نشده» و هایلایت عبارت جست‌وجوشده بدون تزریق HTML خام.
- **مطالعه پیشرفته و آفلاین (Article Reader)**:
  - استخراج ساختاریافته متن کامل مقاله از سایت منبع با **Cheerio** (بک‌اند وب) و **BeautifulSoup** (بک‌اند دسکتاپ پایتون با پشتیبان Regex).
  - تم‌های مطالعه **پیش‌فرض / کاغذی (Sepia) / تیره عمیق (OLED)**، تنظیم اندازه فونت، فاصله خطوط و عرض متن.
  - خوانش صوتی فارسی مبتنی بر `speechSynthesis` مرورگر با کنترل پخش/توقف و سرعت خوانش.
  - ذخیره آفلاین متن کامل مقالات نشان‌شده و خروجی `JSON` / `CSV` با پشتیبانی UTF-8 BOM.
  - مودال کلیدهای میانبر (`?`)، میانبرهای جابه‌جایی مقاله (`J`/`K` و فلش‌ها) و دکمه `Esc`.
- **PWA و دسکتاپ همسان**: پشتیبانی کامل از نصب روی دستگاه (Web App Manifest، آیکون‌های استاندارد و `maskable`، بنر حالت آفلاین) و اجرای دقیقاً همان رابط کاربری در فایل اجرایی `DidebanTech.exe` با ذخیره خودکار اندازه و موقعیت پنجره و امکان بررسی نسخه جدید (`DIDEBAN_GITHUB_REPO`).

---

## منابع خبری فارسی پیش‌فرض (۱۱ وب‌سایت)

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
├── .github/
│   ├── dependabot.yml           # بررسی خودکار به‌روزرسانی وابستگی‌ها
│   └── workflows/build-exe.yml  # اجرای تست‌های Playwright E2E و بیلد DidebanTech.exe
├── data/
│   └── news_data.json           # آرشیو پایه و داده‌های اولیه
├── deliverables/
│   ├── app.py                   # سرور محلی پایتون و پنجره بومی Edge WebView2
│   ├── build_exe.spec           # تنظیمات PyInstaller
│   ├── build_exe.bat            # اسکریپت بیلد محلی EXE روی ویندوز
│   ├── dideban.ico              # آیکون ویندوز
│   ├── requirements.txt         # وابستگی‌های نسخه پایتون
│   ├── tests/test_app.py        # تست‌های واحد پایتون
│   ├── Gozaresh_Dideban_Fannavari.docx  # گزارش کامل پروژه (Word)
│   ├── DidebanTech_Data.json / .csv     # داده‌های ساخت‌یافته پروژه
│   └── README_FA.md             # راهنمای نسخه دسکتاپ پایتون
├── e2e/
│   └── smoke.spec.ts            # تست‌های سرتاسری Playwright
├── public/                      # آیکون‌های PWA و اپل
├── shared/
│   ├── sources.json             # منبع واحد تعریف ۱۱ رسانه فارسی
│   └── types.ts                 # تایپ‌های مشترک میان فرانت‌اند و بک‌اند
├── src/
│   ├── assets/                  # تصاویر بهینه WebP و لوگوهای ۱۱ رسانه
│   ├── components/              # کامپوننت‌های رابط کاربری WinUI 3
│   ├── hooks/                   # هوک‌های نشانک، تاریخچه، تنظیمات، PWA و وضعیت آنلاین
│   ├── utils/                   # توابع فرمت‌دهی فارسی و ذخیره‌سازی محلی
│   ├── App.tsx                  # کامپوننت اصلی و مدیریت وضعیت‌ها
│   ├── index.css                # توکن‌های Mica/Acrylic، تم‌های مطالعه و پنهان‌سازی اسکرول‌بار
│   └── main.tsx                 # نقطه ورود و بارگذاری فونت‌های محلی
├── tests/
│   └── utils.test.ts            # تست‌های واحد TypeScript/Node
├── playwright.config.ts         # تنظیمات اجرای تست‌های E2E
├── server.ts                    # سرور Express 5 + پراکسی RSS و استخراج متن کامل
└── vite.config.ts               # تنظیمات Vite 8 و VitePWA
```

---

## نحوه اجرا

### ۱. اجرای نسخه وب (محیط توسعه)
```bash
npm install
npm run dev
```
برنامه روی آدرس `http://localhost:3000` اجرا می‌شود. برای تنظیمات اختیاری می‌توانید از فایل `.env.example` استفاده کنید.

### ۲. ساخت فایل اجرایی ویندوز (`DidebanTech.exe`) از طریق GitHub Actions
1. پروژه را به گیت‌هاب ارسال کنید.
2. وارد تب **Actions** شوید و workflow با نام **Build Windows EXE (DidebanTech)** را اجرا یا بررسی کنید.
3. پس از پایان، فایل `DidebanTech.exe` از بخش **Artifacts** با نام `DidebanTech-Windows-EXE` قابل دانلود است (روی تگ‌های `v*` در **Releases** نیز منتشر می‌شود).

### ۳. اجرای محلی یا بیلد با پایتون روی ویندوز
```bat
cd deliverables
build_exe.bat
```
یا اجرای مستقیم پس از `npm run build`:
```bash
pip install -r deliverables/requirements.txt
python deliverables/app.py
```

---

## معماری سیستم

```text
[۱۱ فید RSS فارسی + فیدهای دلخواه HTTPS + صفحات مقاله]
               │  (ETag / If-Modified-Since + HTTPS & DNS Public-IP Validation)
               ▼
   ┌──────────────────────────────────────────┐
   │  بک‌اند API                              │
   │  • وب: Express 5 + Cheerio (server.ts)   │
   │  • دسکتاپ: Python + BS4 (app.py)         │
   │    /api/news | /api/sources              │
   │    /api/feeds/refresh | /api/article/full│
   │    /api/app/update                       │
   └────────────────────┬─────────────────────┘
                        ▼
   ┌──────────────────────────────────────────┐
   │  رابط کاربری واحد WinUI 3 / Fluent 2     │
   │  React 19 + TypeScript + Tailwind + PWA  │
   │  (Edge WebView2 یا مرورگر)               │
   └──────────────────────────────────────────┘
```

---

## بررسی کیفیت و تست‌ها

```bash
npm run lint                                         # بررسی خطاهای TypeScript
npm test                                             # تست‌های واحد Node/TypeScript
python3 -m unittest discover -s deliverables/tests -v # تست‌های واحد پایتون
npm run build                                        # بیلد نهایی تولیدی در پوشه dist/
npm run test:e2e                                     # تست‌های سرتاسری Playwright
```

---

## مدارک پروژه (پوشه `deliverables/`)
- **`Gozaresh_Dideban_Fannavari.docx`**: گزارش کامل پروژه در قالب Word.
- **`DidebanTech_Data.json` و `DidebanTech_Data.csv`**: فایل داده‌های ساخت‌یافته اپلیکیشن.
- **`app.py`، `build_exe.spec`، `build_exe.bat` و `dideban.ico`**: مجموعه کامل ساخت فایل اجرایی ویندوز (`DidebanTech.exe`).
