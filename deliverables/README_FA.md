# راهنمای نسخه دسکتاپ پایتون (DidebanTech EXE)

فایل `app.py` یک اپلیکیشن کامل دسکتاپ مبتنی بر **Python + Edge WebView2 (`pywebview`)** است که دقیقاً همان رابط کاربری **WinUI 3 / Fluent 2** پیش‌نمایش وب را با بک‌اند محلی پایتون (بدون نیاز به Node.js روی سیستم کاربر) اجرا می‌کند.

## ساخت فایل `DidebanTech.exe`

### روش اول (توصیه‌شده): بیلد خودکار با GitHub Actions
فایل `.github/workflows/build-exe.yml` به‌صورت خودکار در ویندوز:
1. فرانت‌اند WinUI 3 را با `npm run build` کامپایل می‌کند.
2. رابط کاربری ساخته‌شده، داده‌های فارسی و آیکون `dideban.ico` را همراه با `app.py` توسط `PyInstaller` بسته‌بندی می‌کند.
3. فایل مستقل `DidebanTech.exe` را در بخش **Artifacts** آپلود می‌کند.

### روش دوم: بیلد محلی روی ویندوز
در پوشه `deliverables` فایل `build_exe.bat` را اجرا کنید:
```bat
build_exe.bat
```
خروجی نهایی در مسیر `deliverables\dist\DidebanTech.exe` تولید می‌شود.

## پیش‌نیاز اجرا روی ویندوز
- ویندوز ۱۱ (دارای WebView2 به صورت پیش‌فرض) یا ویندوز ۱۰ دارای **Microsoft Edge WebView2 Runtime**.
- در صورت نبود WebView2، برنامه به‌صورت خودکار سرور محلی پایتون را در مرورگر پیش‌فرض کاربر باز می‌کند.
