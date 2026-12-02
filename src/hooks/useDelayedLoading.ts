'use client';

import { useEffect, useState } from 'react';

/**
 * Spinner Delay principle (~300ms):
 * Avoids jarring flash of loading spinners for fast (< 300ms) responses.
 */
export function useDelayedLoading(isLoading: boolean, delayMs: number = 300): boolean {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      setVisible(false);
      return;
    }
    const timer = setTimeout(() => setVisible(true), delayMs);
    return () => clearTimeout(timer);
  }, [isLoading, delayMs]);

  return visible;
}

export default useDelayedLoading;
