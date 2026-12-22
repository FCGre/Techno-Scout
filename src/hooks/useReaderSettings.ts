import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_READER_SETTINGS,
  loadJsonStorage,
  saveJsonStorage,
  type ReaderSettings,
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
    return { fontScale, readingWidth };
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

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_READER_SETTINGS);
  }, []);

  return { settings, setFontScale, setReadingWidth, resetSettings };
}
