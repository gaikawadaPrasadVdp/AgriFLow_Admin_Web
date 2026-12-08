'use client';

// Next.js App Router already code-splits every route page.tsx automatically.
// Re-exporting views directly eliminates the double-waterfall dynamic() chunk
// delay and skeleton flash when navigating between Admin and Manager pages,
// while keeping heavy chart views (recharts) code-split with a fallback.
import dynamic from 'next/dynamic';
import { DashboardSkeleton } from '@/components/ui/Skeleton';

const DashboardFallback = () => <DashboardSkeleton />;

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

export { default as LazyAllFarmersView } from '@/components/superadmin/AllFarmersView';
export { default as LazyManageAdminsView } from '@/components/superadmin/ManageAdminsView';
export { default as LazyFarmersDirectoryView } from '@/components/admin/FarmersDirectoryView';
export { default as LazyBankRequestsView } from '@/components/admin/BankRequestsView';
export { default as LazyBillingView } from '@/components/admin/BillingView';
export { default as LazyBookingSlotsView } from '@/components/admin/BookingSlotsView';
export { default as LazyCacheManagementView } from '@/components/admin/CacheManagementView';
export { default as LazyCreditsAdminView } from '@/components/admin/CreditsAdminView';
export { default as LazyCropCyclesView } from '@/components/admin/CropCyclesView';
export { default as LazyEventLogsView } from '@/components/admin/EventLogsView';
export { default as LazyGrainSalesAdminView } from '@/components/admin/GrainSalesAdminView';
export { default as LazyGrainProcurementView } from '@/components/admin/GrainProcurementView';
export { default as LazyManagerProfileView } from '@/components/admin/ManagerProfileView';
export { default as LazySeedPurchasesView } from '@/components/admin/SeedPurchasesView';
export { default as LazySeedsInventoryView } from '@/components/admin/SeedsInventoryView';
export { default as LazyFarmVisitsView } from '@/components/admin/FarmVisitsView';
export { default as LazyMarketRatesView } from '@/components/admin/MarketRatesView';
export { default as LazyWarehouseView } from '@/components/admin/WarehouseView';
