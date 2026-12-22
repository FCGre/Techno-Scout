# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_all, collect_data_files

block_cipher = None

webview_datas, webview_binaries, webview_hiddenimports = collect_all('webview')
certifi_datas = collect_data_files('certifi')

datas = [
    ('news_data.json', '.'),
    ('sources.json', '.'),
    ('dist_web', 'dist_web'),
] + webview_datas + certifi_datas

hiddenimports = [
    'feedparser',
    'requests',
    'certifi',
    'bs4',
    'soupsieve',
    'lxml',
    'lxml.etree',
    'webview',
    'webview.platforms.edgechromium',
    'webview.platforms.winforms',
    'clr',
    'pythonnet',
] + webview_hiddenimports

a = Analysis(
    ['app.py'],
    pathex=[],
    binaries=webview_binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=['PyQt6', 'PyQt5', 'tkinter', 'matplotlib', 'numpy', 'pandas'],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    [],
    name='DidebanTech',
    icon='dideban.ico',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    target_arch=None,
)
