'use client';

import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import storageService from '@/services/storageService';
import { useAuth } from '@/context/AuthContext';
import { CACHE_TIMES } from '@/lib/queryConfig';
import { Package, Plus, X, CheckCircle, Edit, Search, Trash2, ImagePlus } from 'lucide-react';
import toast from 'react-hot-toast';
import validators from '@/utils/validators';
import FieldError from '@/components/shared/FieldError';
import { ConfirmDialog, ListSkeleton, PaginationBar, SortableTh, TableSkeleton, Tooltip } from '@/components/ui';
import { usePagination, paginateArray, sortArray } from '@/hooks/usePagination';

export default function SeedsInventoryView() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'name', 'asc');
  const defaultForm = { id: null as string | null, name: '', variety: '', price_per_kg: '', stock_kg: '', description: '', image_url: '', warehouse_ids: [] as (string | number)[], is_active: 1 };
  const [form, setForm] = useState(defaultForm);
  const [initialForm, setInitialForm] = useState(defaultForm);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | null>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) setShowModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showModal, saving]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Please select an image file');
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be under 5MB');
    setUploadingImage(true);
    try {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const result = ev.target?.result as string;
          const { url } = await storageService.uploadBase64(result, 'seed');
          setForm(f => ({ ...f, image_url: url }));
        } catch {
          toast.error('Image upload failed');
        } finally {
          setUploadingImage(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setUploadingImage(false);
    }
  };

  const { data: seedsData, isLoading: loading, isError, refetch } = useQuery<any>({
    queryKey: ['admin-seeds'],
    queryFn: () => adminService.getSeeds(),
    ...CACHE_TIMES.LONG
  });
  const seeds = Array.isArray(seedsData) ? seedsData : (seedsData?.seeds || []);

  const { data: warehousesData } = useQuery<any>({
    queryKey: ['admin-warehouses-list'],
    queryFn: () => adminService.getWarehouses(),
    ...CACHE_TIMES.LONG
  });
  const warehouses = Array.isArray(warehousesData) ? warehousesData : (warehousesData?.warehouses || []);

  const openAdd = () => { setForm(defaultForm); setInitialForm(defaultForm); setFieldErrors({}); setShowModal(true); };
  const openEdit = (s: any) => {
    const editState = {
      ...s,
      stock_kg: s.stock_kg ? parseFloat(s.stock_kg) / 100 : 0,
      is_active: s.is_active ? 1 : 0,
      warehouse_ids: (s.warehouses || []).map((w: any) => w.id)
    };
    setForm(editState);
    setInitialForm(editState);
    setFieldErrors({});
    setShowModal(true);
  };

  const isUnchanged = !!form.id && JSON.stringify(form) === JSON.stringify(initialForm);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminService.deleteSeed(deleteTarget.id);
      toast.success(t('seed_deleted', 'Seed deleted successfully'));
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-seeds'] });
      queryClient.invalidateQueries({ queryKey: ['public-seeds'] });
    } catch (err: any) {
      toast.error(err.message || t('delete_failed', 'Delete failed'));
    } finally {
      setDeleting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = (form.name || '').trim();
    const price = parseFloat(form.price_per_kg as any);
    const stockQtl = parseFloat(form.stock_kg as any);
    const nameErr = validators.seedName(trimmedName);
    const priceErr = validators.positiveNumber(form.price_per_kg, null, 'Price per kg');
    const stockErr = isNaN(stockQtl) || stockQtl < 0 ? 'Stock quantity must be 0 or greater' : null;
    setFieldErrors({ name: nameErr, price_per_kg: priceErr, stock_kg: stockErr });
    if (nameErr || priceErr || stockErr) {
      toast.error(nameErr || priceErr || stockErr || 'Please fix form errors');
      return;
    }
    setSaving(true);
    try {
      const stockKgValue = stockQtl * 100;
      const seedPayload = {
        name: trimmedName,
        variety: form.variety || null,
        price_per_kg: parseFloat(form.price_per_kg as any),
        stock_kg: stockKgValue,
        description: form.description || null,
        image_url: form.image_url || null,
        warehouse_ids: form.warehouse_ids || [],
        is_active: Boolean(form.is_active)
      };
      if (form.id) {
        await adminService.updateSeed(form.id, seedPayload);
      } else {
        await adminService.createSeed(seedPayload);
      }

      toast.success(form.id ? t('seed_updated') : t('seed_added'));
      setShowModal(false);
      queryClient.invalidateQueries({ queryKey: ['admin-seeds'] });
      queryClient.invalidateQueries({ queryKey: ['admin-warehouses-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-warehouses'] });
      queryClient.invalidateQueries({ queryKey: ['report-warehouses'] });
      queryClient.invalidateQueries({ queryKey: ['public-seeds'] });
    } catch (err: any) {
      toast.error(err.message || t('save_failed'));
    } finally {
      setSaving(false);
    }
  };

  const canManageSeeds = user?.role === 'super_admin' || user?.role === 'admin';
  const filtered = seeds.filter((s: any) => s.name?.toLowerCase().includes(search.toLowerCase()) || (s.variety || '').toLowerCase().includes(search.toLowerCase()));
  const sortedSeeds = sortArray(filtered, sort, order);

  if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600 space-y-3">
        <p className="font-semibold">Failed to load seeds inventory. Please try again.</p>
        <button type="button" onClick={() => refetch()} className="btn-primary text-sm">Retry</button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div><h1 className="page-title">{t('seeds_inventory')}</h1><p className="page-subtitle">{t("seeds_inventory_desc")}</p></div>
        {canManageSeeds && (
          <button onClick={openAdd} className="btn-primary flex items-center gap-2"><Plus size={16} />{t("add_seed")}</button>
        )}
      </div>

      <div className="relative mb-6">
        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
        <input value={search} onChange={e => { setSearch(e.target.value); resetPage(); }} placeholder={t("search_seeds")} className="input-field pl-10" />
      </div>

      <div className="glass-card overflow-hidden">
        {/* Mobile cards */}
        <div className="sm:hidden divide-y divide-gray-100">
          {loading
            ? <ListSkeleton rows={4} />
            : sortedSeeds.length === 0
              ? (
                <div className="text-center py-10 text-gray-400 text-sm space-y-2">
                  <p>{t('no_seeds_found')}</p>
                  {search && (
                    <button type="button" onClick={() => { setSearch(''); resetPage(); }} className="text-xs font-semibold text-primary-600 hover:underline">
                      Clear search
                    </button>
                  )}
                </div>
              )
              : paginateArray(sortedSeeds, page, pageSize).items.map((s: any) => (
                <div key={s.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-gray-800">{s.name}</p>
                      <p className="text-xs text-gray-500">{s.variety || '-'}</p>
                    </div>
                    <span className={`badge ${s.is_active ? 'badge-green' : 'badge-gray'}`}>{s.is_active ? t('active') : t('inactive')}</span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
                    <span className="font-bold text-agro-green">₹{s.price_per_kg}/kg</span>
                    <span className={s.stock_kg < 500 ? 'text-red-500 font-bold' : ''}>{(s.stock_kg / 100).toLocaleString('en-IN')} Qtl stock</span>
                    {s.stock_kg < 500 && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded uppercase">{t('low')}</span>}
                    <span className="text-amber-600 font-semibold">{((s.on_hold_kg || 0) / 100).toLocaleString('en-IN')} Qtl on hold</span>
                  </div>
                  {s.warehouses && s.warehouses.length > 0 && (
                    <div className="flex flex-wrap gap-1">{s.warehouses.map((w: any) => <span key={w.id} className="badge-blue text-[10px]">{w.name}</span>)}</div>
                  )}
                  {canManageSeeds && (
                    <div className="flex gap-1.5 pt-1">
                      <button onClick={() => openEdit(s)} aria-label={`Edit ${s.name}`} className="p-1.5 rounded-lg bg-blue-50 text-blue-500 hover:bg-blue-100" title={t('edit')}><Edit size={14} /></button>
                      <button onClick={() => setDeleteTarget(s)} aria-label={`Delete ${s.name}`} className="p-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100" title={t('delete', 'Delete')}><Trash2 size={14} /></button>
                    </div>
                  )}
                </div>
              ))
          }
        </div>
        {/* Desktop table */}
        <div className="hidden sm:block table-container">
          <table className="data-table">
            <thead><tr>
              <SortableTh label={t("seed_name")} column="name" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <th>{t("variety")}</th>
              <SortableTh label={t("price_per_kg")} column="price_per_kg" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <SortableTh label={t("stock_qtl", "Stock (Quintals)")} column="stock_kg" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <SortableTh label={t("on_hold", "On Hold")} column="on_hold_kg" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <th>{t("warehouse", "Warehouse")}</th>
              <SortableTh label={t("status")} column="is_active" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              {canManageSeeds && <th>{t("actions")}</th>}
            </tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={canManageSeeds ? 8 : 7} className="p-0"><TableSkeleton rows={5} /></td></tr>
                : sortedSeeds.length === 0 ? (
                  <tr>
                    <td colSpan={canManageSeeds ? 8 : 7} className="text-center py-10 text-gray-400">
                      <p>{t("no_seeds_found")}</p>
                      {search && (
                        <button type="button" onClick={() => { setSearch(''); resetPage(); }} className="mt-2 text-xs font-semibold text-primary-600 hover:underline">
                          Clear search
                        </button>
                      )}
                    </td>
                  </tr>
                )
                  : paginateArray(sortedSeeds, page, pageSize).items.map((s: any) => (
                    <tr key={s.id}>
                      <td className="font-semibold text-gray-800">{s.name}</td>
                      <td>{s.variety || '-'}</td>
                      <td className="font-bold text-agro-green">₹{s.price_per_kg}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <span className={s.stock_kg < 500 ? 'text-red-500 font-bold' : ''}>{(s.stock_kg / 100).toLocaleString('en-IN')}</span>
                          {s.stock_kg < 500 && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded uppercase">{t("low")}</span>}
                        </div>
                      </td>
                      <td>
                        <span className="font-semibold text-amber-600">{((s.on_hold_kg || 0) / 100).toLocaleString('en-IN')} Qtl</span>
                      </td>
                      <td>{s.warehouses && s.warehouses.length > 0
                        ? <div className="flex flex-wrap gap-1">{s.warehouses.map((w: any) => <span key={w.id} className="badge-blue text-[10px]">{w.name}</span>)}</div>
                        : <span className="text-xs text-gray-400 italic">{t('unassigned', 'Unassigned')}</span>}
                      </td>
                      <td><span className={`badge ${s.is_active ? 'badge-green' : 'badge-gray'}`}>{s.is_active ? t('active') : t('inactive')}</span></td>
                      {canManageSeeds && (
                        <td>
                          <div className="flex items-center gap-1.5">
                            <Tooltip content={t('edit', 'Edit seed')} position="top">
                              <button onClick={() => openEdit(s)} aria-label={`Edit ${s.name}`} className="p-1.5 rounded-lg bg-blue-50 text-blue-500 hover:bg-blue-100"><Edit size={14} /></button>
                            </Tooltip>
                            <Tooltip content={t('delete', 'Delete seed')} position="top">
                              <button onClick={() => setDeleteTarget(s)} aria-label={`Delete ${s.name}`} className="p-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100"><Trash2 size={14} /></button>
                            </Tooltip>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
              }
            </tbody>
          </table>
        </div>
        {(() => {
          const { pagination } = paginateArray(sortedSeeds, page, pageSize);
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

      {showModal && (
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" onClick={() => !saving && setShowModal(false)}>
          <div role="dialog" aria-modal="true" className="modal-content w-full mx-3 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center"><Package size={20} className="text-primary-600" /></div>
                <div><h3 className="font-bold text-gray-800">{form.id ? t('edit_seed') : t('add_new_seed')}</h3></div>
              </div>
              <button onClick={() => setShowModal(false)} aria-label="Close seed modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form id="seed-form" onSubmit={handleSubmit} noValidate className="modal-body space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">{t("seed_name")} *</label>
                  <input value={form.name} onChange={e => { setForm(f => ({ ...f, name: e.target.value })); setFieldErrors(prev => ({ ...prev, name: null })); }} onBlur={() => setFieldErrors(prev => ({ ...prev, name: validators.seedName((form.name || '').trim()) }))} className={`input-field ${fieldErrors.name ? 'border-red-400 ring-1 ring-red-200' : ''}`} required />
                  <FieldError error={fieldErrors.name} />
                </div>
                <div>
                  <label className="label">{t("variety")}</label>
                  <input value={form.variety} onChange={e => setForm(f => ({ ...f, variety: e.target.value }))} className="input-field" />
                </div>
                <div>
                  <label className="label">
                    Price/kg (₹) *
                  </label>
                  <input
                    type="number"
                    value={form.price_per_kg}
                    onChange={e => { setForm(f => ({ ...f, price_per_kg: e.target.value })); setFieldErrors(prev => ({ ...prev, price_per_kg: null })); }}
                    onBlur={() => setFieldErrors(prev => ({ ...prev, price_per_kg: validators.positiveNumber(form.price_per_kg, null, 'Price per kg') }))}
                    className={`input-field ${fieldErrors.price_per_kg ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    step="0.5"
                    min="1"
                    required
                  />
                  <FieldError error={fieldErrors.price_per_kg} />
                </div>
                <div>
                  <label className="label">{t("stock_qtl", "Stock (Quintals)")} *</label>
                  <input type="number" value={form.stock_kg} onChange={e => { setForm(f => ({ ...f, stock_kg: e.target.value })); setFieldErrors(prev => ({ ...prev, stock_kg: null })); }} onBlur={() => { const s = parseFloat(form.stock_kg as any); setFieldErrors(prev => ({ ...prev, stock_kg: isNaN(s) || s < 0 ? 'Stock quantity must be 0 or greater' : null })); }} className={`input-field ${fieldErrors.stock_kg ? 'border-red-400 ring-1 ring-red-200' : ''}`} step="0.1" min="0" required />
                  <FieldError error={fieldErrors.stock_kg} />
                </div>
                <div>
                  <label className="label">{t("warehouse", "Warehouse")}</label>
                  <div className="border border-gray-200 rounded-xl p-3 max-h-36 overflow-y-auto space-y-2">
                    {warehouses.length === 0
                      ? <p className="text-xs text-gray-400">{t('no_warehouses', 'No warehouses available')}</p>
                      : warehouses.map((w: any) => (
                        <label key={w.id} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.warehouse_ids.includes(w.id)}
                            onChange={e => setForm(f => ({
                              ...f,
                              warehouse_ids: e.target.checked
                                ? [...f.warehouse_ids, w.id]
                                : f.warehouse_ids.filter(id => id !== w.id)
                            }))}
                            className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                          />
                          <span className="text-sm text-gray-700">{w.name}</span>
                        </label>
                      ))
                    }
                  </div>
                  <p className="text-xs text-gray-400 mt-1">{t('seed_warehouse_hint', 'Where this seed batch is physically stocked.')}</p>
                </div>
              </div>
              <div>
                <label className="label">Seed Image</label>
                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                {form.image_url ? (
                  <div className="relative">
                    <img src={form.image_url} alt="preview" loading="lazy" decoding="async" className="h-24 w-full object-cover rounded-xl border border-gray-200" />
                    <button type="button" onClick={() => { setForm(f => ({ ...f, image_url: '' })); if (fileInputRef.current) fileInputRef.current.value = ''; }} className="absolute top-1 right-1 bg-white rounded-full p-0.5 shadow border border-gray-200"><X size={14} /></button>
                  </div>
                ) : (
                  <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploadingImage}
                    className="w-full h-24 border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center gap-1 text-gray-400 hover:border-primary-400 hover:text-primary-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                    {uploadingImage ? <span className="w-5 h-5 border-2 border-primary-300 border-t-primary-600 rounded-full animate-spin" /> : <><ImagePlus size={20} /><span className="text-xs">Click to upload image</span></>}
                  </button>
                )}
              </div>
              <div>
                <label className="label">{t("description")}</label>
                <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="input-field min-h-[80px]" />
              </div>
              <label className="flex items-center gap-2 mt-2">
                <input type="checkbox" checked={Boolean(form.is_active)} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked ? 1 : 0 }))} className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500" />
                <span className="text-sm text-gray-700">{t("active_visible_to_farmers")}</span>
              </label>
            </form>
            <div className="modal-footer">
              <button onClick={() => setShowModal(false)} className="btn-ghost">{t("cancel")}</button>
              <button type="submit" form="seed-form" disabled={saving || uploadingImage || isUnchanged} className="btn-primary flex items-center gap-2">
                {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle size={16} />}
                {saving ? t('saving') : t('save_seed')}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete Seed Variety"
        description="Permanently delete this seed listing? Farmers will no longer see or order this variety."
        confirmLabel={deleteTarget ? `Delete "${deleteTarget.name}"` : 'Delete Seed'}
        variant="danger"
        isLoading={deleting}
        previewItems={
          deleteTarget
            ? [
                { label: 'Seed', value: deleteTarget.name || '-' },
                { label: 'Variety', value: deleteTarget.variety || '-' },
                { label: 'Stock', value: `${((deleteTarget.stock_kg || 0) / 100).toLocaleString('en-IN')} Qtl` },
              ]
            : undefined
        }
        onConfirm={handleDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
