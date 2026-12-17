'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutDashboard, Users, Package, Warehouse,
  Calendar, MapPin, TrendingUp, Wheat, LogOut, Menu, X,
  Globe, User, ShoppingBag, Bell, Settings, HelpCircle
} from 'lucide-react';
import NotificationCenter from '@/components/shared/NotificationCenter';
import LiveMarketRatesWidget from '@/components/shared/LiveMarketRatesWidget';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import BreadcrumbBar from '@/components/shared/BreadcrumbBar';
import SignOutConfirmModal from '@/components/shared/SignOutConfirmModal';
import { useBackSignOutGuard } from '@/hooks/useBackSignOutGuard';
import { Tooltip } from '@/components/ui/Tooltip';
import { BRAND_NAME } from '@/utils/brandLogo';
import notificationService from '@/services/notificationService';

const MANAGER_RESTRICTED_PREFIXES = [
  '/manager/dashboard/billing',
  '/manager/dashboard/reports',
  '/manager/dashboard/event-logs',
  '/manager/dashboard/credits',
  '/manager/dashboard/cache',
  '/manager/dashboard/bank-requests',
];

const LANGUAGES = [
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'te', label: 'తెలుగు', flag: '🇮🇳' },
  { code: 'hi', label: 'हिन्दी', flag: '🇮🇳' },
];

export default function ManagerDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) return false;
    if (typeof window !== 'undefined') {
      return localStorage.getItem('admin_sidebar') !== 'false';
    }
    return true;
  });
  const [showLang, setShowLang] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const touchStartX = React.useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowLang(false);
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
          setSidebarOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isRestrictedForManager =
    user?.role === 'manager' &&
    MANAGER_RESTRICTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.replace('/login');
      } else if (!['manager', 'admin', 'super_admin'].includes(user.role)) {
        router.replace('/unauthorized');
      } else if (isRestrictedForManager) {
        router.replace('/unauthorized');
      }
    }
  }, [user, loading, router, isRestrictedForManager]);

  useEffect(() => {
    if (!user?.id) {
      setUnreadCount(0);
      return;
    }
    let cancelled = false;
    const fetchUnread = async () => {
      try {
        const count = await notificationService.getUnreadCount();
        if (!cancelled) setUnreadCount(Number.isFinite(count) ? count : 0);
      } catch {
        // Ignore transient errors or unmounted test mocks
      }
    };
    fetchUnread();
    window.addEventListener('notifications:updated', fetchUnread);
    return () => {
      cancelled = true;
      window.removeEventListener('notifications:updated', fetchUnread);
    };
  }, [user?.id, pathname]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      localStorage.setItem('admin_sidebar', String(sidebarOpen));
    }
  }, [sidebarOpen]);

  // Auto-close sidebar on mobile when navigating, and sync open state across viewport resize
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  }, [pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let wasMobile = window.innerWidth < 768;
    const onResize = () => {
      const isMobile = window.innerWidth < 768;
      if (wasMobile && !isMobile) {
        setSidebarOpen(localStorage.getItem('admin_sidebar') !== 'false');
      } else if (!wasMobile && isMobile) {
        setSidebarOpen(false);
      }
      wasMobile = isMobile;
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const basePath = '/manager/dashboard';

  const navItems: Array<{
    type?: 'header';
    to?: string;
    icon?: React.ReactNode;
    label: string;
    end?: boolean;
    badge?: number;
  }> = [
    // Overview
    { type: 'header', label: t('overview', 'Overview') },
    { to: `${basePath}`, icon: <LayoutDashboard size={18} />, label: t('dashboard', 'Dashboard'), end: true },

    // Operations
    { type: 'header', label: t('operations', 'Operations') },
    { to: `${basePath}/seed-purchases`, icon: <ShoppingBag size={18} />, label: t('seed_purchase', 'Seed Purchase') },
    { to: `${basePath}/seeds`, icon: <Package size={18} />, label: t('seeds_inventory', 'Seeds Inventory') },
    { to: `${basePath}/warehouse`, icon: <Warehouse size={18} />, label: t('warehouse', 'Warehouse') },
    { to: `${basePath}/booking-slots`, icon: <Calendar size={18} />, label: t('booking_slot', 'Booking Slot') },
    { to: `${basePath}/visits`, icon: <MapPin size={18} />, label: t('farm_visits', 'Farm Visits') },
    { to: `${basePath}/grain-sales`, icon: <Wheat size={18} />, label: t('grain_sales', 'Grain Sales') },
    { to: `${basePath}/market-rates`, icon: <TrendingUp size={18} />, label: t('market_rates', 'Market Rates') },
    { to: `${basePath}/farmers`, icon: <Users size={18} />, label: t('farmers', 'Farmers') },

    // Account
    { type: 'header', label: t('account', 'Account') },
    {
      to: `${basePath}/notifications`,
      icon: <Bell size={18} />,
      label: t('notifications', 'Notifications'),
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { to: `${basePath}/profile`, icon: <User size={18} />, label: t('my_account', 'My Account') },
    { to: `${basePath}/settings`, icon: <Settings size={18} />, label: t('settings', 'Settings') },
    { to: `${basePath}/help`, icon: <HelpCircle size={18} />, label: t('help_support', 'Help & Support') },
  ];

  const visibleNavItems = navItems;

  const changeLang = (code: string) => {
    i18n.changeLanguage(code);
    if (typeof window !== 'undefined') localStorage.setItem('agriflow_lang', code);
    setShowLang(false);
  };

  const {
    showSignOutModal,
    signingOut,
    openSignOutModal,
    cancelSignOut,
    confirmSignOut,
  } = useBackSignOutGuard({
    enabled: !loading && !!user && ['manager', 'admin', 'super_admin'].includes(user.role) && !isRestrictedForManager,
    userId: user?.id,
    onLogout: logout,
  });

  const handleLogout = () => {
    openSignOutModal();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingSpinner />
      </div>
    );
  }

  if (!user || !['manager', 'admin', 'super_admin'].includes(user.role) || isRestrictedForManager) {
    return null;
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #f0fdf4 100%)' }}>
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Manager sidebar navigation"
        onTouchStart={(e) => { touchStartX.current = e.touches[0]?.clientX ?? null; }}
        onTouchEnd={(e) => {
          if (touchStartX.current !== null && e.changedTouches[0]) {
            const dx = e.changedTouches[0].clientX - touchStartX.current;
            if (dx < -60 && typeof window !== 'undefined' && window.innerWidth < 768) {
              setSidebarOpen(false);
            }
          }
          touchStartX.current = null;
        }}
        className={`
        flex flex-col fixed md:relative z-50 md:z-auto h-full flex-shrink-0 overflow-hidden transition-all duration-300
        ${sidebarOpen ? 'w-64 translate-x-0' : 'w-0 -translate-x-full md:translate-x-0'}
      `}>
        <div className="w-64 h-full bg-gradient-to-b from-primary-800 to-primary-950 flex flex-col shadow-xl">
          <div className="p-5 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden shadow-sm">
                <img src="/logo-icon.jpeg" alt={BRAND_NAME} className="w-full h-full object-cover object-center scale-[1.05]" />
              </div>
              <div>
                <h1 className="text-white font-bold text-lg leading-none">{t('app_name', BRAND_NAME)}</h1>
                <p className="text-white/50 text-xs mt-0.5">Manager Portal</p>
              </div>
            </div>
          </div>
          <div className="px-4 py-3 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-primary-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                {user?.name?.[0]?.toUpperCase()}
              </div>
              <div className="overflow-hidden">
                <p className="text-white text-sm font-semibold truncate">{user?.name}</p>
                <span className="badge-green text-[10px]">Manager</span>
              </div>
            </div>
          </div>
          <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
            {visibleNavItems.map((item, idx) => {
              if (item.type === 'header') {
                return (
                  <div key={idx} className="pt-4 pb-1.5 px-3 first:pt-1">
                    <p className="text-[10px] uppercase tracking-wider text-white/65 font-bold">{item.label}</p>
                  </div>
                );
              }
              const isActive = item.end ? pathname === item.to : pathname === item.to || (item.to && pathname.startsWith(`${item.to}/`));
              return (
                <Link
                  key={item.to || idx}
                  href={item.to || '#'}
                  className={`sidebar-link ${isActive ? 'active' : ''}`}
                >
                  {item.icon}
                  <span className="flex-1">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="ml-auto px-2 py-0.5 text-[11px] font-bold rounded-full bg-red-500 text-white">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
          <div className="p-3 border-t border-white/10 shrink-0">
            <button
              onClick={handleLogout}
              className="sidebar-link w-full text-red-300 hover:text-red-200 hover:bg-red-500/20"
            >
              <LogOut size={18} />
              <span>{t('logout', 'Log out')}</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden min-w-0 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        <header className="bg-white border-b border-gray-200 px-4 sm:px-6 py-3 flex items-center gap-3 shadow-sm z-30 flex-shrink-0">
          <Tooltip content={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'} position="bottom">
            <button
              type="button"
              onClick={() => setSidebarOpen(v => !v)}
              aria-label={sidebarOpen ? 'Collapse sidebar navigation' : 'Expand sidebar navigation'}
              aria-expanded={sidebarOpen}
              className="btn-icon flex-shrink-0 flex"
            >
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </Tooltip>
          
          {/* Mobile Logo */}
          <div className="md:hidden flex items-center gap-2 flex-1 min-w-0">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden border border-gray-200">
              <img src="/logo-icon.jpeg" alt={BRAND_NAME} className="w-full h-full object-cover object-center scale-[1.05]" />
            </div>
            <h2 className="text-gray-900 font-bold text-base truncate">{BRAND_NAME}</h2>
          </div>

          <div className="flex-1 min-w-0 hidden sm:flex items-center gap-2.5">
            <BreadcrumbBar pathname={pathname} roleLabel={t('role_manager')} rootHref="/manager/dashboard" />
            {(user as any)?.assigned_region && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                Region: {(user as any).assigned_region}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 ml-auto flex-shrink-0">
            <div className="relative">
              <Tooltip content={t('switch_language')} position="bottom">
                <button
                  type="button"
                  onClick={() => setShowLang(v => !v)}
                  aria-label={t('switch_language')}
                  aria-expanded={showLang}
                  className="btn-icon flex items-center gap-1"
                >
                  <Globe size={18} />
                </button>
              </Tooltip>
              {showLang && (
                <div className="absolute right-0 top-10 bg-white rounded-xl shadow-lg border border-gray-100 py-2 w-40 z-50">
                  {LANGUAGES.map(l => (
                    <button
                      key={l.code}
                      onClick={() => changeLang(l.code)}
                      className={`w-full px-4 py-2 text-sm text-left hover:bg-primary-50 flex items-center gap-2 ${i18n.language === l.code ? 'text-primary-700 font-semibold' : 'text-gray-700'}`}
                    >
                      <span>{l.flag}</span>
                      <span>{l.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <NotificationCenter />
            <div className="pl-2 border-l border-gray-200 ml-1 hidden sm:block">
              <p className="text-sm font-semibold text-gray-800 truncate max-w-[120px]">{user?.name}</p>
              <p className="text-xs text-gray-400 capitalize">{user?.role}</p>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-3 sm:p-6 pb-24 relative">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex items-stretch z-40 min-h-16 shadow-[0_-4px_10px_-2px_rgba(0,0,0,0.05)] pb-[env(safe-area-inset-bottom)]">
        {visibleNavItems
          .filter(item => item.type !== 'header' && item.to && ['/visits', '/grain-sales', '/booking-slots', '/seed-purchases', '/seeds'].some(p => item.to!.endsWith(p)))
          .map(item => {
            const isActive = pathname === item.to || (item.to ? pathname.startsWith(`${item.to}/`) : false);
            return (
              <Link
                key={item.to}
                href={item.to!}
                className={`flex-1 min-w-0 flex flex-col items-center justify-center h-full gap-1 transition-all ${isActive ? 'text-primary-600' : 'text-gray-400 hover:text-gray-600'}`}
              >
                <div className={`relative flex items-center justify-center w-10 h-8 rounded-full transition-all ${isActive ? 'bg-primary-100/50 scale-110' : ''}`}>
                  {isActive ? React.cloneElement(item.icon as React.ReactElement, { size: 20, className: 'text-primary-600 font-bold drop-shadow-sm' }) : React.cloneElement(item.icon as React.ReactElement, { size: 18 })}
                </div>
                <span className={`text-[9px] leading-tight truncate w-full text-center px-1 font-medium ${isActive ? 'font-bold text-primary-700' : ''}`}>{item.label}</span>
              </Link>
            );
          })}
      </nav>

      <LiveMarketRatesWidget />
      <SignOutConfirmModal
        isOpen={showSignOutModal}
        loading={signingOut}
        onCancel={cancelSignOut}
        onConfirm={confirmSignOut}
      />
    </div>
  );
}
