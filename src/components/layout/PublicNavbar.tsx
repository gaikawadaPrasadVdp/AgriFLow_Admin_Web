'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui';
import {
  Sprout,
  Menu,
  X,
  TrendingUp,
  Package,
  Compass,
  LayoutDashboard,
  LogIn,
  UserPlus,
  ArrowRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function PublicNavbar() {
  const pathname = usePathname();
  const { user } = useAuth() as { user: { name?: string; role?: string } | null };
  const isAuthenticated = !!user;
  const dashboardHref =
    user?.role === 'super_admin'
      ? '/admin/dashboard'
      : user?.role === 'manager' || user?.role === 'admin'
      ? '/manager/dashboard'
      : '/login';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { name: 'Home', href: '/' },
    { name: 'Market Rates', href: '/market-rates', icon: <TrendingUp className="w-4 h-4 text-emerald-600" /> },
    { name: 'Seed Catalog', href: '/seeds', icon: <Package className="w-4 h-4 text-harvest-600" /> },
    { name: 'Services', href: '/services' },
    { name: 'About Us', href: '/about' },
    { name: 'Contact', href: '/contact' },
    { name: 'Help & FAQ', href: '/help' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/80 transition-all shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-brand-700 via-brand-600 to-harvest-500 flex items-center justify-center text-white shadow-md shadow-brand-600/20 group-hover:scale-105 transition-transform duration-200">
              <Sprout className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-black tracking-tight text-slate-900">
                  Agri<span className="text-brand-600">Flow</span>
                </span>
                <span className="text-[10px] uppercase font-bold tracking-widest bg-brand-100 text-brand-800 px-1.5 py-0.5 rounded">
                  ERP
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium tracking-wide">
                Sri Siva Sai Seeds Network
              </p>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  className={cn(
                    'px-2.5 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap',
                    isActive
                      ? 'bg-brand-50 text-brand-700 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  )}
                >
                  {link.icon}
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Auth CTAs */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            {isAuthenticated ? (
              <Link href={dashboardHref}>
                <Button
                  variant="primary"
                  size="md"
                  leftIcon={<LayoutDashboard className="w-4 h-4" />}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Go to Portal ({user?.name?.split(' ')[0] || 'Dashboard'})
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="md" leftIcon={<LogIn className="w-4 h-4" />}>
                    Portal Sign In
                  </Button>
                </Link>
                <Link href="/contact?topic=Farmer+Registration">
                  <Button variant="primary" size="md" leftIcon={<UserPlus className="w-4 h-4" />}>
                    Enquire Now
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex lg:hidden items-center gap-2">
            {isAuthenticated && (
              <Link href={dashboardHref}>
                <Button variant="primary" size="sm">
                  Portal
                </Button>
              </Link>
            )}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 pt-3 pb-6 space-y-3 animate-fadeIn">
          <div className="space-y-1">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-brand-50 text-brand-700 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  )}
                >
                  {link.icon || <Compass className="w-4 h-4 text-slate-400" />}
                  {link.name}
                </Link>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col gap-2.5">
            {isAuthenticated ? (
              <Link href={dashboardHref} onClick={() => setMobileMenuOpen(false)}>
                <Button variant="primary" size="lg" className="w-full" leftIcon={<LayoutDashboard className="w-5 h-5" />}>
                  Go to Portal
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" size="lg" className="w-full" leftIcon={<LogIn className="w-5 h-5" />}>
                    Portal Sign In
                  </Button>
                </Link>
                <Link href="/contact?topic=Farmer+Registration" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="primary" size="lg" className="w-full" leftIcon={<UserPlus className="w-5 h-5" />}>
                    Farmer Enquiry / Registration
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
