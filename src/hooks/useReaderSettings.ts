import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_READER_SETTINGS,
  loadJsonStorage,
  saveJsonStorage,
  type LineHeightMode,
  type ReaderSettings,
  type ReaderTheme,
  type ReadingWidth,
} from '../utils/storage.ts';

const SETTINGS_KEY = 'didebantech_reader_settings_v1';

export function useReaderSettings() {
  const [settings, setSettings] = useState<ReaderSettings>(() => {
    const saved = loadJsonStorage<Partial<ReaderSettings>>(SETTINGS_KEY, {});
    const fontScale =
      typeof saved.fontScale === 'number' && saved.fontScale >= 15 && saved.fontScale <= 26
        ? saved.fontScale
        : DEFAULT_READER_SETTINGS.fontScale;
    const readingWidth: ReadingWidth =
      saved.readingWidth === 'wide' || saved.readingWidth === 'full' || saved.readingWidth === 'standard'
        ? saved.readingWidth
        : DEFAULT_READER_SETTINGS.readingWidth;
    const readerTheme: ReaderTheme =
      saved.readerTheme === 'sepia' || saved.readerTheme === 'oled' || saved.readerTheme === 'light'
        ? saved.readerTheme
        : DEFAULT_READER_SETTINGS.readerTheme;
    const lineHeight: LineHeightMode =
      saved.lineHeight === 'compact' || saved.lineHeight === 'relaxed' || saved.lineHeight === 'normal'
        ? saved.lineHeight
        : DEFAULT_READER_SETTINGS.lineHeight;
    return { fontScale, readingWidth, readerTheme, lineHeight };
  });

  useEffect(() => {
    saveJsonStorage(SETTINGS_KEY, settings);
  }, [settings]);

  const setFontScale = useCallback((updater: number | ((prev: number) => number)) => {
    setSettings((prev) => {
      const next = typeof updater === 'function' ? updater(prev.fontScale) : updater;
      return { ...prev, fontScale: Math.min(26, Math.max(15, next)) };
    });
  }, []);

  const setReadingWidth = useCallback((width: ReadingWidth) => {
    setSettings((prev) => ({ ...prev, readingWidth: width }));
  }, []);

  const setReaderTheme = useCallback((readerTheme: ReaderTheme) => {
    setSettings((prev) => ({ ...prev, readerTheme }));
  }, []);

  const setLineHeight = useCallback((lineHeight: LineHeightMode) => {
    setSettings((prev) => ({ ...prev, lineHeight }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_READER_SETTINGS);
  }, []);

  return { settings, setFontScale, setReadingWidth, setReaderTheme, setLineHeight, resetSettings };
}
