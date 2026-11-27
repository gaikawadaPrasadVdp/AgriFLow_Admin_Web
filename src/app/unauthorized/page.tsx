'use client';

import Link from 'next/link';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function UnauthorizedPage() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-20 h-20 bg-red-100 rounded-2xl flex items-center justify-center mb-6 shadow-sm">
        <ShieldAlert size={40} className="text-red-600" />
      </div>
      <h1 className="text-3xl font-black text-slate-900 mb-2">Access Denied</h1>
      <p className="text-slate-600 text-center max-w-md mb-8">
        You do not have permission to view this section with your current account ({user?.role || 'Guest'}).
      </p>
      <div className="flex flex-col sm:flex-row gap-3">
        {user?.role === 'super_admin' ? (
          <Link href="/admin/dashboard" className="btn-primary flex items-center gap-2">
            <ArrowLeft size={16} /> Super Admin Dashboard
          </Link>
        ) : user?.role === 'manager' || user?.role === 'admin' ? (
          <Link href="/manager/dashboard" className="btn-primary flex items-center gap-2">
            <ArrowLeft size={16} /> Manager Dashboard
          </Link>
        ) : (
          <Link href="/login" className="btn-primary flex items-center gap-2">
            <ArrowLeft size={16} /> Return to Login
          </Link>
        )}
        {user && (
          <button onClick={() => logout()} className="btn-secondary">
            Sign Out
          </button>
        )}
      </div>
    </div>
  );
}
