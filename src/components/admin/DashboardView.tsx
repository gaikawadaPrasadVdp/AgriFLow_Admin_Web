'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { DashboardSkeleton, ConfirmDialog, AnimatedNumber } from '@/components/ui';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import ledgerService from '@/services/ledgerService';
import { CACHE_TIMES } from '@/lib/queryConfig';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Users, Sprout, IndianRupee, Warehouse, Clock, TrendingUp, MapPin, ClipboardCheck, Calendar, ShoppingBag, ArrowRight, Landmark, BarChart2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import toast from 'react-hot-toast';
import { kgToQuintals } from '@/utils/units';

function StatCard({ icon, value, label, color, sub }: { icon: React.ReactNode; value: string | number; label: string; color: string; sub?: string }) {
  return (
    <div className="stat-card hover-lift">
      <div className={`stat-icon ${color}`}>{icon}</div>
      <div>
        <p className="stat-value">
          {typeof value === 'number' ? <AnimatedNumber value={value} /> : value}
        </p>
        <p className="stat-label">{label}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export default function DashboardView() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';
  const [confirmTx, setConfirmTx] = useState<any>(null);
  const [payingTx, setPayingTx] = useState(false);

  const { data, isLoading: loading, isError, refetch } = useQuery<any>({
    queryKey: ['admin-dashboard'],
    queryFn: () => adminService.getDashboard(),
    refetchOnMount: 'always',
    ...CACHE_TIMES.SHORT
  });

  const handlePayFarmer = async () => {
    if (!confirmTx) return;
    setPayingTx(true);
    try {
      await ledgerService.processPayment(confirmTx.id, user?.id);
      toast.success(t('payment_processed_successfully'));
      setConfirmTx(null);
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-billing-tx'] });
    } catch {
      toast.error(t('payment_failed'));
    } finally {
      setPayingTx(false);
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600 space-y-3">
        <p className="font-semibold">Failed to load dashboard overview. Please try again.</p>
        <button onClick={() => refetch()} className="btn-primary text-sm">Retry</button>
      </div>
    );
  }

  const monthlyData = (data?.monthlySales || []).map((m: any) => ({
    month: m.month?.slice(0, 7) || '', revenue: m.total || 0
  }));

  const totalWh = data?.warehouses?.reduce((s: number, w: any) => s + (parseFloat(w.total_capacity_kg) || 0), 0) || 1;
  const usedWh = data?.warehouses?.reduce((s: number, w: any) => s + (parseFloat(w.current_load_kg) || 0), 0) || 0;
  const whPctRaw = (usedWh / totalWh) * 100;
  const whPct = Math.min(100, whPctRaw).toFixed(1);

  return (
    <div className="animate-fade-in">
      <div className="mb-8">
        <h1 className="page-title">{t('dashboard')}</h1>
        <p className="page-subtitle">{t("system_overview_desc")}</p>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 mb-8">
        <StatCard icon={<Users size={22} />} value={data?.total_farmers ?? data?.totalFarmers ?? 0} label={t("total_farmers")} color="bg-blue-500" sub={`${data?.active_farmers ?? data?.activeFarmers ?? 0} ${t("active_farmers")}`} />
        <StatCard icon={<Sprout size={22} />} value={data?.active_crops ?? data?.activeCrops ?? 0} label={t("active_crop_cycles")} color="bg-agro-primary" />
        <StatCard icon={<TrendingUp size={22} />} value={`${kgToQuintals(data?.procurement_mtd_kg ?? data?.procurementMTD ?? 0, 1)} Qtl`} label={t("procurement_mtd")} color="bg-agro-brown" />
        <StatCard icon={<Warehouse size={22} />} value={`${kgToQuintals(data?.warehouse_inventory_kg ?? data?.warehouseInv ?? 0, 1)} Qtl`} label={t("warehouse_inv")} color="bg-gray-600" />
        {isSuperAdmin && (
          <>
            <StatCard icon={<IndianRupee size={22} />} value={`₹${(((data?.revenue_mtd ?? data?.revenueMTD ?? 0) as number)/1000).toFixed(0)}K`} label={t("total_revenue_mtd")} color="bg-agro-gold" />
            <StatCard icon={<IndianRupee size={22} />} value={`₹${(((data?.profit_mtd ?? data?.profitMTD ?? 0) as number)/1000).toFixed(0)}K`} label={t("net_profit_mtd")} color="bg-agro-success" />
            <StatCard icon={<Clock size={22} />} value={data?.pending_payments ?? data?.pendingPayments ?? 0} label={t("pending_payments")} color="bg-agro-warning" />
          </>
        )}
        <StatCard icon={<Users size={22} />} value={data?.visits_today ?? data?.visitorToday ?? 0} label={t("farm_visits_today")} color="bg-purple-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Revenue Chart - Only for Super Admin */}
        {isSuperAdmin && (
          <div className="section-card lg:col-span-2">
            <h3 className="section-title"><TrendingUp size={18} className="text-primary-600" />{t("monthly_revenue")}</h3>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={monthlyData}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v / 1000).toFixed(0)}K`} />
                <Tooltip formatter={(v: any) => [`₹${Number(v).toLocaleString('en-IN')}`, 'Revenue']} />
                <Area type="monotone" dataKey="revenue" stroke="#16a34a" strokeWidth={2} fill="url(#revGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Warehouse Status */}
        <div className={`section-card ${isSuperAdmin ? '' : 'lg:col-span-3'}`}>
          <h3 className="section-title"><Warehouse size={18} className="text-blue-500" />{t("warehouse_capacity")}</h3>
          <div className="flex flex-col items-center py-4">
            <div className="relative w-28 h-28">
              <svg viewBox="0 0 36 36" className="w-28 h-28 -rotate-90">
                <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="#e5e7eb" strokeWidth="3" />
                <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none"
                  stroke={parseFloat(whPct) > 80 ? '#ef4444' : parseFloat(whPct) > 60 ? '#f59e0b' : '#22c55e'} strokeWidth="3"
                  strokeDasharray={`${whPct}, 100`} strokeLinecap="round" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <p className="text-2xl font-bold text-gray-800">{whPct}%</p>
                <p className="text-xs text-gray-400">{t("used")}</p>
              </div>
            </div>
            <p className="text-sm text-gray-500 mt-3">{(usedWh / 100).toFixed(0)} Qtl / {(totalWh / 100).toFixed(0)} Qtl</p>
          </div>
          <div className="space-y-2 mt-2">
            {data?.warehouses?.map((w: any) => {
              const rawPct = (w.current_load_kg / (w.total_capacity_kg || 1) * 100);
              const pct = Math.min(100, Math.max(0, rawPct));
              return (
                <div key={w.id}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-600">{w.name}</span>
                    <span className="font-medium" title={`Used: ${(w.current_load_kg/100).toFixed(1)} Qtl / Total: ${(w.total_capacity_kg/100).toFixed(1)} Qtl`}>{rawPct.toFixed(0)}% used</span>
                  </div>
                  <div className="warehouse-bar">
                    <div className={pct > 80 ? 'warehouse-fill-red' : pct > 60 ? 'warehouse-fill-yellow' : 'warehouse-fill-green'} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Transactions & Role-Aware Quick Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="section-card lg:col-span-2 mb-0">
          <h3 className="section-title"><TrendingUp size={18} className="text-primary-600" />{t("recent_transactions")}</h3>
          {(data?.recentTx || []).length === 0 ? (
            <div className="py-8 text-center text-gray-400 text-sm bg-gray-50/70 rounded-xl border border-dashed border-gray-200">
              No recent transactions recorded yet.
            </div>
          ) : (
            <div className="space-y-3">
              {(data?.recentTx || []).slice(0, 5).map((tx: any) => (
                <div key={tx.id} className="flex items-center gap-3 py-1">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0 ${tx.direction === 'credit' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-500'}`}>
                    {tx.direction === 'credit' ? '↑' : '↓'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-700 truncate">{tx.farmer_name}</p>
                    <p className="text-xs text-gray-400 truncate">{tx.description}</p>
                  </div>
                  <div className="flex flex-col items-end shrink-0 tabular-nums">
                    <p className={`text-sm font-bold ${tx.direction === 'credit' ? 'text-green-600' : 'text-red-500'}`}>
                      ₹{tx.amount?.toLocaleString('en-IN')}
                    </p>
                    {tx.status === 'pending' && tx.direction === 'credit' && (
                      <button
                        type="button"
                        onClick={() => setConfirmTx(tx)}
                        className="mt-1 text-[11px] font-semibold bg-green-600 hover:bg-green-700 text-white px-2.5 py-1 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500"
                      >
                        {t('pay_farmer')}
                      </button>
                    )}
                    {tx.status === 'completed' && <span className="text-[10px] text-gray-500 mt-1">{t("paid")}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="section-card mb-0">
          <h3 className="section-title">
            {isSuperAdmin ? 'Operational Controls' : 'Field & Hub Priority Queue'}
          </h3>
          <p className="text-xs text-gray-500 -mt-2 mb-4">
            {isSuperAdmin
              ? 'Fast access to financial settlements and bank approvals'
              : (user as any)?.assigned_region
              ? `Active region scope: ${(user as any).assigned_region}`
              : 'Jump directly to daily field & procurement operations'}
          </p>
          <div className="space-y-2.5">
            {(isSuperAdmin
              ? [
                  { href: '/admin/dashboard/op/bank-requests', label: 'Review Bank Requests', icon: <Landmark size={15} className="text-amber-600" /> },
                  { href: '/admin/dashboard/op/grain-sales', label: 'Grain Sale Settlements', icon: <IndianRupee size={15} className="text-green-600" /> },
                  { href: '/admin/dashboard/op/seed-purchases', label: 'Approve Seed Orders', icon: <ShoppingBag size={15} className="text-primary-600" /> },
                  { href: '/admin/dashboard/op/reports', label: 'Reports & Export Center', icon: <BarChart2 size={15} className="text-blue-600" /> },
                ]
              : [
                  { href: '/manager/dashboard/visits', label: 'Log & Complete Farm Visits', icon: <MapPin size={15} className="text-purple-600" /> },
                  { href: '/manager/dashboard/procurement', label: 'Grain Intake Procurement', icon: <ClipboardCheck size={15} className="text-amber-600" /> },
                  { href: '/manager/dashboard/booking-slots', label: 'Warehouse Booking Slots', icon: <Calendar size={15} className="text-blue-600" /> },
                  { href: '/manager/dashboard/seed-purchases', label: 'Seed Dispatch Orders', icon: <ShoppingBag size={15} className="text-green-600" /> },
                ]
            ).map((q) => (
              <Link
                key={q.href}
                href={q.href}
                className="flex items-center justify-between p-3 rounded-xl border border-gray-200/80 bg-white hover:border-primary-300 hover:bg-primary-50/40 transition-all text-sm font-medium text-gray-700 hover:text-primary-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                <span className="flex items-center gap-2.5">
                  {q.icon}
                  <span>{q.label}</span>
                </span>
                <ArrowRight size={14} className="text-gray-400" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={!!confirmTx}
        title="Confirm Farmer Payout"
        description="Mark this pending credit payout as completed? Ensure funds have been disbursed before confirming."
        confirmLabel={`Confirm Payout (₹${Number(confirmTx?.amount || 0).toLocaleString('en-IN')})`}
        variant="primary"
        isLoading={payingTx}
        previewItems={
          confirmTx
            ? [
                { label: 'Farmer', value: confirmTx.farmer_name || 'Farmer' },
                { label: 'Description', value: confirmTx.description || '-' },
                { label: 'Amount', value: `₹${Number(confirmTx.amount || 0).toLocaleString('en-IN')}` },
              ]
            : undefined
        }
        onConfirm={handlePayFarmer}
        onCancel={() => setConfirmTx(null)}
      />
    </div>
  );
}
