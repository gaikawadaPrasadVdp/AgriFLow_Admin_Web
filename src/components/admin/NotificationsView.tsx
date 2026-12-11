'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, CheckCircle, AlertTriangle, Info, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import notificationService from '@/services/notificationService';
import { useAuth } from '@/context/AuthContext';
import { CACHE_TIMES } from '@/lib/queryConfig';
import LoadingSpinner from '@/components/shared/LoadingSpinner';

type NotificationItem = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  reference_type?: string;
  reference_id?: string;
};

function getNotificationIcon(type?: string) {
  switch (type) {
    case 'success':
      return <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />;
    case 'warning':
      return <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />;
    case 'error':
      return <XCircle className="w-5 h-5 text-red-500 shrink-0" />;
    default:
      return <Info className="w-5 h-5 text-primary-600 shrink-0" />;
  }
}

function resolveNotificationRoute(notif: NotificationItem, role?: string): string | null {
  const isSuperAdmin = role === 'super_admin' || role === 'admin';
  const base = isSuperAdmin ? '/admin/dashboard/op' : '/manager/dashboard';
  let route: string | null = null;
  switch (notif.reference_type) {
    case 'farmer':
    case 'user':
      route = isSuperAdmin ? '/admin/dashboard/farmers' : '/manager/dashboard/farmers';
      break;
    case 'bank_request':
    case 'bank_change_request':
      route = isSuperAdmin ? '/admin/dashboard/op/bank-requests' : null;
      break;
    case 'booking_slot':
      route = `${base}/booking-slots`;
      break;
    case 'seed_purchase':
      route = `${base}/seed-purchases`;
      break;
    case 'grain_sale':
      route = `${base}/grain-sales`;
      break;
    case 'farm_visit':
      route = `${base}/visits`;
      break;
    case 'crop':
      route = /registered/i.test(notif.message || '')
        ? (isSuperAdmin ? '/admin/dashboard/farmers' : '/manager/dashboard/farmers')
        : `${base}/visits`;
      break;
    case 'warehouse':
      route = `${base}/warehouse`;
      break;
    case 'transaction':
      route = isSuperAdmin ? '/admin/dashboard/credits' : null;
      break;
    default:
      return null;
  }
  if (!route) return null;
  const params = new URLSearchParams();
  if (notif.reference_id && notif.reference_type !== 'crop') {
    params.set('id', notif.reference_id);
  }
  const actorMatch = String(notif.message || '').match(/^([A-Za-z][A-Za-z0-9\s]{0,30}?)\s+(?:registered|submitted|uploaded|booked|completed|requested|paid)\b/i);
  if (actorMatch?.[1] && actorMatch[1].toLowerCase() !== 'a farmer') {
    params.set('q', actorMatch[1].trim());
  }
  const qs = params.toString();
  return qs ? `${route}?${qs}` : route;
}

export default function NotificationsView() {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const notifKey = ['notifications', user?.id];
  const unreadKey = ['notifications-unread-count', user?.id];

  const { data: notifications = [], isLoading } = useQuery<NotificationItem[]>({
    queryKey: notifKey,
    queryFn: () => notificationService.getNotifications(),
    enabled: !!user?.id,
    ...CACHE_TIMES.REALTIME,
  });

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const visibleNotifications =
    filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications;

  const notifyBadgeSync = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('notifications:updated'));
    }
  };

  const handleMarkRead = async (notif: NotificationItem) => {
    if (!notif.is_read) {
      try {
        await notificationService.markSingleRead(user?.id, notif.id);
        queryClient.setQueryData<NotificationItem[]>(notifKey, (prev = []) =>
          prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
        );
        queryClient.invalidateQueries({ queryKey: unreadKey });
        notifyBadgeSync();
      } catch {
        toast.error('Failed to mark notification as read');
      }
    }
    const targetRoute = resolveNotificationRoute(notif, user?.role);
    if (targetRoute) {
      router.push(targetRoute);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      queryClient.setQueryData<NotificationItem[]>(notifKey, (prev = []) =>
        prev.map((n) => ({ ...n, is_read: true }))
      );
      queryClient.setQueryData(unreadKey, 0);
      notifyBadgeSync();
      toast.success('All notifications marked as read');
    } catch {
      toast.error('Failed to mark all notifications as read');
    }
  };

  if (isLoading) {
    return (
      <div className="py-16 flex justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="animate-fade-in max-w-3xl mx-auto space-y-6">
      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Bell className="w-6 h-6 text-primary-700" />
            Notifications
          </h1>
          <p className="page-subtitle">
            {unreadCount > 0
              ? `You have ${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
              : 'You are all caught up'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-white border border-gray-200 p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filter === 'all'
                  ? 'bg-primary-700 text-white'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filter === 'unread'
                  ? 'bg-primary-700 text-white'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="btn-secondary inline-flex items-center gap-1.5 text-xs py-2 px-3"
            >
              <Check className="w-3.5 h-3.5" />
              Mark all read
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-100 overflow-hidden">
        {visibleNotifications.length === 0 ? (
          <div className="py-14 px-6 text-center text-gray-500">
            <Bell className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="font-semibold text-gray-700">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            </p>
            <p className="text-sm text-gray-400 mt-1">
              Operational updates and alerts will appear here.
            </p>
          </div>
        ) : (
          visibleNotifications.map((notif) => (
            <button
              key={notif.id}
              type="button"
              onClick={() => handleMarkRead(notif)}
              className={`w-full text-left p-4 sm:p-5 flex items-start gap-3.5 transition-colors hover:bg-gray-50 ${
                !notif.is_read ? 'bg-primary-50/40' : ''
              }`}
            >
              <div className="mt-0.5">{getNotificationIcon(notif.type)}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className={`text-sm ${!notif.is_read ? 'font-bold text-gray-900' : 'font-semibold text-gray-800'}`}>
                    {notif.title || 'Notification'}
                  </p>
                  {!notif.is_read && (
                    <span className="w-2 h-2 rounded-full bg-primary-600 shrink-0" aria-label="Unread" />
                  )}
                </div>
                {notif.message && (
                  <p className="text-sm text-gray-600 mt-1 leading-relaxed">{notif.message}</p>
                )}
                {notif.created_at && (
                  <p className="text-xs text-gray-400 mt-1.5">
                    {new Date(notif.created_at).toLocaleString()}
                  </p>
                )}
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
