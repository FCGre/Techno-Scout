# راهنمای نسخه دسکتاپ پایتون (DidebanTech EXE)

فایل `app.py` یک اپلیکیشن کامل دسکتاپ مبتنی بر **Python + Edge WebView2 (`pywebview`)** است که دقیقاً همان رابط کاربری **WinUI 3 / Fluent 2** پیش‌نمایش وب را با بک‌اند محلی پایتون (بدون نیاز به Node.js روی سیستم کاربر) اجرا می‌کند.

## قابلیت‌های کلیدی نسخه پایتون
- دریافت موازی فیدهای RSS/Atom با پشتیبانی از `ETag` / `If-Modified-Since` و پایش سلامت منابع.
- مدیریت منابع دلخواه `HTTPS` با بررسی دامنه عمومی و ذخیره در `~/.didebantech/custom_sources.json`.
- استخراج ساختاریافته متن کامل مقالات با `BeautifulSoup` (در صورت نصب بودن) و پشتیبان Regex داخلی.
- ذخیره و بازیابی خودکار اندازه و موقعیت پنجره در `~/.didebantech/window_state.json`.
- مسیر `GET /api/app/update` برای بررسی نسخه جدید از گیت‌هاب با متغیر محیطی اختیاری `DIDEBAN_GITHUB_REPO`.

## ساخت فایل `DidebanTech.exe`

### روش اول (توصیه‌شده): بیلد خودکار با GitHub Actions
فایل `.github/workflows/build-exe.yml` به‌صورت خودکار تست‌ها را اجرا کرده، فرانت‌اند را با `npm run build` کامپایل می‌کند و همراه با `app.py`، منابع و آیکون `dideban.ico` توسط `PyInstaller` بسته‌بندی و در بخش **Artifacts** آپلود می‌کند.

### روش دوم: بیلد محلی روی ویندوز
در پوشه `deliverables` فایل `build_exe.bat` را اجرا کنید:
```bat
build_exe.bat
```
خروجی نهایی در مسیر `deliverables\dist\DidebanTech.exe` تولید می‌شود.

## اجرای تست‌های واحد پایتون
```bash
python3 -m unittest discover -s deliverables/tests -v
```

## پیش‌نیاز اجرا روی ویندوز
- ویندوز ۱۱ (دارای WebView2 به‌صورت پیش‌فرض) یا ویندوز ۱۰ دارای **Microsoft Edge WebView2 Runtime**.
- در صورت نبود WebView2، برنامه به‌صورت خودکار سرور محلی پایتون را در مرورگر پیش‌فرض کاربر باز می‌کند.
