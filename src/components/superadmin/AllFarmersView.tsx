'use client';

import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import { Search, MapPin, Eye, X, Phone, Mail, Calendar, Landmark, Shield } from 'lucide-react';
import { ListSkeleton, PaginationBar, SortableTh, TableSkeleton, useModalDialog } from '@/components/ui';
import { usePagination } from '@/hooks/usePagination';

export default function AllFarmersView() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [selectedFarmer, setSelectedFarmer] = useState<any>(null);
  const { overlayProps: farmerOverlayProps, contentProps: farmerContentProps } = useModalDialog(
    !!selectedFarmer,
    () => setSelectedFarmer(null)
  );
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');

  const { data: farmersResult, isLoading: loading, isFetching, isError } = useQuery<any>({
    queryKey: ['superadmin-all-farmers', page, pageSize, search, sort, order],
    queryFn: () => adminService.getFarmersPaginated({ page, page_size: pageSize, search, sort, order }),
    placeholderData: keepPreviousData,
  });
  const farmers = farmersResult?.items || [];
  const pagination = farmersResult?.pagination || { page, page_size: pageSize, total: farmers.length, total_pages: 1 };

  if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600">
        <p className="font-semibold">Failed to load farmers directory. Please refresh and try again.</p>
      </div>
    );
  }

  const filtered = farmers.filter((f: any) =>
    f.name?.toLowerCase().includes(search.toLowerCase()) || f.phone?.includes(search)
  );
  const activeCount = farmers.filter((f: any) => f.status === 'active').length;
  const pendingCount = farmers.filter((f: any) => f.status === 'pending').length;

  return (
    <div className="animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{t('global_farmer_directory')}</h1>
          <p className="text-gray-500 mt-1">{t('global_farmer_directory_desc')}</p>
        </div>
        <div className="flex gap-4">
          <div className="bg-white border border-gray-200 px-4 py-2 rounded-xl text-center shadow-sm">
            <p className="text-xs text-gray-500 uppercase tracking-wider font-bold">{t('active')}</p>
            <p className="text-xl font-bold text-green-500">{activeCount}</p>
          </div>
          <div className="bg-white border border-gray-200 px-4 py-2 rounded-xl text-center shadow-sm">
            <p className="text-xs text-gray-500 uppercase tracking-wider font-bold">{t('pending')}</p>
            <p className="text-xl font-bold text-yellow-500">{pendingCount}</p>
          </div>
        </div>
      </div>

      <div className="relative mb-6">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
        <input value={search} onChange={e => { setSearch(e.target.value); resetPage(); }} placeholder={t('search_by_name_phone')} className="input-field pl-11 py-3" />
      </div>

      <div className="glass-card overflow-hidden">
        {/* Mobile cards */}
        <div className="sm:hidden divide-y divide-gray-100">
          {loading
            ? <ListSkeleton rows={4} />
            : filtered.length === 0
              ? <p className="text-center py-10 text-gray-400 text-sm">{t('no_farmers_found')}</p>
              : filtered.map((f: any) => (
                <div key={f.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center text-white font-bold text-sm shrink-0">
                        {f.name?.[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-800 text-sm">{f.name}</p>
                        <p className="text-xs text-gray-500">{f.phone}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${f.status === 'active' ? 'bg-green-100 text-green-600' : f.status === 'rejected' ? 'bg-red-100 text-red-600' : 'bg-yellow-100 text-yellow-600'}`}>
                        {t(f.status)}
                      </span>
                      <button onClick={() => setSelectedFarmer(f)} className="p-1.5 bg-gray-100 text-gray-500 hover:text-primary-600 rounded-lg hover:bg-primary-50 transition-colors">
                        <Eye size={15} />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500 pl-12">
                    {f.address && <span className="flex items-center gap-1"><MapPin size={11} />{f.address}</span>}
                    <span className="text-primary-600 font-semibold">{f.acres_of_land || 0} {t('acres')}</span>
                    <span className="flex items-center gap-1"><Calendar size={11} />{new Date(f.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
          }
        </div>

        {/* Desktop table */}
        <div className="hidden sm:block overflow-x-hidden">
          <table className="w-full text-left border-collapse table-fixed">
            <thead>
              <tr className="bg-gray-50">
                <SortableTh label={t('farmer_details')} column="name" currentSort={sort} currentOrder={order} onSort={toggleSort} className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider w-[22%]" />
                <SortableTh label={t('contact')} column="phone" currentSort={sort} currentOrder={order} onSort={toggleSort} className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider w-[22%]" />
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider w-[22%]">{t('location_land')}</th>
                <SortableTh label={t('status')} column="status" currentSort={sort} currentOrder={order} onSort={toggleSort} className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider w-[12%]" />
                <SortableTh label={t('joined_date')} column="created_at" currentSort={sort} currentOrder={order} onSort={toggleSort} className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider w-[12%]" />
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right w-[10%]">{t('view')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading
                ? <tr><td colSpan={6} className="p-0"><TableSkeleton rows={5} /></td></tr>
                : filtered.length === 0
                  ? <tr><td colSpan={6} className="text-center py-10 text-gray-400">{t('no_farmers_found')}</td></tr>
                  : filtered.map((f: any) => (
                    <tr key={f.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="p-4 font-semibold text-gray-800 break-words">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-500 font-bold shrink-0">{f.name?.[0]}</div>
                          <span className="break-all">{f.name}</span>
                        </div>
                      </td>
                      <td className="p-4 text-gray-600"><p className="break-all">{f.phone}</p><p className="text-xs text-gray-400 break-all">{f.email || t('no_email')}</p></td>
                      <td className="p-4 text-gray-600">
                        <p className="flex items-start gap-1 text-sm break-words"><MapPin size={14} className="text-gray-400 mt-1 shrink-0" />{f.address || 'Unknown'}</p>
                        <p className="text-xs text-primary-600 ml-5 font-semibold shrink-0">{f.acres_of_land || 0} {t('acres')}</p>
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${f.status === 'active' ? 'bg-green-100 text-green-600' : f.status === 'rejected' ? 'bg-red-100 text-red-600' : 'bg-yellow-100 text-yellow-600'}`}>
                          {t(f.status)}
                        </span>
                      </td>
                      <td className="p-4 text-gray-500 text-sm">{new Date(f.created_at).toLocaleDateString()}</td>
                      <td className="p-4 text-right">
                        <button onClick={() => setSelectedFarmer(f)} className="p-2 bg-gray-100 text-gray-500 hover:text-primary-600 rounded-lg hover:bg-primary-50 transition-colors"><Eye size={16} /></button>
                      </td>
                    </tr>
                  ))
              }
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

      {selectedFarmer && (
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...farmerOverlayProps}>
          <div className="modal-content max-w-lg w-full mx-3 max-h-[90vh] overflow-y-auto" {...farmerContentProps}>
            <div className="modal-header">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center text-white font-bold text-lg">
                  {selectedFarmer.name?.[0]?.toUpperCase()}
                </div>
                <div>
                  <h3 className="font-bold text-gray-800 text-lg">{selectedFarmer.name}</h3>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${selectedFarmer.status === 'active' ? 'bg-green-100 text-green-600' : selectedFarmer.status === 'rejected' ? 'bg-red-100 text-red-600' : 'bg-yellow-100 text-yellow-600'}`}>
                    {selectedFarmer.status}
                  </span>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedFarmer(null)} aria-label="Close farmer details modal" className="btn-icon"><X size={18} /></button>
            </div>
            <div className="modal-body space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                  <Phone size={16} className="text-primary-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">{t('phone') || 'Phone'}</p>
                    <p className="text-sm font-semibold text-gray-800">{selectedFarmer.phone}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                  <Mail size={16} className="text-primary-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">{t('email') || 'Email'}</p>
                    <p className="text-sm font-semibold text-gray-800 break-all">{selectedFarmer.email || 'N/A'}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                  <MapPin size={16} className="text-primary-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">{t('village') || 'Village / Address'}</p>
                    <p className="text-sm font-semibold text-gray-800">{selectedFarmer.village || selectedFarmer.address || 'N/A'}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                  <Landmark size={16} className="text-primary-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">{t('land_acres') || 'Land'}</p>
                    <p className="text-sm font-semibold text-gray-800">{selectedFarmer.acres_of_land || 0} Acres</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                  <Shield size={16} className="text-primary-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">{t('aadhaar') || 'Aadhaar'}</p>
                    <p className="text-sm font-semibold text-gray-800">{selectedFarmer.aadhaar_number || 'N/A'}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                  <Calendar size={16} className="text-primary-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">{t('joined_date') || 'Joined'}</p>
                    <p className="text-sm font-semibold text-gray-800">{new Date(selectedFarmer.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  </div>
                </div>
              </div>
              {selectedFarmer.crops && selectedFarmer.crops.length > 0 && (
                <div>
                  <p className="text-xs text-gray-400 uppercase font-bold tracking-wider mb-2">{t('crops') || 'Crops'}</p>
                  <div className="flex flex-wrap gap-2">
                    {selectedFarmer.crops.map((c: string, i: number) => (
                      <span key={i} className="px-3 py-1 bg-primary-50 text-primary-700 rounded-full text-xs font-semibold">{c}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button onClick={() => setSelectedFarmer(null)} className="btn-ghost">{t('close') || 'Close'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
