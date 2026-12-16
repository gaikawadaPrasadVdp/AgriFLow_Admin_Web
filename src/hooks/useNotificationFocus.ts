'use client';

import { useState, useEffect, useCallback } from 'react';

export function useNotificationFocus() {
  const [focusId, setFocusId] = useState<string | null>(null);
  const [focusQuery, setFocusQuery] = useState<string>('');

  const syncFromUrl = useCallback(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    setFocusId(params.get('id'));
    setFocusQuery(params.get('q') || '');
  }, []);

  useEffect(() => {
    syncFromUrl();
    const onNav = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail) {
        setFocusId(detail.id || null);
        setFocusQuery(detail.q || '');
      } else {
        syncFromUrl();
      }
    };
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('agriflow:notification-navigate', onNav);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('agriflow:notification-navigate', onNav);
    };
  }, [syncFromUrl]);

  const clearFocus = useCallback(() => {
    setFocusId(null);
    setFocusQuery('');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('id');
      url.searchParams.delete('q');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  }, []);

  return { focusId, focusQuery, clearFocus };
}
