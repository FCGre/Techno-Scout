import { useCallback, useEffect, useState } from 'react';
import { loadJsonStorage, saveJsonStorage } from '../utils/storage.ts';

const BOOKMARKS_KEY = 'didebantech_bookmarks_v2';

export function useBookmarks(showNotice: (text: string) => void) {
  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    loadJsonStorage<string[]>(BOOKMARKS_KEY, [])
  );

  useEffect(() => {
    saveJsonStorage(BOOKMARKS_KEY, bookmarks);
  }, [bookmarks]);

  const toggleBookmark = useCallback(
    (id: string) => {
      setBookmarks((prev) => {
        const exists = prev.includes(id);
        const next = exists ? prev.filter((x) => x !== id) : [id, ...prev];
        showNotice(exists ? 'از نشان‌شده‌ها حذف شد.' : 'در نشان‌شده‌ها ذخیره شد.');
        return next;
      });
    },
    [showNotice]
  );

  return { bookmarks, toggleBookmark };
}
