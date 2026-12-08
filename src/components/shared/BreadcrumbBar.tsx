'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';

const SEGMENT_LABELS: Record<string, string> = {
  admin: 'Super Admin',
  manager: 'Manager Portal',
  dashboard: 'Dashboard',
  op: 'Operations',
  managers: 'Manage Admins',
  farmers: 'Farmers',
  credits: 'Credits & Ledger',
  cache: 'Cache Management',
  'bank-requests': 'Bank Requests',
  crops: 'Crops & Cycles',
  seeds: 'Seeds Inventory',
  'seed-purchases': 'Seed Purchases',
  warehouse: 'Warehouses',
  'booking-slots': 'Booking Slots',
  billing: 'Billing & Invoices',
  visits: 'Farm Visits',
  reports: 'Reports & Analytics',
  'market-rates': 'Market Rates',
  'grain-sales': 'Grain Sales',
  procurement: 'Grain Procurement',
  'event-logs': 'Event Logs',
  profile: 'Profile & Security',
  settings: 'Settings',
  notifications: 'Notifications',
  help: 'Help & Support',
};

export interface BreadcrumbBarProps {
  pathname: string;
  roleLabel: string;
  rootHref: string;
}

/**
 * Jakob's Law + Recognition breadcrumb trail inside dashboard headers.
 */
export function BreadcrumbBar({ pathname, roleLabel, rootHref }: BreadcrumbBarProps) {
  const clean = (pathname || '').split('?')[0];
  const segments = clean.split('/').filter(Boolean);

  // Skip outer `admin`/`manager` + `dashboard` boilerplate when deeper, keeping crisp crumb chain
  const trail: { href: string; label: string; current: boolean }[] = [
    { href: rootHref, label: roleLabel, current: clean === rootHref },
  ];

  const isOp = segments[0] === 'admin' && segments[1] === 'dashboard' && segments[2] === 'op';
  const startIdx = isOp ? 2 : 2; // ['admin','dashboard',...] or ['manager','dashboard',...]

  let accPath = `/${segments.slice(0, 2).join('/')}`;
  for (let i = startIdx; i < segments.length; i++) {
    const seg = segments[i];
    accPath += `/${seg}`;
    const label = SEGMENT_LABELS[seg] || seg.replace(/-/g, ' ');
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
        aria-label="Dashboard home"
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
