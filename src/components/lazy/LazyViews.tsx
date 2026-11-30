'use client';

import dynamic from 'next/dynamic';
import { DashboardSkeleton, GridSkeleton, TableSkeleton } from '@/components/ui/Skeleton';

const DashboardFallback = () => <DashboardSkeleton />;
const TableFallback = () => <TableSkeleton rows={6} />;
const GridFallback = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
    <GridSkeleton count={6} />
  </div>
);

export const LazySuperAdminDashboardView = dynamic(
  () => import('@/components/superadmin/SuperAdminDashboardView'),
  { loading: DashboardFallback }
);
export const LazyDashboardView = dynamic(
  () => import('@/components/admin/DashboardView'),
  { loading: DashboardFallback }
);
export const LazyReportsView = dynamic(
  () => import('@/components/admin/ReportsView'),
  { loading: DashboardFallback }
);

export const LazyAllFarmersView = dynamic(
  () => import('@/components/superadmin/AllFarmersView'),
  { loading: TableFallback }
);
export const LazyManageAdminsView = dynamic(
  () => import('@/components/superadmin/ManageAdminsView'),
  { loading: TableFallback }
);
export const LazyFarmersDirectoryView = dynamic(
  () => import('@/components/admin/FarmersDirectoryView'),
  { loading: TableFallback }
);
export const LazyBankRequestsView = dynamic(
  () => import('@/components/admin/BankRequestsView'),
  { loading: TableFallback }
);
export const LazyBillingView = dynamic(
  () => import('@/components/admin/BillingView'),
  { loading: TableFallback }
);
export const LazyBookingSlotsView = dynamic(
  () => import('@/components/admin/BookingSlotsView'),
  { loading: TableFallback }
);
export const LazyCacheManagementView = dynamic(
  () => import('@/components/admin/CacheManagementView'),
  { loading: TableFallback }
);
export const LazyCreditsAdminView = dynamic(
  () => import('@/components/admin/CreditsAdminView'),
  { loading: TableFallback }
);
export const LazyCropCyclesView = dynamic(
  () => import('@/components/admin/CropCyclesView'),
  { loading: TableFallback }
);
export const LazyEventLogsView = dynamic(
  () => import('@/components/admin/EventLogsView'),
  { loading: TableFallback }
);
export const LazyGrainSalesAdminView = dynamic(
  () => import('@/components/admin/GrainSalesAdminView'),
  { loading: TableFallback }
);
export const LazyGrainProcurementView = dynamic(
  () => import('@/components/admin/GrainProcurementView'),
  { loading: TableFallback }
);
export const LazyManagerProfileView = dynamic(
  () => import('@/components/admin/ManagerProfileView'),
  { loading: TableFallback }
);
export const LazySeedPurchasesView = dynamic(
  () => import('@/components/admin/SeedPurchasesView'),
  { loading: TableFallback }
);
export const LazySeedsInventoryView = dynamic(
  () => import('@/components/admin/SeedsInventoryView'),
  { loading: TableFallback }
);

export const LazyFarmVisitsView = dynamic(
  () => import('@/components/admin/FarmVisitsView'),
  { loading: GridFallback }
);
export const LazyMarketRatesView = dynamic(
  () => import('@/components/admin/MarketRatesView'),
  { loading: GridFallback }
);
export const LazyWarehouseView = dynamic(
  () => import('@/components/admin/WarehouseView'),
  { loading: GridFallback }
);
