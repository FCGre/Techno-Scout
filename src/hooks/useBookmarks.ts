import { useCallback, useEffect, useState } from 'react';
import type { Article, ArticleBlock, SavedArticleSnapshot } from '../../shared/types.ts';
import {
  loadJsonStorage,
  loadSavedSnapshots,
  saveJsonStorage,
  saveSavedSnapshots,
} from '../utils/storage.ts';

const BOOKMARKS_KEY = 'didebantech_bookmarks_v2';

export function useBookmarks(showNotice: (text: string) => void) {
  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    loadJsonStorage<string[]>(BOOKMARKS_KEY, [])
  );
  const [savedSnapshots, setSavedSnapshots] = useState<Record<string, SavedArticleSnapshot>>(() =>
    loadSavedSnapshots()
  );

  useEffect(() => {
    saveJsonStorage(BOOKMARKS_KEY, bookmarks);
  }, [bookmarks]);

  useEffect(() => {
    saveSavedSnapshots(savedSnapshots);
  }, [savedSnapshots]);

  const toggleBookmark = useCallback(
    (id: string, article?: Article, fullBlocks?: ArticleBlock[]) => {
      setBookmarks((prev) => {
        const exists = prev.includes(id);
        const next = exists ? prev.filter((x) => x !== id) : [id, ...prev];
        if (exists) {
          setSavedSnapshots((snapPrev) => {
            if (!snapPrev[id]) return snapPrev;
            const copy = { ...snapPrev };
            delete copy[id];
            return copy;
          });
          showNotice('از نشان‌شده‌ها حذف شد.');
        } else {
          if (article) {
            setSavedSnapshots((snapPrev) => ({
              ...snapPrev,
              [id]: {
                article,
                fullBlocks: fullBlocks && fullBlocks.length > 0 ? fullBlocks : snapPrev[id]?.fullBlocks,
                savedAt: new Date().toISOString(),
              },
            }));
          }
          showNotice('برای مطالعه آفلاین ذخیره شد.');
        }
        return next;
      });
    },
    [showNotice]
  );

  const updateSavedBlocks = useCallback((id: string, article: Article, fullBlocks: ArticleBlock[]) => {
    if (!fullBlocks.length) return;
    setBookmarks((currentIds) => {
      if (!currentIds.includes(id)) return currentIds;
      setSavedSnapshots((snapPrev) => ({
        ...snapPrev,
        [id]: {
          article,
          fullBlocks,
          savedAt: new Date().toISOString(),
        },
      }));
      return currentIds;
    });
  }, []);

  return { bookmarks, savedSnapshots, toggleBookmark, updateSavedBlocks };
}
