'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, CalendarCheck, Clock3, IndianRupee, Package, Sprout, TrendingUp, Warehouse, Wheat } from 'lucide-react';
import { DashboardSkeleton, AnimatedNumber } from '@/components/ui';
import adminService from '@/services/adminService';
import marketService from '@/services/marketService';
import { CACHE_TIMES } from '@/lib/queryConfig';
import { useAuth } from '@/context/AuthContext';
import { kgToQuintals } from '@/utils/units';

type MetricCardProps = { href: string; icon: React.ReactNode; label: string; value: number; unit?: string; hint: string; tone: string };

function MetricCard({ href, icon, label, value, unit, hint, tone }: MetricCardProps) {
  return <Link href={href} className="group block rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
    <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums"><AnimatedNumber value={value} />{unit && <span className="ml-1 text-sm text-slate-500">{unit}</span>}</p></div><span className={`rounded-xl p-2.5 ${tone}`}>{icon}</span></div>
    <p className="mt-3 flex items-center gap-1 text-xs font-medium text-primary-700">{hint} <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" /></p>
  </Link>;
}

function formatActivity(action?: string) {
  return (action || 'System activity').replace(/[._]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function DashboardView() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';
  const basePath = isSuperAdmin ? '/admin/dashboard/op' : '/manager/dashboard';
  const dashboardQuery = useQuery<any>({ queryKey: ['admin-dashboard'], queryFn: () => adminService.getDashboard(), refetchOnMount: 'always', refetchInterval: 30_000, ...CACHE_TIMES.SHORT });
  const ratesQuery = useQuery<any[]>({ queryKey: ['dashboard-market-rates'], queryFn: () => marketService.getRates(), refetchInterval: 30_000, ...CACHE_TIMES.REALTIME });
  const activityQuery = useQuery<any[]>({ queryKey: ['dashboard-recent-activity'], queryFn: () => adminService.getAuditLogs({ page_size: 5 }), enabled: isSuperAdmin, refetchInterval: 30_000, ...CACHE_TIMES.SHORT });

  if (dashboardQuery.isLoading) return <DashboardSkeleton />;
  if (dashboardQuery.isError) return <div className="glass-card p-8 text-center text-red-600"><p className="font-semibold">Failed to load the live dashboard.</p><button onClick={() => dashboardQuery.refetch()} className="btn-primary mt-3 text-sm">Retry</button></div>;

  const data = dashboardQuery.data || {};
  const monthlyData = (data.monthlySales || []).map((month: any) => ({ month: month.month?.slice(5, 7) || '', revenue: Number(month.total || 0) }));
  const rates = (ratesQuery.data || []).slice(0, 5);
  const activities = activityQuery.data || [];
  const warehouseStock = Number(data.warehouse_inventory_kg ?? data.warehouseInv ?? 0);
  const metrics: MetricCardProps[] = [
    { href: `${basePath}/seeds`, icon: <Package size={20} className="text-emerald-700" />, label: 'Total Seed Stock', value: Number(data.total_seed_stock_kg ?? 0), unit: 'kg', hint: 'Open seed inventory', tone: 'bg-emerald-100' },
    { href: `${basePath}/booking-slots`, icon: <CalendarCheck size={20} className="text-blue-700" />, label: 'Active Bookings', value: Number(data.active_bookings ?? 0), hint: 'View booking slots', tone: 'bg-blue-100' },
    { href: `${basePath}/warehouse`, icon: <Warehouse size={20} className="text-violet-700" />, label: 'Warehouse Stock', value: Number(kgToQuintals(warehouseStock, 1)), unit: 'Qtl', hint: 'Open warehouse stock', tone: 'bg-violet-100' },
    { href: `${basePath}/grain-sales`, icon: <Wheat size={20} className="text-amber-700" />, label: 'Pending Sales', value: Number(data.pending_grain_sales ?? 0), hint: 'Review grain sales', tone: 'bg-amber-100' },
  ];
  const quickActions = [
    { href: `${basePath}/seed-purchases`, label: 'Seed purchase orders', icon: <Package size={16} /> },
    { href: `${basePath}/booking-slots`, label: 'Manage bookings', icon: <CalendarCheck size={16} /> },
    { href: `${basePath}/grain-sales`, label: 'Review grain sales', icon: <Wheat size={16} /> },
    { href: `${basePath}/market-rates`, label: 'Update mandi rates', icon: <TrendingUp size={16} /> },
  ];

  return <div className="animate-fade-in space-y-6">
    <div><h1 className="page-title">Dashboard</h1><p className="page-subtitle">System overview with live operational data.</p></div>
    <section aria-label="Live system overview"><div className="mb-3 flex items-center justify-between"><h2 className="text-base font-bold text-slate-800">System Overview</h2><span className="text-xs text-emerald-700">Live updates enabled</span></div><div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map((metric) => <MetricCard key={metric.label} {...metric} />)}</div></section>
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <section className="section-card xl:col-span-2"><div className="mb-4 flex items-center justify-between"><h2 className="section-title"><TrendingUp size={18} className="text-primary-600" />Monthly Revenue Trend</h2><span className="text-xs text-slate-400">Seed + grain sales</span></div>{monthlyData.length ? <ResponsiveContainer width="100%" height={245}><AreaChart data={monthlyData}><defs><linearGradient id="dashboardRevenue" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#16a34a" stopOpacity={0.3} /><stop offset="95%" stopColor="#16a34a" stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="month" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} tickFormatter={(value) => `₹${Math.round(value / 1000)}K`} /><Tooltip formatter={(value: number) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Revenue']} /><Area type="monotone" dataKey="revenue" stroke="#16a34a" strokeWidth={2} fill="url(#dashboardRevenue)" /></AreaChart></ResponsiveContainer> : <p className="py-20 text-center text-sm text-slate-400">No revenue data available yet.</p>}</section>
      <section className="section-card"><h2 className="section-title"><Sprout size={18} className="text-primary-600" />Quick Actions</h2><div className="mt-4 space-y-2">{quickActions.map((action) => <Link key={action.href} href={action.href} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm font-medium text-slate-700 transition-colors hover:border-primary-300 hover:bg-primary-50"><span className="flex items-center gap-2 text-primary-700">{action.icon}{action.label}</span><ArrowRight size={15} className="text-slate-400" /></Link>)}</div></section>
    </div>
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <section className="section-card"><div className="mb-4 flex items-center justify-between"><h2 className="section-title"><IndianRupee size={18} className="text-emerald-600" />Live Mandi Rates</h2><Link href={`${basePath}/market-rates`} className="text-xs font-semibold text-primary-700 hover:underline">Manage rates</Link></div>{ratesQuery.isLoading ? <p className="py-8 text-center text-sm text-slate-400">Loading rates…</p> : rates.length ? <div className="divide-y divide-slate-100">{rates.map((rate: any) => <div key={rate.id || `${rate.crop_type}-${rate.grade}`} className="flex items-center justify-between py-3"><div><p className="text-sm font-semibold text-slate-700">{rate.crop_type}</p><p className="text-xs text-slate-400">Grade {rate.grade || '—'}</p></div><p className="font-bold text-emerald-700">₹{Number(rate.price_per_kg || 0).toLocaleString('en-IN')}<span className="ml-1 text-xs font-normal text-slate-400">/ kg</span></p></div>)}</div> : <p className="py-8 text-center text-sm text-slate-400">No live mandi rates available.</p>}</section>
      <section className="section-card"><div className="mb-4 flex items-center justify-between"><h2 className="section-title"><Clock3 size={18} className="text-blue-600" />Recent Activity</h2>{isSuperAdmin && <Link href={`${basePath}/event-logs`} className="text-xs font-semibold text-primary-700 hover:underline">View all</Link>}</div>{activities.length ? <div className="space-y-3">{activities.slice(0, 5).map((activity: any) => <div key={activity.id} className="flex gap-3"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary-500" /><div className="min-w-0"><p className="truncate text-sm font-medium text-slate-700">{formatActivity(activity.action)}</p><p className="text-xs text-slate-400">{activity.name || activity.actor_name || activity.actor_role || 'System'} · {activity.created_at ? new Date(activity.created_at).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Just now'}</p></div></div>)}</div> : <p className="py-8 text-center text-sm text-slate-400">No recent activity recorded.</p>}</section>
    </div>
  </div>;
}
