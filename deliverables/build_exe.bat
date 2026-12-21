@echo off
chcp 65001 > nul
echo ===================================================
echo   DidebanTech - Windows EXE Automated Build Script
echo ===================================================
echo.

if not exist .venv (
    echo [1/4] Creating Python virtual environment...
    python -m venv .venv
)

call .venv\Scripts\activate.bat

echo [2/4] Installing required packages...
python -m pip install --upgrade pip
pip install -r requirements.txt

echo [3/4] Compiling standalone DidebanTech.exe with PyInstaller...
pyinstaller --clean --noconfirm build_exe.spec

echo [4/4] Done! Executable location:
echo   dist\DidebanTech.exe
echo.
pause
