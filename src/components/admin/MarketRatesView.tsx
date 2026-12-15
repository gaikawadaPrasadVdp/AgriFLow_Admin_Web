'use client';

import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import marketService from '@/services/marketService';
import adminService from '@/services/adminService';
import { CACHE_TIMES } from '@/lib/queryConfig';
import { TrendingUp, Plus, X, CheckCircle, Edit, Trash2, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import validators from '@/utils/validators';
import FieldError from '@/components/shared/FieldError';
import { ConfirmDialog, GridSkeleton, PaginationBar, SearchableSelect, Tooltip, useModalDialog } from '@/components/ui';
import { localizeApiValue } from '@/lib/i18nLabels';
import { usePagination, paginateArray } from '@/hooks/usePagination';

const CROP_TYPES = ['Rice', 'Wheat', 'Maize', 'Cotton', 'Groundnut', 'Sugarcane', 'Turmeric', 'Chili'];
const GRADES = ['A', 'B', 'C'] as const;

export default function MarketRatesView() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, setSortOrder } = usePagination(9, 'crop', 'asc');
  const [editingCrop, setEditingCrop] = useState<string | null>(null);
  const [deleteTargetCrop, setDeleteTargetCrop] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({ crop_type: 'Rice' });
  const [customCrop, setCustomCrop] = useState('');
  const [bulkPrices, setBulkPrices] = useState<Record<'A' | 'B' | 'C', string>>({ A: '', B: '', C: '' });
  const [rateErrors, setRateErrors] = useState<Record<string, string | null>>({});

  const modalDialog = useModalDialog(showModal, () => {
    if (!saving) setShowModal(false);
  }, saving);

  const { data: rates = [], isLoading: loading, isError, refetch } = useQuery<any[]>({
    queryKey: ['admin-market-rates'],
    queryFn: () => marketService.getRates(),
    enabled: !!user,
    ...CACHE_TIMES.LONG
  });

  const { data: serverCropTypes = [] } = useQuery<string[]>({
    queryKey: ['admin-market-crop-types'],
    queryFn: () => marketService.getCropTypes(),
    enabled: !!user,
    ...CACHE_TIMES.LONG
  });

  const { data: farmerCropsData } = useQuery<any>({
    queryKey: ['admin-farmer-crops-for-rates'],
    queryFn: () => adminService.getCrops({ page_size: 200 }).catch(() => []),
    enabled: !!user,
    ...CACHE_TIMES.LONG
  });

  const allCropOptions = useMemo(() => {
    const seen = new Map<string, string>();
    const add = (raw?: string | null) => {
      const trimmed = (raw || '').trim();
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) seen.set(key, trimmed);
    };
    CROP_TYPES.forEach(add);
    serverCropTypes.forEach(add);
    const farmerCrops = Array.isArray(farmerCropsData) ? farmerCropsData : (farmerCropsData?.items || farmerCropsData?.data || []);
    farmerCrops.forEach((c: any) => add(c?.crop_type || c?.crop_name));
    rates.forEach((r: any) => add(r?.crop_type));
    return Array.from(seen.values()).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  }, [serverCropTypes, farmerCropsData, rates]);

  const openAdd = () => {
    setEditingCrop(null);
    setForm({ crop_type: allCropOptions[0] || 'Rice' });
    setCustomCrop('');
    setBulkPrices({ A: '', B: '', C: '' });
    setRateErrors({});
    setShowModal(true);
  };

  const openEditCrop = (crop: string, cropRates: any[]) => {
    const byGrade: Record<'A' | 'B' | 'C', string> = { A: '', B: '', C: '' };
    for (const r of cropRates) {
      if (r.grade === 'A' || r.grade === 'B' || r.grade === 'C') {
        byGrade[r.grade as 'A' | 'B' | 'C'] = r.price_per_kg != null ? String(r.price_per_kg) : '';
      }
    }
    setEditingCrop(crop);
    setForm({ crop_type: crop });
    setBulkPrices(byGrade);
    setRateErrors({});
    setShowModal(true);
  };

  const handleDeleteCrop = async () => {
    if (!deleteTargetCrop) return;
    setDeleting(true);
    try {
      await marketService.deleteCropRates(deleteTargetCrop);
      toast.success(`Deleted market rates for ${deleteTargetCrop}`);
      setDeleteTargetCrop(null);
      queryClient.invalidateQueries({ queryKey: ['admin-market-rates'] });
      queryClient.invalidateQueries({ queryKey: ['admin-market-rates-widget'] });
    } catch (err: any) {
      toast.error(err.message || `Failed to delete rates for ${deleteTargetCrop}`);
    } finally {
      setDeleting(false);
    }
  };

  const today = new Date().toISOString().split('T')[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedCrop = editingCrop || form.crop_type.trim();
    const nextErrors: Record<string, string | null> = {};
    if (!resolvedCrop) {
      nextErrors.crop_type = 'Please select or enter a crop type';
    }
    for (const g of GRADES) {
      const val = (bulkPrices[g] ?? '').trim();
      if (!val) {
        nextErrors[g] = `Grade ${g} price is required`;
      } else {
        const err = validators.positiveNumber(val, null, `Grade ${g} price`);
        if (err) nextErrors[g] = err;
      }
    }
    if (Object.values(nextErrors).some(Boolean)) {
      if (nextErrors.A || nextErrors.B || nextErrors.C) {
        nextErrors.bulk = 'All 3 grades (Grade A, Grade B, and Grade C) prices are required';
      }
      setRateErrors(nextErrors);
      toast.error(nextErrors.crop_type || 'Please enter valid prices for all 3 grades (A, B, and C)');
      return;
    }
    setRateErrors({});
    setSaving(true);
    try {
      await marketService.setRatesBulk(
        GRADES.map(g => ({
          crop_type: resolvedCrop,
          grade: g,
          price_per_kg: parseFloat(bulkPrices[g]),
          effective_date: today,
        }))
      );
      toast.success(editingCrop ? t('rate_updated', 'Market rates updated') : t('rate_added', 'Market rates saved'));
      setShowModal(false);
      queryClient.invalidateQueries({ queryKey: ['admin-market-rates'] });
      queryClient.invalidateQueries({ queryKey: ['admin-market-rates-widget'] });
    } catch (err: any) { toast.error(err.message || t('save_failed')); }
    finally { setSaving(false); }
  };

  const filtered = rates.filter((r: any) => r.crop_type?.toLowerCase().includes(search.toLowerCase()));
  const grouped = filtered.reduce((acc: Record<string, any[]>, r: any) => { (acc[r.crop_type] = acc[r.crop_type] || []).push(r); return acc; }, {});
  const sortedGroups = Object.entries(grouped).sort(([cropA, ratesA], [cropB, ratesB]) => {
    if (sort === 'price') {
      const pa = Math.min(...(ratesA as any[]).map((r: any) => Number(r.price_per_kg) || 0));
      const pb = Math.min(...(ratesB as any[]).map((r: any) => Number(r.price_per_kg) || 0));
      return order === 'asc' ? pa - pb : pb - pa;
    }
    return order === 'asc' ? cropA.localeCompare(cropB) : cropB.localeCompare(cropA);
  });

  if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600 space-y-3">
        <p className="font-semibold">Failed to load market rates. Please try again.</p>
        <button type="button" onClick={() => refetch()} className="btn-primary text-sm">Retry</button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div><h1 className="page-title">{t('market_rates')}</h1><p className="page-subtitle">{t("manage_rates_desc")}</p></div>
        {user?.role === 'super_admin' && (
          <button onClick={openAdd} className="btn-primary flex items-center gap-2"><Plus size={16} />{t("set_rate")}</button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => { setSearch(e.target.value); resetPage(); }} placeholder={t("search_crop_type")} className="input-field pl-10" />
        </div>
        <select
          aria-label="Sort market rates"
          value={`${sort}:${order}`}
          onChange={e => {
            const [s, o] = e.target.value.split(':');
            setSortOrder(s, o as 'asc' | 'desc');
          }}
          className="input-field w-full sm:w-44 py-2 text-xs flex-shrink-0"
        >
          <option value="crop:asc">{t('sort_crop_az', 'Sort: Crop (A-Z)')}</option>
          <option value="crop:desc">{t('sort_crop_za', 'Sort: Crop (Z-A)')}</option>
          <option value="price:asc">{t('sort_price_low_high', 'Sort: Price (Low-High)')}</option>
          <option value="price:desc">{t('sort_price_high_low', 'Sort: Price (High-Low)')}</option>
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {loading ? <GridSkeleton count={6} />
          : sortedGroups.length === 0 ? (
            <div className="col-span-full text-center py-10 text-gray-400 space-y-2">
              <p>{t("no_rates_configured")}</p>
              {search && (
                <button type="button" onClick={() => { setSearch(''); resetPage(); }} className="text-xs font-semibold text-primary-600 hover:underline">
                  Clear search
                </button>
              )}
            </div>
          )
            : paginateArray(sortedGroups, page, pageSize).items.map(([crop, cropRates]: [string, any]) => (
              <div key={crop} className="glass-card overflow-hidden">
                <div className="p-4 bg-gradient-to-r from-primary-50 to-white border-b border-gray-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center text-lg shrink-0">🌾</div>
                    <h3 className="font-bold text-gray-800 text-lg truncate">{localizeApiValue(t, crop, i18n.language)}</h3>
                  </div>
                  {user?.role === 'super_admin' && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Tooltip content={`Edit ${crop} grades (A, B, C)`} position="top">
                        <button
                          type="button"
                          onClick={() => openEditCrop(crop, cropRates)}
                          aria-label={`Edit ${crop} market rates`}
                          className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-500 hover:text-primary-600 hover:border-primary-200 shadow-sm transition-all"
                        >
                          <Edit size={15} />
                        </button>
                      </Tooltip>
                      <Tooltip content={`Delete ${crop} market rates`} position="top">
                        <button
                          type="button"
                          onClick={() => setDeleteTargetCrop(crop)}
                          aria-label={`Delete ${crop} market rates`}
                          className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-500 hover:text-red-600 hover:border-red-200 shadow-sm transition-all"
                        >
                          <Trash2 size={15} />
                        </button>
                      </Tooltip>
                    </div>
                  )}
                </div>
                <div className="p-4 space-y-3">
                  {(cropRates as any[]).sort((a: any, b: any) => a.grade?.localeCompare(b.grade)).map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between p-3 rounded-xl border border-gray-100 bg-gray-50/50 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className={`badge ${r.grade === 'A' ? 'badge-green' : r.grade === 'B' ? 'badge-yellow' : 'badge-gray'}`}>{t('grade')} {r.grade}</span>
                      </div>
                      <span className="font-bold text-gray-800">₹{r.price_per_kg}<span className="text-xs text-gray-500 font-normal">/kg</span></span>
                    </div>
                  ))}
                </div>
              </div>
            ))
        }
      </div>

      {!loading && (() => {
        const { pagination } = paginateArray(sortedGroups, page, pageSize);
        return (
          <div className="mt-6 glass-card overflow-hidden">
            <PaginationBar
              page={pagination.page}
              pageSize={pagination.page_size}
              total={pagination.total}
              totalPages={pagination.total_pages}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[6, 9, 18, 36]}
            />
          </div>
        );
      })()}

      {showModal && (
        <div className="modal-overlay" {...modalDialog.overlayProps}>
          <div className="modal-content" {...modalDialog.contentProps}>
            <div className="modal-header">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center"><TrendingUp size={20} className="text-primary-600" /></div>
                <div><h3 className="font-bold text-gray-800">{editingCrop ? `${t('edit_rate', 'Edit Rate')} — ${editingCrop}` : t('set_new_rate', 'Set New Rate')}</h3></div>
              </div>
              <button type="button" onClick={() => setShowModal(false)} aria-label="Close market rate modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form id="market-rate-form" onSubmit={handleSubmit} noValidate className="modal-body space-y-4">
              <div>
                <label className="label">{t("crop_type")} *</label>
                {editingCrop ? (
                  <input type="text" value={editingCrop} disabled className="input-field bg-gray-100 text-gray-700" />
                ) : (
                  <>
                    <SearchableSelect
                      ariaLabel="Select Crop Type"
                      value={form.crop_type}
                      placeholder="-- Select or enter crop --"
                      emptyOptionLabel="-- Empty / Clear --"
                      searchPlaceholder="Search farmer & market crops..."
                      allowCustom
                      customPlaceholder="Type custom crop name & press Enter..."
                      hasError={Boolean(rateErrors.crop_type)}
                      options={allCropOptions.map((c) => ({ value: c, label: c }))}
                      onChange={(val) => {
                        setForm(f => ({ ...f, crop_type: val }));
                        setCustomCrop('');
                        if (rateErrors.crop_type) setRateErrors(prev => ({ ...prev, crop_type: null }));
                      }}
                    />
                    <FieldError error={rateErrors.crop_type} />
                  </>
                )}
              </div>
              <div className="space-y-3">
                <label className="label">{t("price_per_kg")} (All 3 Grades Required) *</label>
                {GRADES.map(g => (
                  <div key={g}>
                    <div className="flex items-center gap-3">
                      <span className={`w-20 text-center text-xs font-bold px-2 py-1.5 rounded-full ${g === 'A' ? 'bg-green-100 text-green-700' : g === 'B' ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-600'}`}>{t('grade')} {g} *</span>
                      <input
                        type="number"
                        value={bulkPrices[g]}
                        onChange={e => { setBulkPrices(p => ({ ...p, [g]: e.target.value })); setRateErrors(prev => ({ ...prev, [g]: null, bulk: null })); }}
                        onBlur={() => {
                          const val = (bulkPrices[g] ?? '').trim();
                          setRateErrors(prev => ({
                            ...prev,
                            [g]: !val ? `Grade ${g} price is required` : validators.positiveNumber(val, null, `Grade ${g} price`),
                          }));
                        }}
                        placeholder="₹ per kg"
                        className={`input-field flex-1 ${rateErrors[g] ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                        step="0.5"
                        min="0.5"
                        required
                      />
                    </div>
                    <FieldError error={rateErrors[g]} />
                  </div>
                ))}
                <FieldError error={rateErrors.bulk} />
              </div>
            </form>
            <div className="modal-footer">
              <button type="button" onClick={() => setShowModal(false)} className="btn-ghost">{t("cancel")}</button>
              <button type="submit" form="market-rate-form" disabled={saving} className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle size={16} />}{saving ? t('saving') : t('save_rate')}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteTargetCrop}
        title="Delete Crop Market Rates"
        description={`Delete all Grade A, B, and C market rates for "${deleteTargetCrop}"?`}
        confirmLabel="Delete Rates"
        variant="danger"
        isLoading={deleting}
        onConfirm={handleDeleteCrop}
        onCancel={() => { if (!deleting) setDeleteTargetCrop(null); }}
      />
    </div>
  );
}
