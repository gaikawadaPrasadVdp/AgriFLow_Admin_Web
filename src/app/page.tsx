'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import LoadingSpinner from '@/components/shared/LoadingSpinner';

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    if (!user) {
      router.replace('/login');
    } else if (user.role === 'super_admin') {
      router.replace('/admin/dashboard');
    } else if (user.role === 'manager' || user.role === 'admin') {
      router.replace('/manager/dashboard');
    } else {
      router.replace('/unauthorized');
    }
  }, [user, loading, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <LoadingSpinner />
    </div>
  );
}
