'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import marketService from '@/services/marketService';
import { CACHE_TIMES } from '@/lib/queryConfig';
import { TrendingUp, Plus, X, CheckCircle, Edit, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import validators from '@/utils/validators';
import FieldError from '@/components/shared/FieldError';
import { GridSkeleton, PaginationBar, Tooltip } from '@/components/ui';
import { usePagination, paginateArray } from '@/hooks/usePagination';

const CROP_TYPES = ['Rice', 'Wheat', 'Maize', 'Cotton', 'Groundnut', 'Sugarcane', 'Turmeric', 'Chili'];
const GRADES = ['A', 'B', 'C'] as const;

export default function MarketRatesView() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, setSortOrder } = usePagination(9, 'crop', 'asc');
  const [form, setForm] = useState({ id: null as string | null, crop_type: 'Rice', grade: 'A', price_per_kg: '' });
  const [bulkPrices, setBulkPrices] = useState({ A: '', B: '', C: '' });
  const [rateErrors, setRateErrors] = useState<Record<string, string | null>>({});

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) setShowModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showModal, saving]);

  const { data: rates = [], isLoading: loading, isError, refetch } = useQuery<any[]>({
    queryKey: ['admin-market-rates'],
    queryFn: () => marketService.getRates(),
    ...CACHE_TIMES.LONG
  });

  const openAdd = () => { setForm({ id: null, crop_type: 'Rice', grade: 'A', price_per_kg: '' }); setBulkPrices({ A: '', B: '', C: '' }); setRateErrors({}); setShowModal(true); };
  const openEdit = (r: any) => { setForm({ ...r }); setRateErrors({}); setShowModal(true); };

  const today = new Date().toISOString().split('T')[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.id) {
      const priceErr = validators.positiveNumber(form.price_per_kg, null, 'Price per kg');
      setRateErrors({ price_per_kg: priceErr });
      if (priceErr) { toast.error(priceErr); return; }
    } else {
      const entries = GRADES.filter(g => bulkPrices[g] !== '');
      if (!entries.length) {
        setRateErrors({ bulk: 'Enter at least one grade price' });
        toast.error('Enter at least one grade price');
        return;
      }
      const nextErrors: Record<string, string | null> = {};
      for (const g of entries) {
        const err = validators.positiveNumber(bulkPrices[g], null, `Grade ${g} price`);
        if (err) nextErrors[g] = err;
      }
      setRateErrors(nextErrors);
      const firstErr = Object.values(nextErrors).find(Boolean);
      if (firstErr) { toast.error(firstErr); return; }
    }
    setSaving(true);
    try {
      if (form.id) {
        await marketService.updateRate(form.id, { crop_type: form.crop_type, grade: form.grade, price_per_kg: parseFloat(form.price_per_kg), effective_date: today });
        toast.success(t('rate_updated'));
      } else {
        const entries = GRADES.filter(g => bulkPrices[g] !== '');
        await marketService.setRatesBulk(
          entries.map(g => ({
            crop_type: form.crop_type,
            grade: g,
            price_per_kg: parseFloat(bulkPrices[g]),
            effective_date: today,
          }))
        );
        toast.success(t('rate_added'));
      }
      setShowModal(false);
      queryClient.invalidateQueries({ queryKey: ['admin-market-rates'] });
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
          <option value="crop:asc">Sort: Crop (A-Z)</option>
          <option value="crop:desc">Sort: Crop (Z-A)</option>
          <option value="price:asc">Sort: Price (Low-High)</option>
          <option value="price:desc">Sort: Price (High-Low)</option>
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
                <div className="p-4 bg-gradient-to-r from-primary-50 to-white border-b border-gray-100 flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center text-lg">🌾</div>
                  <h3 className="font-bold text-gray-800 text-lg">{crop}</h3>
                </div>
                <div className="p-4 space-y-3">
                  {(cropRates as any[]).sort((a: any, b: any) => a.grade?.localeCompare(b.grade)).map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between p-3 rounded-xl border border-gray-100 bg-gray-50/50 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className={`badge ${r.grade === 'A' ? 'badge-green' : r.grade === 'B' ? 'badge-yellow' : 'badge-gray'}`}>{t('grade')} {r.grade}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-bold text-gray-800">₹{r.price_per_kg}<span className="text-xs text-gray-500 font-normal">/kg</span></span>
                        {user?.role === 'super_admin' && (
                          <div className="flex items-center gap-1">
                            <Tooltip content={t('edit_rate', 'Edit rate')} position="top">
                              <button type="button" onClick={() => openEdit(r)} aria-label={`Edit ${crop} Grade ${r.grade} rate`} className="p-1.5 rounded bg-white border border-gray-200 text-gray-500 hover:text-primary-600 hover:border-primary-200 shadow-sm transition-all"><Edit size={14} /></button>
                            </Tooltip>
                          </div>
                        )}
                      </div>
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
        <div className="modal-overlay" onClick={() => !saving && setShowModal(false)}>
          <div role="dialog" aria-modal="true" className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center"><TrendingUp size={20} className="text-primary-600" /></div>
                <div><h3 className="font-bold text-gray-800">{form.id ? t('edit_rate') : t('set_new_rate')}</h3></div>
              </div>
              <button type="button" onClick={() => setShowModal(false)} aria-label="Close market rate modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form id="market-rate-form" onSubmit={handleSubmit} noValidate className="modal-body space-y-4">
              <div>
                <label className="label">{t("crop_type")} *</label>
                <select value={form.crop_type} onChange={e => setForm(f => ({ ...f, crop_type: e.target.value }))} className="input-field" disabled={!!form.id}>
                  {CROP_TYPES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              {form.id ? (
                <div>
                  <label className="label">{t("price_per_kg")} ({t('grade')} {form.grade}) *</label>
                  <input
                    type="number"
                    value={form.price_per_kg}
                    onChange={e => { setForm(f => ({ ...f, price_per_kg: e.target.value })); setRateErrors(prev => ({ ...prev, price_per_kg: null })); }}
                    onBlur={() => setRateErrors(prev => ({ ...prev, price_per_kg: validators.positiveNumber(form.price_per_kg, null, 'Price per kg') }))}
                    className={`input-field ${rateErrors.price_per_kg ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    step="0.5"
                    min="0.5"
                    required
                  />
                  <FieldError error={rateErrors.price_per_kg} />
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="label">{t("price_per_kg")} *</label>
                  {GRADES.map(g => (
                    <div key={g}>
                      <div className="flex items-center gap-3">
                        <span className={`w-16 text-center text-xs font-bold px-2 py-1 rounded-full ${g === 'A' ? 'bg-green-100 text-green-700' : g === 'B' ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-600'}`}>{t('grade')} {g}</span>
                        <input
                          type="number"
                          value={bulkPrices[g]}
                          onChange={e => { setBulkPrices(p => ({ ...p, [g]: e.target.value })); setRateErrors(prev => ({ ...prev, [g]: null, bulk: null })); }}
                          onBlur={() => {
                            if (bulkPrices[g] !== '') {
                              setRateErrors(prev => ({ ...prev, [g]: validators.positiveNumber(bulkPrices[g], null, `Grade ${g} price`) }));
                            }
                          }}
                          placeholder="₹ per kg"
                          className={`input-field flex-1 ${rateErrors[g] ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                          step="0.5"
                          min="0.5"
                        />
                      </div>
                      <FieldError error={rateErrors[g]} />
                    </div>
                  ))}
                  <FieldError error={rateErrors.bulk} />
                </div>
              )}
            </form>
            <div className="modal-footer">
              <button onClick={() => setShowModal(false)} className="btn-ghost">{t("cancel")}</button>
              <button type="submit" form="market-rate-form" disabled={saving || (form.id ? !form.price_per_kg : !bulkPrices.A && !bulkPrices.B && !bulkPrices.C)} className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle size={16} />}{saving ? t('saving') : t('save_rate')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
