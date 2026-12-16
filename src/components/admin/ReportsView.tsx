'use client';

import { DashboardSkeleton, PaginationBar } from '@/components/ui';
import { usePagination, paginateArray } from '@/hooks/usePagination';
import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import managerService from '@/services/managerService';
import ledgerService from '@/services/ledgerService';
import warehouseService from '@/services/warehouseService';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { Download, Users, Sprout, Wheat, Receipt, Wallet, MapPin, Warehouse, TrendingUp, Shield } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import toast from 'react-hot-toast';
import { downloadPDFReport } from '@/utils/pdfExport';
import { CACHE_TIMES } from '@/lib/queryConfig';
import { localizeApiValue } from '@/lib/i18nLabels';

const COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'];

const DATE_RANGES = [
  { id: 'today', key: 'today', label: 'Today' },
  { id: 'yesterday', key: 'yesterday', label: 'Yesterday' },
  { id: '7days', key: 'last_7_days', label: 'Last 7 Days' },
  { id: '30days', key: 'last_30_days', label: 'Last 30 Days' },
  { id: 'custom', key: 'custom_date_range', label: 'Custom date range' },
];

const REPORT_TYPES = [
  { id: 'farmer_registrations', key: 'farmer_registration_data', title: 'Farmer Registrations', icon: <Users size={18} /> },
  { id: 'seed_purchases', key: 'seed_purchases', title: 'Seed Purchases', icon: <Sprout size={18} /> },
  { id: 'grain_sales', key: 'grain_sales', title: 'Grain Sales', icon: <Wheat size={18} /> },
  { id: 'transactions', key: 'transactions', title: 'Transactions', icon: <Receipt size={18} /> },
  { id: 'daily_billing', key: 'daily_billing_report', title: 'Daily Billing Report', icon: <Receipt size={18} /> },
  { id: 'credit_ledger', key: 'credit_ledger', title: 'Credit Ledger', icon: <Wallet size={18} /> },
  { id: 'farm_visits', key: 'farm_visits', title: 'Farm Visits', icon: <MapPin size={18} /> },
  { id: 'warehouse_inventory', key: 'warehouse_inventory', title: 'Warehouse Inventory', icon: <Warehouse size={18} /> },
];

async function fetchAllPaginated(
  fetcher: (params: { page: number; page_size: number }) => Promise<{ items: any[]; pagination?: { total_pages?: number } }>
): Promise<any[]> {
  const first = await fetcher({ page: 1, page_size: 100 });
  const all = [...(first?.items || [])];
  const totalPages = first?.pagination?.total_pages || 1;
  for (let p = 2; p <= totalPages; p++) {
    const next = await fetcher({ page: p, page_size: 100 });
    if (next?.items?.length) {
      all.push(...next.items);
    }
  }
  return all;
}

function formatDateYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getDateBounds(range: string, customStart: string, customEnd: string) {
  const now = new Date();
  const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const endOfDay = (d: Date) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };

  if (range === 'today') return { start: startOfDay(now), end: endOfDay(now) };
  if (range === 'yesterday') {
    const y = new Date(now); y.setDate(y.getDate() - 1);
    return { start: startOfDay(y), end: endOfDay(y) };
  }
  if (range === '7days') {
    const s = new Date(now); s.setDate(s.getDate() - 6);
    return { start: startOfDay(s), end: endOfDay(now) };
  }
  if (range === '30days') {
    const s = new Date(now); s.setDate(s.getDate() - 29);
    return { start: startOfDay(s), end: endOfDay(now) };
  }
  if (range === 'custom' && customStart && customEnd && customStart <= customEnd) {
    const [sy, sm, sd] = customStart.split('-').map(Number);
    const [ey, em, ed] = customEnd.split('-').map(Number);
    return {
      start: startOfDay(new Date(sy, sm - 1, sd)),
      end: endOfDay(new Date(ey, em - 1, ed)),
    };
  }
  return null;
}

export default function ReportsView() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';

  const [reportType, setReportType] = useState('farmer_registrations');
  const [dateRange, setDateRange] = useState('7days');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [exportProgress, setExportProgress] = useState<{ pct: number; label: string } | null>(null);
  const { page, pageSize, setPage, setPageSize, resetPage } = usePagination(20);

  const { data: dashData, isLoading: dashLoading } = useQuery<any>({
    queryKey: ['admin-dashboard'],
    queryFn: () => adminService.getDashboard(),
    enabled: isSuperAdmin,
    ...CACHE_TIMES.SHORT
  });

  const { data: rawFarmersData = [] } = useQuery<any>({
    queryKey: ['report-farmers-all'],
    queryFn: () => fetchAllPaginated(({ page, page_size }) => adminService.getFarmersPaginated({ page, page_size })),
    enabled: isSuperAdmin && reportType === 'farmer_registrations',
    ...CACHE_TIMES.MEDIUM,
  });
  const { data: rawSeedPurchasesData = [] } = useQuery<any>({
    queryKey: ['report-seed-purchases-all'],
    queryFn: () => fetchAllPaginated(({ page, page_size }) => adminService.getSeedPurchasesPaginated({ page, page_size })),
    enabled: isSuperAdmin && reportType === 'seed_purchases',
    ...CACHE_TIMES.MEDIUM,
  });
  const { data: rawGrainSalesData = [] } = useQuery<any>({
    queryKey: ['report-grain-sales-all'],
    queryFn: () => fetchAllPaginated(({ page, page_size }) => managerService.getGrainSalesPaginated({ page, page_size })),
    enabled: isSuperAdmin && reportType === 'grain_sales',
    ...CACHE_TIMES.MEDIUM,
  });
  const { data: rawTransactionsData = [] } = useQuery<any>({
    queryKey: ['report-transactions-all'],
    queryFn: () => fetchAllPaginated(({ page, page_size }) => ledgerService.getTransactionsPaginated({ page, page_size })),
    enabled: isSuperAdmin && (reportType === 'transactions' || reportType === 'credit_ledger' || reportType === 'daily_billing'),
    ...CACHE_TIMES.MEDIUM,
  });
  const { data: rawFarmVisitsData = [] } = useQuery<any>({
    queryKey: ['report-visits-all'],
    queryFn: () => fetchAllPaginated(({ page, page_size }) => managerService.getVisitsPaginated({ page, page_size })),
    enabled: isSuperAdmin && reportType === 'farm_visits',
    ...CACHE_TIMES.MEDIUM,
  });
  const { data: rawWarehousesData = [] } = useQuery<any>({ queryKey: ['report-warehouses'], queryFn: () => warehouseService.getWarehouses(), enabled: isSuperAdmin && reportType === 'warehouse_inventory', ...CACHE_TIMES.LONG });

  const customRangeError = useMemo(() => {
    if (reportType === 'warehouse_inventory' || dateRange !== 'custom') return null;
    if (!customStart || !customEnd) return 'Select both From and To dates to apply a custom date range.';
    if (customStart > customEnd) return 'From date cannot be later than To date.';
    return null;
  }, [reportType, dateRange, customStart, customEnd]);

  const bounds = useMemo(() => getDateBounds(dateRange, customStart, customEnd), [dateRange, customStart, customEnd]);

  const reportConfig = useMemo(() => {
    const farmersData = Array.isArray(rawFarmersData) ? rawFarmersData : (rawFarmersData?.farmers || []);
    const seedPurchasesData = Array.isArray(rawSeedPurchasesData) ? rawSeedPurchasesData : (rawSeedPurchasesData?.purchases || []);
    const grainSalesData = Array.isArray(rawGrainSalesData) ? rawGrainSalesData : (rawGrainSalesData?.sales || []);
    const transactionsData = Array.isArray(rawTransactionsData) ? rawTransactionsData : (rawTransactionsData?.data || []);
    const farmVisitsData = Array.isArray(rawFarmVisitsData) ? rawFarmVisitsData : (rawFarmVisitsData?.visits || []);
    const warehousesData = Array.isArray(rawWarehousesData) ? rawWarehousesData : (rawWarehousesData?.warehouses || []);
    const checkDate = (dateStr: string | null | undefined) => {
      if (!bounds || !dateStr) return true;
      const d = new Date(dateStr);
      return d >= bounds.start && d <= bounds.end;
    };
    switch (reportType) {
      case 'farmer_registrations': {
        const rows = farmersData.filter((f: any) => checkDate(f.created_at));
        return {
          columns: ['Name', 'Email', 'Phone', 'Address', 'Acres', 'Status', 'Registered On'],
          rows: rows.map((f: any) => [f.name || '-', f.email || '-', f.phone || '-', f.address || '-', f.acres_of_land || 0, f.status, f.created_at ? new Date(f.created_at).toLocaleDateString('en-IN') : '-']),
          summary: [`Total Farmers: ${rows.length}`, `Active: ${rows.filter((r: any) => r.status === 'active').length}`, `Pending: ${rows.filter((r: any) => r.status === 'pending').length}`],
        };
      }
      case 'seed_purchases': {
        const rows = seedPurchasesData.filter((s: any) => checkDate(s.created_at));
        const total = rows.reduce((sum: number, s: any) => sum + parseFloat(s.total_amount || 0), 0);
        return {
          columns: ['Farmer', 'Seed', 'Qty (Quintals)', 'Price/kg', 'Total Amount', 'Payment', 'Date'],
          rows: rows.map((s: any) => [s.farmer_name || '-', s.seed_name || '-', ((s.quantity_kg || 0) / 100).toFixed(2), `Rs. ${s.price_per_kg || 0}`, `Rs. ${s.total_amount || 0}`, s.payment_status, s.created_at ? new Date(s.created_at).toLocaleDateString('en-IN') : '-']),
          summary: [`Total Purchases: ${rows.length}`, `Total Amount: Rs. ${total.toLocaleString('en-IN')}`],
        };
      }
      case 'grain_sales': {
        const rows = grainSalesData.filter((g: any) => checkDate(g.created_at));
        const total = rows.reduce((sum: number, g: any) => sum + parseFloat(g.total_amount || 0), 0);
        return {
          columns: ['Farmer', 'Grain', 'Grade', 'Good Qty (Quintals)', 'Price/kg', 'Total Amount', 'Status', 'Date'],
          rows: rows.map((g: any) => [g.farmer_name || '-', g.grain_type || '-', g.grade || '-', ((g.good_material_kg || 0) / 100).toFixed(2), `Rs. ${g.price_per_kg || 0}`, `Rs. ${g.total_amount || 0}`, g.status, g.created_at ? new Date(g.created_at).toLocaleDateString('en-IN') : '-']),
          summary: [`Total Sales: ${rows.length}`, `Total Amount: Rs. ${total.toLocaleString('en-IN')}`],
        };
      }
      case 'daily_billing': {
        const rows = transactionsData.filter((tx: any) => tx.reference_type === 'billing' && checkDate(tx.created_at));
        const total = rows.reduce((s: number, r: any) => s + parseFloat(r.amount || 0), 0);
        return {
          columns: ['Invoice #', 'Farmer/Customer', 'Amount', 'Payment Method', 'Direction', 'Status', 'Date/Time'],
          rows: rows.map((tx: any) => [
            tx.invoice_number || '-',
            tx.farmer_name || 'Generic / Guest',
            `Rs. ${parseFloat(tx.amount || 0).toLocaleString('en-IN')}`,
            tx.upi_id || 'Cash',
            tx.direction,
            tx.status,
            new Date(tx.created_at).toLocaleString('en-IN')
          ]),
          summary: [
            `Total Billing Logged: ${rows.length}`,
            `Total Collected Amount: Rs. ${total.toLocaleString('en-IN')}`
          ],
        };
      }
      case 'transactions': {
        const rows = transactionsData.filter((tx: any) => checkDate(tx.created_at));
        const credit = rows.filter((r: any) => r.direction === 'credit').reduce((s: number, r: any) => s + parseFloat(r.amount || 0), 0);
        const debit = rows.filter((r: any) => r.direction === 'debit').reduce((s: number, r: any) => s + parseFloat(r.amount || 0), 0);
        return {
          columns: ['Farmer', 'Type', 'Amount', 'Status', 'Description', 'Date'],
          rows: rows.map((tx: any) => [tx.farmer_name || '-', tx.direction, `Rs. ${parseFloat(tx.amount || 0).toLocaleString('en-IN')}`, tx.status, tx.description || '-', new Date(tx.created_at).toLocaleDateString('en-IN')]),
          summary: [`Total Transactions: ${rows.length}`, `Total Credit: Rs. ${credit.toLocaleString('en-IN')}`, `Total Debit: Rs. ${debit.toLocaleString('en-IN')}`],
        };
      }
      case 'credit_ledger': {
        const rows = transactionsData.filter((tx: any) => tx.direction === 'credit' && checkDate(tx.created_at));
        const total = rows.reduce((s: number, r: any) => s + parseFloat(r.amount || 0), 0);
        return {
          columns: ['Farmer', 'Amount', 'Status', 'Description', 'Date'],
          rows: rows.map((tx: any) => [tx.farmer_name || '-', `Rs. ${parseFloat(tx.amount || 0).toLocaleString('en-IN')}`, tx.status, tx.description || '-', new Date(tx.created_at).toLocaleDateString('en-IN')]),
          summary: [`Total Credits: ${rows.length}`, `Total Paid to Farmers: Rs. ${total.toLocaleString('en-IN')}`],
        };
      }
      case 'farm_visits': {
        const rows = farmVisitsData.filter((v: any) => checkDate(v.scheduled_date || v.created_at));
        return {
          columns: ['Farmer', 'Crop', 'Manager', 'Visit #', 'Scheduled Date', 'Status'],
          rows: rows.map((v: any) => [v.farmer_name || '-', v.crop_type || '-', v.manager_name || 'Unassigned', v.visit_month, v.scheduled_date ? new Date(v.scheduled_date).toLocaleDateString('en-IN') : '-', v.status]),
          summary: [`Total Visits: ${rows.length}`, `Completed: ${rows.filter((r: any) => r.status === 'completed').length}`, `Scheduled: ${rows.filter((r: any) => r.status === 'scheduled').length}`],
        };
      }
      case 'warehouse_inventory': {
        const rows = warehousesData;
        const totalCap = rows.reduce((s: number, w: any) => s + parseFloat(w.total_capacity_kg || 0), 0);
        const totalUsed = rows.reduce((s: number, w: any) => s + parseFloat(w.current_load_kg || 0), 0);
        return {
          columns: ['Warehouse', 'Address', 'Capacity (Quintals)', 'Used (Quintals)', 'Available (Quintals)', 'Utilization'],
          rows: rows.map((w: any) => {
            const cap = parseFloat(w.total_capacity_kg || 0), used = parseFloat(w.current_load_kg || 0);
            return [w.name, w.address || '-', (cap / 100).toFixed(1), (used / 100).toFixed(1), ((cap - used) / 100).toFixed(1), cap ? `${((used / cap) * 100).toFixed(0)}%` : '-'];
          }),
          summary: [`Total Warehouses: ${rows.length}`, `Total Capacity: ${(totalCap / 100).toLocaleString('en-IN')} Quintals`, `Total Used: ${(totalUsed / 100).toLocaleString('en-IN')} Quintals`],
        };
      }
      default:
        return { columns: [], rows: [], summary: [] };
    }
  }, [reportType, rawFarmersData, rawSeedPurchasesData, rawGrainSalesData, rawTransactionsData, rawFarmVisitsData, rawWarehousesData, bounds]);

  const rangeLabel = useMemo(() => {
    if (dateRange === 'custom' && customStart && customEnd && !customRangeError) {
      return `${customStart} to ${customEnd}`;
    }
    return DATE_RANGES.find(r => r.id === dateRange)?.label || 'All Time';
  }, [dateRange, customStart, customEnd, customRangeError]);
  const reportMeta = REPORT_TYPES.find(r => r.id === reportType) || REPORT_TYPES[0];

  const buildReportSlugAndDates = () => {
    const slug = reportMeta.title.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
    if (reportType === 'warehouse_inventory' || !bounds) {
      return `SriSivaSaiSeeds_${slug}_${formatDateYMD(new Date())}`;
    }
    const fromStr = formatDateYMD(bounds.start);
    const toStr = formatDateYMD(bounds.end);
    return `SriSivaSaiSeeds_${slug}_${fromStr}_to_${toStr}`;
  };

  const handleDownload = async () => {
    if (customRangeError) return toast.error(customRangeError);
    if (reportConfig.rows.length === 0) return toast.error('No data found for the selected range.');
    setExportProgress({ pct: 30, label: `Preparing ${reportConfig.rows.length} rows...` });
    await new Promise((r) => setTimeout(r, 120));
    setExportProgress({ pct: 70, label: 'Formatting PDF report...' });
    await new Promise((r) => setTimeout(r, 120));
    downloadPDFReport({
      title: reportMeta.title,
      filtersText: reportType === 'warehouse_inventory' ? 'Point-in-time snapshot' : `Period: ${rangeLabel}`,
      summary: reportConfig.summary,
      columns: reportConfig.columns,
      rows: reportConfig.rows,
    }, buildReportSlugAndDates());
    setExportProgress({ pct: 100, label: 'Report exported!' });
    toast.success('PDF report downloaded');
    setTimeout(() => setExportProgress(null), 500);
  };

  const handleExportCsv = () => {
    if (customRangeError) return toast.error(customRangeError);
    if (reportConfig.rows.length === 0) return toast.error('No data found for the selected range.');
    const lines = [
      reportConfig.columns.map(escapeCsvCell).join(','),
      ...reportConfig.rows.map((row: any[]) => row.map(escapeCsvCell).join(',')),
    ];
    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${buildReportSlugAndDates()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${reportConfig.rows.length} rows to CSV`);
  };

  if (user && !isSuperAdmin) {
    return (
      <div className="glass-card p-10 text-center space-y-2 text-gray-500">
        <Shield size={32} className="mx-auto text-gray-300" />
        <p className="font-semibold text-gray-700">Restricted to Super Admins</p>
        <p className="text-xs text-gray-400">Financial and audit PDF report exports require a Super Admin account.</p>
      </div>
    );
  }

  if (dashLoading) return <DashboardSkeleton />;

  const canViewRevenue = user?.role === 'super_admin' || user?.role === 'admin' || user?.role === 'manager';
  const monthlySales = (dashData?.monthlySales || []).map((m: any) => ({
    month: m.month?.slice(0, 7) || '',
    Total: parseFloat(m.total ?? m.revenue ?? 0)
  }));
  const hasRevenueData = monthlySales.some(m => m.Total > 0);
  const rawCropDist = Array.isArray(dashData?.crop_distribution) ? dashData.crop_distribution : [];
  const totalCropCount = rawCropDist.reduce((sum: number, c: any) => sum + (Number(c.count) || 0), 0);
  const cropDistribution = rawCropDist.map((c: any) => ({
    name: c.crop_type,
    value: Number(c.count) || 0,
    pct: totalCropCount > 0 ? Math.round(((Number(c.count) || 0) / totalCropCount) * 100) : 0,
  }));

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div><h1 className="page-title">{t('reports')}</h1><p className="page-subtitle">{t('reports_desc')}</p></div>
      </div>

      <div className={`grid grid-cols-1 ${canViewRevenue ? 'lg:grid-cols-2' : ''} gap-6 mb-6`}>
        {canViewRevenue && (
          <div className="section-card">
            <h3 className="section-title flex items-center gap-2">
              <TrendingUp size={18} className="text-primary-600" />
              {t('revenue_by_month')}
            </h3>
            {hasRevenueData ? (
              <ResponsiveContainer width="100%" height={300} minWidth={0} minHeight={300}>
                <BarChart data={monthlySales}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={v => `₹${v / 1000}k`} />
                  <Tooltip formatter={(v: any) => [`₹${Number(v).toLocaleString('en-IN')}`, 'Revenue']} cursor={{ fill: '#f8fafc' }} />
                  <Bar dataKey="Total" fill="#16a34a" radius={[4, 4, 0, 0]} maxBarSize={50} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-[260px] text-gray-400 bg-gray-50/50 rounded-xl border border-dashed border-gray-200">
                <TrendingUp size={32} className="mb-2 text-gray-300" />
                <p className="text-sm font-medium text-gray-600">No revenue data available for the selected period.</p>
                <p className="text-xs text-gray-400 mt-1">Monthly revenue figures will aggregate dynamically as sales and purchases occur.</p>
              </div>
            )}
          </div>
        )}

        <div className="section-card">
          <h3 className="section-title">{t('active_crop_distribution')}</h3>
          {cropDistribution.length > 0 ? (
            <div className="flex items-center h-[300px]">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
                <PieChart style={{ outline: 'none' }}>
                  <Pie data={cropDistribution} innerRadius={80} outerRadius={110} paddingAngle={2} dataKey="value" style={{ outline: 'none' }}>
                    {cropDistribution.map((_: any, i: number) => <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} style={{ outline: 'none' }} />)}
                  </Pie>
                  <Tooltip formatter={(v: any, _name: any, props: any) => [`${v} crops (${props?.payload?.pct ?? 0}%)`, 'Count']} cursor={false} contentStyle={{ outline: 'none' }} />
                  <Legend layout="vertical" verticalAlign="middle" align="right" formatter={(value) => localizeApiValue(t, String(value), i18n.language)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-[260px] text-gray-400 bg-gray-50/50 rounded-xl border border-dashed border-gray-200">
              <Sprout size={32} className="mb-2 text-gray-300" />
              <p className="text-sm font-medium text-gray-600">No active crop registrations yet.</p>
              <p className="text-xs text-gray-400 mt-1">Distribution updates live as farmers register crops.</p>
            </div>
          )}
        </div>
      </div>

      {/* Report builder */}
      <div className="section-card">
        <h3 className="section-title">{t('daily_reports', 'Daily Reports')}</h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mb-5">
          {REPORT_TYPES.map(r => (
            <button
              key={r.id}
              onClick={() => { setReportType(r.id); resetPage(); }}
              className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border text-center transition-all ${reportType === r.id ? 'bg-primary-50 border-primary-400 text-primary-700' : 'border-gray-100 text-gray-500 hover:bg-gray-50'}`}
            >
              {r.icon}
              <span className="text-[11px] font-semibold leading-tight">{t(r.key, r.title)}</span>
            </button>
          ))}
        </div>

        {reportType !== 'warehouse_inventory' && (
          <div className="space-y-3 mb-5">
            <div className="flex flex-wrap items-center gap-2">
              {DATE_RANGES.map(r => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => { setDateRange(r.id); resetPage(); }}
                  className={`tab-btn ${dateRange === r.id ? 'active' : ''}`}
                >
                  {t(r.key, r.label)}
                </button>
              ))}
              {dateRange === 'custom' && (
                <div className="flex flex-wrap items-center gap-2 sm:ml-2">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
                    <span>From</span>
                    <input
                      type="date"
                      aria-label="From date"
                      value={customStart}
                      onChange={e => { setCustomStart(e.target.value); resetPage(); }}
                      className="input-field py-1.5 text-sm"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
                    <span>To</span>
                    <input
                      type="date"
                      aria-label="To date"
                      value={customEnd}
                      onChange={e => { setCustomEnd(e.target.value); resetPage(); }}
                      className="input-field py-1.5 text-sm"
                    />
                  </label>
                </div>
              )}
            </div>
            {customRangeError && (
              <p className="text-xs font-medium text-red-600" role="alert">{customRangeError}</p>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50 rounded-xl p-4 mb-4 border border-gray-100">
          <div>
            <p className="text-sm font-semibold text-gray-700">{reportMeta.title}</p>
            <p className="text-xs text-gray-500">
              {customRangeError
                ? customRangeError
                : `${reportConfig.rows.length} record(s) ready${reportType !== 'warehouse_inventory' ? ` · ${rangeLabel}` : ''}${reportConfig.summary[0] ? ` · ${reportConfig.summary[0]}` : ''}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!!customRangeError || reportConfig.rows.length === 0}
              className="btn-secondary flex items-center gap-2"
            >
              <Download size={16} /> Export CSV
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!!exportProgress || !!customRangeError || reportConfig.rows.length === 0}
              className="btn-primary flex items-center gap-2"
            >
              <Download size={16} /> {exportProgress ? 'Generating PDF...' : 'Download PDF'}
            </button>
          </div>
        </div>
        {exportProgress && (
          <div className="mb-4 space-y-1.5">
            <div className="flex justify-between text-xs font-medium text-primary-700">
              <span>{exportProgress.label}</span>
              <span className="tabular-nums">{exportProgress.pct}%</span>
            </div>
            <div className="progress-bar h-2">
              <div className="progress-fill bg-primary-600" style={{ width: `${exportProgress.pct}%` }} />
            </div>
          </div>
        )}

        {/* Mobile cards */}
        <div className="sm:hidden divide-y divide-gray-100 max-h-96 overflow-y-auto">
          {reportConfig.rows.length === 0 ? (
            <p className="text-center py-10 text-gray-400 text-sm">No records found for this selection.</p>
          ) : (
            reportConfig.rows.length > 0 && (() => {
              const { items: pagedRows } = paginateArray<any[]>(reportConfig.rows, page, pageSize);
              return pagedRows.map((row, i) => (
                <div key={i} className="p-4 space-y-2">
                  {row.map((cell: any, j: number) => (
                    <div key={j} className="flex justify-between items-start gap-4">
                      <span className="text-xs text-gray-400 font-medium whitespace-nowrap">{reportConfig.columns[j]}</span>
                      <span className="text-sm font-semibold text-gray-800 text-right break-all">{cell}</span>
                    </div>
                  ))}
                </div>
              ));
            })()
          )}
        </div>
        {/* Desktop table */}
        <div className="hidden sm:block table-container max-h-96 overflow-y-auto">
          <table className="data-table">
            <thead><tr>{reportConfig.columns.map(c => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              {reportConfig.rows.length === 0 ? (
                <tr><td colSpan={reportConfig.columns.length} className="text-center py-10 text-gray-400">No records found for this selection.</td></tr>
              ) : (
                paginateArray<any[]>(reportConfig.rows, page, pageSize).items.map((row, i) => (
                  <tr key={i}>{row.map((cell: any, j: number) => <td key={j} className="text-sm">{cell}</td>)}</tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {(() => {
          const { pagination } = paginateArray<any[]>(reportConfig.rows, page, pageSize);
          return (
            <PaginationBar
              page={pagination.page}
              pageSize={pagination.page_size}
              total={pagination.total}
              totalPages={pagination.total_pages}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          );
        })()}
      </div>
    </div>
  );
}
