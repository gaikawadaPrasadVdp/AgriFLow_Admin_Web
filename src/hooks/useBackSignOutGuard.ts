'use client';

import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QueryClientContext } from '@tanstack/react-query';

interface UseBackSignOutGuardOptions {
  enabled: boolean;
  onLogout: () => Promise<void>;
}

/**
 * Intercepts browser Back navigation for authenticated dashboard portals and
 * provides a shared Sign Out confirmation state + complete session cleanup.
 */
export function useBackSignOutGuard({ enabled, onLogout }: UseBackSignOutGuardOptions) {
  const router = useRouter();
  const queryClient = useContext(QueryClientContext);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const signingOutRef = useRef(false);
  const guardPushedRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !enabled) {
      guardPushedRef.current = false;
      return;
    }

    if (!guardPushedRef.current && !window.history.state?.agriflowBackGuard) {
      window.history.pushState({ agriflowBackGuard: true }, '', window.location.href);
      guardPushedRef.current = true;
    }

    const handlePopState = () => {
      if (signingOutRef.current) return;
      // Keep user on the current authenticated page while asking for confirmation
      window.history.pushState({ agriflowBackGuard: true }, '', window.location.href);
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
      setShowSignOutModal(false);
    }
  }, []);

  const confirmSignOut = useCallback(async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setSigningOut(true);
    try {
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
