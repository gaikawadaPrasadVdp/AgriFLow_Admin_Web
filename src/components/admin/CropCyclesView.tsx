'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import managerService from '@/services/managerService';
import { Search, Sprout } from 'lucide-react';
import { TableSkeleton, PaginationBar, SortableTh } from '@/components/ui';
import { usePagination } from '@/hooks/usePagination';

export default function CropCyclesView() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');

  const { data, isLoading: loading, isFetching, isError } = useQuery<any>({
    queryKey: ['admin-crops', page, pageSize, statusFilter, search, sort, order],
    queryFn: () => managerService.getCropsPaginated({ page, page_size: pageSize, status: statusFilter, search, sort, order }),
    placeholderData: keepPreviousData,
  });
  const crops = data?.items || [];
  const pagination = data?.pagination || { page, page_size: pageSize, total: crops.length, total_pages: 1 };

  const filtered = crops.filter((c: any) => {
    const matchStatus = statusFilter === 'all' || c.status === statusFilter;
    const q = search.toLowerCase();
    const matchSearch =
      !search ||
      c.crop_type?.toLowerCase().includes(q) ||
      c.farmer_name?.toLowerCase().includes(q) ||
      c.farmer_phone?.includes(search);
    return matchStatus && matchSearch;
  });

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
                <th>Notes</th>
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
                    No crop cycles found.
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
                    <td>{c.acres} ac</td>
                    <td className="text-xs text-gray-600">
                      {c.sowing_date ? new Date(c.sowing_date).toLocaleDateString('en-IN') : '-'}
                    </td>
                    <td className="text-xs text-gray-600">
                      {c.expected_harvest_date
                        ? new Date(c.expected_harvest_date).toLocaleDateString('en-IN')
                        : '-'}
                    </td>
                    <td>
                      <span className={`badge ${badge(c.status)}`}>{c.status}</span>
                    </td>
                    <td className="text-xs text-gray-500 max-w-[180px] truncate">
                      {c.farmer_comment || '-'}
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
