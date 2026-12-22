import { useCallback, useEffect, useState } from 'react';
import { loadJsonStorage, saveJsonStorage } from '../utils/storage.ts';

const READ_HISTORY_KEY = 'didebantech_read_history_v1';
const MAX_READ_ITEMS = 400;

export function useReadHistory() {
  const [readIds, setReadIds] = useState<string[]>(() =>
    loadJsonStorage<string[]>(READ_HISTORY_KEY, [])
  );

  useEffect(() => {
    saveJsonStorage(READ_HISTORY_KEY, readIds);
  }, [readIds]);

  const markRead = useCallback((id: string) => {
    setReadIds((prev) => {
      if (prev.includes(id)) return prev;
      return [id, ...prev].slice(0, MAX_READ_ITEMS);
    });
  }, []);

  const clearReadHistory = useCallback(() => {
    setReadIds([]);
  }, []);

  return { readIds, markRead, clearReadHistory };
}
