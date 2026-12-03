'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import LoadingSpinner from '@/components/shared/LoadingSpinner';

/**
 * Role-aware /dashboard entrypoint redirecting to the appropriate portal dashboard.
 */
export default function DashboardRedirectPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (user.role === 'super_admin') {
      router.replace('/admin/dashboard');
      return;
    }
    if (user.role === 'manager' || user.role === 'admin') {
      router.replace('/manager/dashboard');
      return;
    }
    router.replace('/unauthorized');
  }, [user, loading, router]);

  return <LoadingSpinner fullHeight />;
}
