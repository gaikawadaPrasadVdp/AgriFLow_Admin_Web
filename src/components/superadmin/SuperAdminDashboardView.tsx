'use client';

import { DashboardSkeleton, AnimatedNumber } from '@/components/ui';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import { CACHE_TIMES } from '@/lib/queryConfig';
import { Users, Shield, Activity, Map, Landmark, FileText, Database, ArrowRight } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

function StatCard({ icon, value, label, color }: { icon: React.ReactNode; value: number; label: string; color: string }) {
  return (
    <div className="glass-card p-5 transition-shadow hover:shadow-md">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${color}`}>{icon}</div>
      <p className="text-2xl font-bold text-gray-800 tabular-nums"><AnimatedNumber value={Number(value) || 0} /></p>
      <p className="text-sm text-gray-500">{label}</p>
    </div>
  );
}

export default function SuperAdminDashboardView() {
  const { t } = useTranslation();

  const { data, isLoading: loading, isError } = useQuery<any>({
    queryKey: ['admin-dashboard'],
    queryFn: () => adminService.getDashboard(),
    refetchOnMount: 'always',
    ...CACHE_TIMES.SHORT
  });

  const { data: managersData } = useQuery<any>({
    queryKey: ['managers-list'],
    queryFn: () => adminService.getManagers(),
    refetchOnMount: 'always',
    ...CACHE_TIMES.MEDIUM
  });
  const managers = Array.isArray(managersData) ? managersData : (managersData?.managers || []);

  if (loading) return <DashboardSkeleton />;
  if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600">
        <p className="font-semibold">Failed to load dashboard overview. Please refresh and try again.</p>
      </div>
    );
  }

  const activityData = (data?.activity_7d || []).map((d: any) => ({
    day: d.label || d.date,
    logins: Number(d.logins ?? 0),
    registrations: Number(d.registrations ?? 0),
  }));

  return (
    <div className="animate-fade-in pb-8">
      <div className="flex justify-between items-end mb-8">
        <div><h1 className="text-3xl font-bold text-gray-900">{t("system_overview")}</h1><p className="text-gray-500 mt-1">{t("platform_stats_desc")}</p></div>
        <div className="bg-white px-4 py-2 rounded-xl border border-gray-200 shadow-sm"><p className="text-xs text-gray-500">{t("system_status")}</p><p className="text-sm font-bold text-green-500 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" /> All Systems Operational</p></div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-5 mb-8">
        <StatCard icon={<Users size={24} className="text-blue-400" />} value={data?.total_farmers ?? data?.totalFarmers ?? data?.farmers ?? 0} label={t("total_farmers")} color="bg-blue-500/20" />
        <StatCard icon={<Shield size={24} className="text-gold-400" />} value={managers?.length ?? data?.total_managers ?? data?.managers ?? 0} label={t("system_managers")} color="bg-gold-500/20" />
        <StatCard icon={<Activity size={24} className="text-green-400" />} value={data?.visits_today ?? data?.visitorToday ?? data?.totalVisits ?? 0} label={t("farm_visits_recorded")} color="bg-green-500/20" />
        <StatCard icon={<Map size={24} className="text-purple-400" />} value={Array.isArray(data?.warehouses) ? data.warehouses.length : (data?.warehouses || 0)} label={t("active_warehouses")} color="bg-purple-500/20" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-card p-6 lg:col-span-2">
          <h3 className="text-gray-800 font-bold mb-6 flex items-center gap-2"><Activity size={18} className="text-gold-500" />{t("weekly_activity")}</h3>
          {activityData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={activityData}>
                <defs>
                  <linearGradient id="colorLogins" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#eab308" stopOpacity={0.3}/><stop offset="95%" stopColor="#eab308" stopOpacity={0}/></linearGradient>
                  <linearGradient id="colorRegs" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/><stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="day" stroke="#94a3b8" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis stroke="#94a3b8" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', color: '#1f2937' }} />
                <Area type="monotone" dataKey="logins" stroke="#eab308" fillOpacity={1} fill="url(#colorLogins)" name={t("daily_logins")} />
                <Area type="monotone" dataKey="registrations" stroke="#3b82f6" fillOpacity={1} fill="url(#colorRegs)" name={t("new_farmers")} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex flex-col items-center justify-center h-[250px] text-gray-400 bg-gray-50/50 rounded-xl border border-dashed border-gray-200">
              <Activity size={28} className="mb-2 text-gray-300" />
              <p className="text-sm font-medium text-gray-600">No platform activity recorded in the last 7 days.</p>
            </div>
          )}
        </div>

        <div className="glass-card p-6">
          <h3 className="text-gray-800 font-bold mb-6 flex items-center gap-2"><Shield size={18} className="text-blue-500" />{t("system_managers")}</h3>
          <div className="space-y-4">
            {managers && managers.length > 0 ? (
              managers.slice(0, 5).map((mgr: any) => (
                <div key={mgr.id} className="flex items-center gap-3 py-2 border-b border-gray-100 last:border-0">
                  <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-bold text-sm">
                    {mgr.name ? mgr.name.charAt(0).toUpperCase() : 'M'}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">{mgr.name}</p>
                    <p className="text-[10px] text-gray-500">{mgr.email || mgr.phone}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${mgr.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                    {mgr.status === 'active' ? 'Active' : mgr.status}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-sm text-gray-400 text-center py-4">{t("no_data") || 'No managers found'}</p>
            )}
          </div>
        </div>
      </div>

      {/* Super Admin Governance Quick Actions */}
      <div className="mt-6 glass-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-gray-800 font-bold text-base">Governance &amp; System Controls</h3>
          <span className="text-xs text-gray-500">Super Admin Modules</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 scroll-snap-x">
          {[
            { href: '/admin/dashboard/managers', title: 'Manage Admins', desc: 'Provision & oversee regional managers', icon: <Shield size={18} className="text-primary-600" /> },
            { href: '/admin/dashboard/op/bank-requests', title: 'Bank KYC Requests', desc: 'Verify farmer bank updates', icon: <Landmark size={18} className="text-amber-600" /> },
            { href: '/admin/dashboard/op/event-logs', title: 'Audit Event Logs', desc: 'Inspect security & state audit trail', icon: <FileText size={18} className="text-blue-600" /> },
            { href: '/admin/dashboard/cache', title: 'Query Cache', desc: 'Monitor & refresh cached datasets', icon: <Database size={18} className="text-purple-600" /> },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group p-4 rounded-xl border border-gray-200/80 bg-white hover:border-primary-300 hover:bg-primary-50/40 transition-all flex items-start justify-between gap-3 scroll-snap-item focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-semibold text-sm text-gray-800 group-hover:text-primary-700">
                  {item.icon}
                  <span>{item.title}</span>
                </div>
                <p className="text-xs text-gray-500">{item.desc}</p>
              </div>
              <ArrowRight size={15} className="text-gray-400 group-hover:text-primary-600 group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
