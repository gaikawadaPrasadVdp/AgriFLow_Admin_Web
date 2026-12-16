import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCircle, Info, AlertTriangle, XCircle, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import notificationService from '../../services/notificationService';
import adminService from '../../services/adminService';
import managerService from '../../services/managerService';
import { useAuth } from '../../context/AuthContext';
import { CACHE_TIMES } from '../../lib/queryConfig';
import { apiClient } from '../../lib/api/client';
import { API_BASE_URL } from '../../lib/api/config';
import AndroidNotificationBanner from './AndroidNotificationBanner';

export default function NotificationCenter() {
  const { t } = useTranslation();
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState(null);
  const [activeBannerNotif, setActiveBannerNotif] = useState(null);
  const [sseConnected, setSseConnected] = useState(false);
  const dropdownRef = useRef(null);
  const seenNotifIdsRef = useRef(null);

  const notifKey = ['notifications', user?.id];
  const unreadKey = ['notifications-unread-count', user?.id];
  const { data: notifications = [] } = useQuery({
    queryKey: notifKey,
    queryFn: () => notificationService.getNotifications(user.id),
    enabled: !authLoading && !!user?.id,
    refetchInterval: sseConnected ? false : 30_000,
    ...CACHE_TIMES.REALTIME
  });

  const { data: serverUnreadCount } = useQuery({
    queryKey: unreadKey,
    queryFn: () => notificationService.getUnreadCount(),
    enabled: !authLoading && !!user?.id,
    refetchInterval: sseConnected ? false : 30_000,
    ...CACHE_TIMES.REALTIME
  });

  useEffect(() => {
    if (!Array.isArray(notifications) || notifications.length === 0) return;
    if (seenNotifIdsRef.current === null) {
      seenNotifIdsRef.current = new Set(notifications.map((n) => n.id));
      return;
    }
    const newestUnread = notifications.find(
      (n) => !n.is_read && !seenNotifIdsRef.current.has(n.id)
    );
    notifications.forEach((n) => seenNotifIdsRef.current.add(n.id));
    if (newestUnread) {
      setActiveBannerNotif(newestUnread);
    }
  }, [notifications]);

  useEffect(() => {
    if (authLoading || !user?.id) return;
    let es = null;
    let cancelled = false;

    async function connectSSE() {
      try {
        const res = await apiClient.post('/events/ticket');
        const ticket = res?.ticket || res?.data?.ticket;
        if (!ticket || cancelled) return;
        const baseUrl = API_BASE_URL.replace(/\/+$/, '');
        es = new EventSource(`${baseUrl}/events/stream?ticket=${encodeURIComponent(ticket)}`);
        es.onopen = () => {
          if (!cancelled) setSseConnected(true);
        };
        es.addEventListener('notification.created', () => {
          queryClient.invalidateQueries({ queryKey: ['notifications'] });
          queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
          window.dispatchEvent(new CustomEvent('notifications:updated'));
        });
        const handleDashboardChanged = () => {
          queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
          queryClient.invalidateQueries({ queryKey: ['notifications'] });
          queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
          window.dispatchEvent(new CustomEvent('notifications:updated'));
        };
        es.addEventListener('dashboard.changed', handleDashboardChanged);
        es.addEventListener('data.changed', handleDashboardChanged);
        es.onerror = () => {
          if (!cancelled) setSseConnected(false);
          es?.close();
        };
      } catch {
        if (!cancelled) setSseConnected(false);
      }
    }

    connectSSE();
    return () => {
      cancelled = true;
      es?.close();
    };
  }, [user?.id, queryClient]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setSelectedNotif(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const markOneRead = async (notifId) => {
    try {
      await notificationService.markSingleRead(user.id, notifId);
      queryClient.setQueryData(notifKey, (prev = []) => prev.map(n => n.id === notifId ? { ...n, is_read: true } : n));
      queryClient.invalidateQueries({ queryKey: unreadKey });
      window.dispatchEvent(new CustomEvent('notifications:updated'));
    } catch (err) {
      console.error('Failed to mark notification read', err);
    }
  };

  const markAllRead = async () => {
    try {
      await notificationService.markAllRead(user.id);
      queryClient.setQueryData(notifKey, (prev = []) => prev.map(n => ({ ...n, is_read: true })));
      queryClient.setQueryData(unreadKey, 0);
      window.dispatchEvent(new CustomEvent('notifications:updated'));
    } catch (err) {
      console.error('Failed to mark read', err);
    }
  };

  const unreadCount = typeof serverUnreadCount === 'number'
    ? serverUnreadCount
    : notifications.filter(n => !n.is_read).length;

  const resolveNotificationRoute = (notif) => {
    const isSuperAdmin = user?.role === 'super_admin' || user?.role === 'admin';
    const basePath = isSuperAdmin ? '/admin/dashboard/op' : '/manager/dashboard';
    let route = null;
    switch (notif?.reference_type) {
      case 'seed_purchase':
        route = `${basePath}/seed-purchases`;
        break;
      case 'booking_slot':
        route = `${basePath}/booking-slots`;
        break;
      case 'farm_visit':
        route = `${basePath}/visits`;
        break;
      case 'crop':
        route = /registered/i.test(notif?.message || '')
          ? (isSuperAdmin ? '/admin/dashboard/farmers' : '/manager/dashboard/farmers')
          : `${basePath}/visits`;
        break;
      case 'grain_sale':
        route = `${basePath}/grain-sales`;
        break;
      case 'warehouse':
        route = `${basePath}/warehouse`;
        break;
      case 'transaction':
        route = isSuperAdmin ? '/admin/dashboard/credits' : null;
        break;
      case 'farmer':
      case 'user':
        route = isSuperAdmin ? '/admin/dashboard/farmers' : '/manager/dashboard/farmers';
        break;
      case 'bank_request':
      case 'bank_change_request':
        route = isSuperAdmin ? '/admin/dashboard/op/bank-requests' : null;
        break;
      default:
        return null;
    }
    if (!route) return null;
    const params = new URLSearchParams();
    if (notif?.reference_id && notif?.reference_type !== 'crop') {
      params.set('id', notif.reference_id);
    }
    const actorMatch = String(notif?.message || '').match(/^([A-Za-z][A-Za-z0-9\s]{0,30}?)\s+(?:registered|submitted|uploaded|booked|completed|requested|paid)\b/i);
    if (actorMatch?.[1] && actorMatch[1].toLowerCase() !== 'a farmer') {
      params.set('q', actorMatch[1].trim());
    }
    const qs = params.toString();
    return qs ? `${route}?${qs}` : route;
  };

  const getIcon = (type) => {
    switch (type) {
      case 'success': return <CheckCircle className="text-agro-success" size={18} />;
      case 'warning': return <AlertTriangle className="text-agro-warning" size={18} />;
      case 'error': return <XCircle className="text-agro-error" size={18} />;
      default: return <Info className="text-blue-500" size={18} />;
    }
  };

  const handleAction = async (notif, approve) => {
    setSelectedNotif(null);
    try {
      const adminId = user.id;
      if (notif.reference_type === 'farmer' || notif.reference_type === 'user') {
        await managerService.approveFarmer(notif.reference_id, approve ? 'active' : 'rejected', null, adminId);
      } else if (notif.reference_type === 'bank_request' || notif.reference_type === 'bank_change_request') {
        await managerService.reviewBankRequest(notif.reference_id, approve ? 'approved' : 'rejected', null, adminId);
      } else if (notif.reference_type === 'booking_slot') {
        await managerService.updateBookingStatus(notif.reference_id, approve ? 'confirmed' : 'cancelled', null, user.name, adminId);
      } else if (notif.reference_type === 'seed_purchase') {
        await adminService.updateSeedPurchaseStatus(notif.reference_id, approve ? 'paid' : 'failed', adminId);
      } else if (notif.reference_type === 'grain_sale') {
        await markOneRead(notif.id);
        const basePath = user?.role === 'super_admin' ? '/admin/dashboard/op' : '/manager/dashboard';
        router.push(`${basePath}/grain-sales`);
        return;
      } else {
        await markOneRead(notif.id);
        return;
      }

      await markOneRead(notif.id);
      toast.success('Action completed');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      const targetRoute = resolveNotificationRoute(notif);
      if (targetRoute) {
        router.push(targetRoute);
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to process action');
    }
  };

  const handleNotifClick = async (notif) => {
    setIsOpen(false);
    if (!notif.is_read) {
      markOneRead(notif.id);
    }
    const targetRoute = resolveNotificationRoute(notif);
    if (targetRoute) {
      setSelectedNotif(null);
      const qIdx = targetRoute.indexOf('?');
      const params = qIdx >= 0 ? new URLSearchParams(targetRoute.slice(qIdx + 1)) : new URLSearchParams();
      window.dispatchEvent(new CustomEvent('agriflow:notification-navigate', {
        detail: { id: params.get('id'), q: params.get('q') || '' },
      }));
      router.push(targetRoute);
      return;
    }
    setSelectedNotif(notif);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`${t('notifications')}${unreadCount > 0 ? ` (${unreadCount} ${t('unread')})` : ''}`}
        aria-expanded={isOpen}
        className="relative p-2 text-gray-600 hover:bg-gray-100 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span
            aria-live="polite"
            className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-agro-error text-[10px] font-bold text-white tabular-nums"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-2xl border border-gray-100 z-50 overflow-hidden transform origin-top-right transition-all">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
            <h3 className="font-semibold text-gray-800">{t('notifications')}</h3>
            {unreadCount > 0 && (
              <button 
                onClick={markAllRead}
                className="text-xs font-medium text-agro-primary hover:text-primary-700 flex items-center gap-1"
              >
                <Check size={14} /> {t('mark_all_read')}
              </button>
            )}
          </div>
          
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-gray-500 text-sm flex flex-col items-center">
                <Bell size={32} className="text-gray-300 mb-2" />
                <p>No notifications yet</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {notifications.map((notif) => (
                  <div key={notif.id} className={`p-4 hover:bg-gray-50 transition-colors cursor-pointer ${!notif.is_read ? 'bg-blue-50/30' : ''}`} onClick={() => handleNotifClick(notif)}>
                    <div className="flex gap-3">
                      <div className="mt-0.5 shrink-0">
                        {getIcon(notif.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium ${!notif.is_read ? 'text-gray-900' : 'text-gray-700'}`}>
                          {notif.title}
                        </p>
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                          {notif.message}
                        </p>
                        <p className="text-[10px] text-gray-400 mt-2">
                          {notif.created_at
                            ? new Date(notif.created_at).toLocaleString('en-IN', {
                                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                              })
                            : ''}
                        </p>
                      </div>
                      {!notif.is_read && (
                        <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="p-2 text-center border-t border-gray-100 bg-gray-50">
            <p className="text-[10px] text-gray-400">{t('updates_every_30s', 'Updates every 30 seconds')}</p>
          </div>
        </div>
      )}

      {selectedNotif && (
        <div className="fixed inset-0 bg-black/40 z-[100] flex items-center justify-center p-4 animate-fade-in" onClick={() => setSelectedNotif(null)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="p-5 border-b border-gray-100 flex items-start justify-between">
              <div className="flex gap-3">
                <div className="mt-1">{getIcon(selectedNotif.type)}</div>
                <div>
                  <h3 className="font-bold text-gray-900">{selectedNotif.title}</h3>
                   <p className="text-xs text-gray-500 mt-1">
                    {selectedNotif.created_at
                      ? new Date(selectedNotif.created_at).toLocaleString('en-IN', {
                          month: 'long', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
                        })
                      : ''}
                  </p>
                </div>
              </div>
              <button onClick={() => setSelectedNotif(null)} className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                <XCircle size={20} />
              </button>
            </div>
            <div className="p-6">
              <p className="text-gray-700 whitespace-pre-wrap text-sm leading-relaxed">{selectedNotif.message}</p>
            </div>
            
            {(user?.role === 'super_admin' || user?.role === 'admin' || (user?.role === 'manager' && selectedNotif.reference_type !== 'bank_request' && selectedNotif.reference_type !== 'bank_change_request')) &&
             ['farmer', 'user', 'bank_request', 'bank_change_request', 'booking_slot', 'seed_purchase', 'grain_sale'].includes(selectedNotif.reference_type) &&
             selectedNotif.reference_id && !selectedNotif.is_read && (
              selectedNotif.reference_type === 'grain_sale' ? (
                <div className="p-5 border-t border-gray-100 bg-gray-50 flex gap-3">
                  <button
                    onClick={() => handleAction(selectedNotif, true)}
                    className="btn-primary flex-1"
                  >
                    Review in Grain Sales
                  </button>
                </div>
              ) : (
                <div className="p-5 border-t border-gray-100 bg-gray-50 flex gap-3">
                  <button
                    onClick={() => handleAction(selectedNotif, true)}
                    className="btn-primary flex-1"
                  >
                    Approve / Confirm
                  </button>
                  <button
                    onClick={() => handleAction(selectedNotif, false)}
                    className="btn-danger flex-1"
                  >
                    Reject / Cancel
                  </button>
                </div>
              )
            )}
          </div>
        </div>
      )}

      <AndroidNotificationBanner
        notification={activeBannerNotif}
        onDismiss={() => setActiveBannerNotif(null)}
        onOpen={(notif) => {
          setActiveBannerNotif(null);
          if (!notif.is_read) markOneRead(notif.id);
          const targetRoute = getNotificationRoute(notif);
          if (targetRoute) {
            router.push(targetRoute);
          } else {
            setSelectedNotif(notif);
          }
        }}
      />
    </div>
  );
}
