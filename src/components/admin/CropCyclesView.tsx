'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import managerService from '@/services/managerService';
import { Search, Sprout } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { TableSkeleton, PaginationBar, SortableTh } from '@/components/ui';
import { usePagination } from '@/hooks/usePagination';

export default function CropCyclesView() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');

  const { data, isLoading: loading, isFetching, isError } = useQuery<any>({
    queryKey: ['admin-crops', page, pageSize, statusFilter, search, sort, order],
    queryFn: () => managerService.getCropsPaginated({ page, page_size: pageSize, status: statusFilter, search, sort, order }),
    enabled: !!user,
    placeholderData: keepPreviousData,
  });
  const crops = data?.items || [];
  const pagination = data?.pagination || { page, page_size: pageSize, total: crops.length, total_pages: 1 };

  const filtered = crops;

  const badge = (s: string) =>
    ({
      growing: 'badge-green',
      harvested: 'badge-blue',
      sold: 'badge-gold',
      failed: 'badge-red',
    }[s] || 'badge-gray');

  if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600">
        <p className="font-semibold">Failed to load crop cycles.</p>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Sprout className="text-primary-600" size={24} />
            {t('crops_cycles', 'Crops & Cycles')}
          </h1>
          <p className="page-subtitle">Monitor active farmer crop registrations, acreage, and sowing timelines</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); resetPage(); }}
            placeholder="Search by farmer or crop type..."
            className="input-field pl-10"
          />
        </div>
        <div className="tab-nav mb-0 flex-shrink-0">
          {['all', 'growing', 'harvested', 'sold', 'failed'].map((s) => (
            <button
              key={s}
              className={`tab-btn capitalize ${statusFilter === s ? 'active' : ''}`}
              onClick={() => { setStatusFilter(s); resetPage(); }}
            >
              {t(s, s)}
            </button>
          ))}
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Farmer</th>
                <SortableTh label="Crop Type" column="crop_type" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <SortableTh label="Acres" column="acres" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <SortableTh label="Sowing Date" column="sowing_date" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>Expected Harvest</th>
                <SortableTh label="Status" column="status" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>Current Month</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-0">
                    <TableSkeleton rows={5} />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-400">
                    <p>No crop cycles found.</p>
                    {(search || statusFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => { setSearch(''); setStatusFilter('all'); resetPage(); }}
                        className="mt-2 text-xs font-semibold text-primary-600 hover:underline"
                      >
                        Clear filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filtered.map((c: any) => (
                  <tr key={c.id}>
                    <td>
                      <p className="font-semibold text-gray-800">{c.farmer_name || 'Farmer'}</p>
                      <p className="text-xs text-gray-400">{c.farmer_phone || ''}</p>
                    </td>
                    <td className="font-semibold text-primary-700">{c.crop_type}</td>
                    <td className="tabular-nums">{c.acres} ac</td>
                    <td className="text-xs text-gray-600">
                      {c.sowing_date ? new Date(c.sowing_date).toLocaleDateString('en-IN') : '-'}
                    </td>
                    <td className="text-xs text-gray-600">
                      {(c.harvest_date || c.expected_harvest_date)
                        ? new Date(c.harvest_date || c.expected_harvest_date).toLocaleDateString('en-IN')
                        : '-'}
                    </td>
                    <td>
                      <span className={`badge ${badge(c.status)}`}>{c.status}</span>
                    </td>
                    <td className="text-xs text-gray-600 min-w-[130px]">
                      {c.current_month ? (
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-semibold">
                            <span>Month {c.current_month}/6</span>
                            <span className="text-gray-400">{Math.min(100, Math.round((Number(c.current_month) / 6) * 100))}%</span>
                          </div>
                          <div className="progress-bar h-1.5">
                            <div
                              className="progress-fill bg-primary-600"
                              style={{ width: `${Math.min(100, Math.round((Number(c.current_month) / 6) * 100))}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        c.farmer_comment || '-'
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={pagination.page}
          pageSize={pagination.page_size}
          total={pagination.total}
          totalPages={pagination.total_pages}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          isFetching={isFetching}
        />
      </div>
    </div>
  );
}
