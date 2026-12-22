@echo off
chcp 65001 > nul
echo [1/4] Building WinUI 3 frontend...
pushd ..
call npm install --no-audit --no-fund
call npm run lint
call npm test
call npm run build
popd

echo [2/4] Syncing compiled frontend and Persian dataset...
if exist dist_web rmdir /s /q dist_web
xcopy /e /i /y ..\dist dist_web > nul
copy /y ..\data\news_data.json news_data.json > nul
copy /y ..\shared\sources.json sources.json > nul

echo [3/4] Installing Python dependencies...
pip install --upgrade pip
pip install -r requirements.txt
python -m unittest discover -s tests -v

echo [4/4] Building DidebanTech.exe with PyInstaller...
pyinstaller --clean --noconfirm build_exe.spec

echo Done! Output: deliverables\dist\DidebanTech.exe
pause
