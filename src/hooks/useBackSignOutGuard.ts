'use client';

import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { QueryClientContext } from '@tanstack/react-query';

interface UseBackSignOutGuardOptions {
  enabled: boolean;
  userId?: string | null;
  onLogout: () => Promise<void>;
}

// Shared consecutive Back click counter across Admin, Manager, and Unauthorized views
let sharedBackClickCount = 0;
let lastSessionUserId: string | null = null;
let lastPopTimestamp = 0;

export function resetSharedBackClickCount() {
  sharedBackClickCount = 0;
}

/**
 * Tracks consecutive browser Back clicks across authenticated portals using a single
 * shared counter:
 * - 1st Back click -> normal back navigation
 * - 2nd Back click -> normal back navigation
 * - 3rd Back click -> stays on current screen and opens Sign Out confirmation modal
 */
export function useBackSignOutGuard({ enabled, userId, onLogout }: UseBackSignOutGuardOptions) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useContext(QueryClientContext);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const signingOutRef = useRef(false);
  const lastAuthUrlRef = useRef<string>('');

  // Track latest authenticated URL so 3rd Back click never drops to /login before confirmation
  useEffect(() => {
    if (typeof window !== 'undefined' && enabled) {
      lastAuthUrlRef.current = window.location.href;
    }
  }, [enabled, pathname]);

  // Reset shared counter when a fresh login session starts
  useEffect(() => {
    const normalizedId = userId ? String(userId) : null;
    if (normalizedId && normalizedId !== lastSessionUserId) {
      sharedBackClickCount = 0;
      lastSessionUserId = normalizedId;
    } else if (!normalizedId) {
      sharedBackClickCount = 0;
      lastSessionUserId = null;
    }
  }, [userId]);

  useEffect(() => {
    if (typeof window === 'undefined' || !enabled) return;

    const handlePopState = () => {
      if (signingOutRef.current) return;

      // Guard against duplicate popstate firing in the same tick
      const now = Date.now();
      if (now - lastPopTimestamp < 80) return;
      lastPopTimestamp = now;

      sharedBackClickCount += 1;

      if (sharedBackClickCount < 3) {
        // 1st and 2nd Back clicks: allow normal back navigation
        return;
      }

      // 3rd Back click: keep user on current authenticated screen & show Sign Out modal
      const stayUrl = lastAuthUrlRef.current || window.location.href;
      window.history.pushState({ agriflowBackGuard: true }, '', stayUrl);
      setShowSignOutModal(true);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [enabled]);

  const openSignOutModal = useCallback(() => {
    setShowSignOutModal(true);
  }, []);

  const cancelSignOut = useCallback(() => {
    if (!signingOutRef.current) {
      sharedBackClickCount = 0;
      setShowSignOutModal(false);
    }
  }, []);

  const confirmSignOut = useCallback(async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setSigningOut(true);
    try {
      sharedBackClickCount = 0;
      lastSessionUserId = null;
      await onLogout();
      queryClient?.clear();
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.clear();
        } catch {
          // Ignore storage access restrictions
        }
        window.history.replaceState(null, '', '/login');
      }
      setShowSignOutModal(false);
      router.replace('/login');
    } finally {
      signingOutRef.current = false;
      setSigningOut(false);
    }
  }, [onLogout, queryClient, router]);

  return {
    showSignOutModal,
    signingOut,
    openSignOutModal,
    cancelSignOut,
    confirmSignOut,
  };
}
