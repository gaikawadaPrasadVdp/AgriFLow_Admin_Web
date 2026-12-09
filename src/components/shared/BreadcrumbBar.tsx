'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const SEGMENT_MAP: Record<string, { key: string; fallback: string }> = {
  admin: { key: 'breadcrumb_super_admin', fallback: 'Super Admin' },
  manager: { key: 'breadcrumb_manager_portal', fallback: 'Manager Portal' },
  dashboard: { key: 'dashboard', fallback: 'Dashboard' },
  op: { key: 'breadcrumb_operations', fallback: 'Operations' },
  managers: { key: 'breadcrumb_manage_admins', fallback: 'Manage Admins' },
  farmers: { key: 'farmers', fallback: 'Farmers' },
  credits: { key: 'credits', fallback: 'Credits & Ledger' },
  cache: { key: 'cache_management', fallback: 'Cache Management' },
  'bank-requests': { key: 'bank_requests', fallback: 'Bank Requests' },
  crops: { key: 'crops_cycles', fallback: 'Crops & Cycles' },
  seeds: { key: 'seeds_inventory', fallback: 'Seeds Inventory' },
  'seed-purchases': { key: 'seed_purchases', fallback: 'Seed Purchases' },
  warehouse: { key: 'warehouse', fallback: 'Warehouses' },
  'booking-slots': { key: 'booking_slot', fallback: 'Booking Slots' },
  billing: { key: 'billing_invoices', fallback: 'Billing & Invoices' },
  visits: { key: 'farm_visits', fallback: 'Farm Visits' },
  reports: { key: 'reports', fallback: 'Reports & Analytics' },
  'market-rates': { key: 'market_rates', fallback: 'Market Rates' },
  'grain-sales': { key: 'grain_sales', fallback: 'Grain Sales' },
  procurement: { key: 'grain_procurement', fallback: 'Grain Procurement' },
  'event-logs': { key: 'event_logs', fallback: 'Event Logs' },
  profile: { key: 'breadcrumb_profile', fallback: 'Profile & Security' },
  settings: { key: 'settings', fallback: 'Settings' },
  notifications: { key: 'notifications', fallback: 'Notifications' },
  help: { key: 'breadcrumb_help', fallback: 'Help & Support' },
};

export interface BreadcrumbBarProps {
  pathname: string;
  roleLabel: string;
  rootHref: string;
}

export function BreadcrumbBar({ pathname, roleLabel, rootHref }: BreadcrumbBarProps) {
  const { t } = useTranslation();
  const clean = (pathname || '').split('?')[0];
  const segments = clean.split('/').filter(Boolean);

  const trail: { href: string; label: string; current: boolean }[] = [
    { href: rootHref, label: roleLabel, current: clean === rootHref },
  ];

  const isOp = segments[0] === 'admin' && segments[1] === 'dashboard' && segments[2] === 'op';
  const startIdx = isOp ? 2 : 2;

  let accPath = `/${segments.slice(0, 2).join('/')}`;
  for (let i = startIdx; i < segments.length; i++) {
    const seg = segments[i];
    accPath += `/${seg}`;
    const entry = SEGMENT_MAP[seg];
    const label = entry ? t(entry.key, entry.fallback) : seg.replace(/-/g, ' ');
    trail.push({
      href: accPath,
      label,
      current: i === segments.length - 1,
    });
  }

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0 overflow-hidden">
      <Link
        href={rootHref}
        className="text-gray-400 hover:text-primary-700 transition-colors p-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 shrink-0"
        aria-label={t('dashboard')}
      >
        <Home size={14} />
      </Link>
      {trail.map((item, idx) => (
        <React.Fragment key={item.href}>
          {idx > 0 && <ChevronRight size={13} className="text-gray-300 shrink-0" />}
          {item.current ? (
            <span className="font-semibold text-gray-800 truncate" aria-current="page">
              {item.label}
            </span>
          ) : (
            <Link
              href={item.href}
              className="text-gray-500 hover:text-primary-700 font-medium truncate transition-colors rounded px-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              {item.label}
            </Link>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

export default BreadcrumbBar;
