'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import storageService from '@/services/storageService';
import { useAuth } from '@/context/AuthContext';
import { CACHE_TIMES } from '@/lib/queryConfig';
import { Package, Plus, X, CheckCircle, Edit, Search, Trash2, ImagePlus, Camera, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import validators from '@/utils/validators';
import FieldError from '@/components/shared/FieldError';
import { ConfirmDialog, ListSkeleton, PaginationBar, SortableTh, TableSkeleton, Tooltip, useModalDialog } from '@/components/ui';
import { usePagination, paginateArray, sortArray } from '@/hooks/usePagination';

const SEED_GRADES = ['A', 'B', 'C'] as const;
const CROP_OPTIONS = ['Rice', 'Wheat', 'Maize', 'Cotton', 'Groundnut', 'Sugarcane', 'Turmeric', 'Chili', 'Pulses', 'Oilseeds'];

type GradeKey = (typeof SEED_GRADES)[number];
type SeedFormState = {
  id: string | null;
  name: string;
  crop_type: string;
  variety: string;
  price_per_kg: string;
  stock_kg: string;
  description: string;
  image_url: string;
  warehouse_ids: (string | number)[];
  is_active: number;
  grades: Record<GradeKey, { enabled: boolean; price: string }>;
};

const createDefaultForm = (): SeedFormState => ({
  id: null,
  name: '',
  crop_type: '',
  variety: '',
  price_per_kg: '',
  stock_kg: '',
  description: '',
  image_url: '',
  warehouse_ids: [],
  is_active: 1,
  grades: {
    A: { enabled: false, price: '' },
    B: { enabled: false, price: '' },
    C: { enabled: false, price: '' },
  },
});

function SeedThumb({ src, name }: { src?: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className="w-10 h-10 rounded-lg bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-600 shrink-0">
        <Package size={16} />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      decoding="async"
      onError={() => setBroken(true)}
      className="w-10 h-10 rounded-lg object-cover border border-gray-200 shrink-0 bg-gray-50"
    />
  );
}

export default function SeedsInventoryView() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'name', 'asc');
  const [form, setForm] = useState<SeedFormState>(createDefaultForm);
  const [initialForm, setInitialForm] = useState<SeedFormState>(createDefaultForm);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | null>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
    setCameraBusy(false);
  }, []);

  const closeSeedModal = useCallback(() => {
    if (saving) return;
    stopCamera();
    setShowModal(false);
  }, [saving, stopCamera]);

  const { overlayProps, contentProps } = useModalDialog(showModal, closeSeedModal, saving);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!cameraOpen || !videoRef.current || !streamRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    videoRef.current.play().catch(() => {});
  }, [cameraOpen]);

  const uploadDataUrl = async (dataUrl: string) => {
    setLocalPreview(dataUrl);
    setPreviewError(false);
    setUploadError(null);
    setUploadingImage(true);
    try {
      const { url } = await storageService.uploadBase64(dataUrl, 'seed');
      if (!url) {
        throw new Error('Upload succeeded without a public preview URL');
      }
      setForm((f) => ({ ...f, image_url: url }));
      toast.success('Seed image ready');
    } catch (err: any) {
      const msg = err?.message || 'Image upload failed';
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setUploadingImage(false);
    }
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) return toast.error('Please select an image file');
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be under 5MB');
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const result = ev.target?.result as string;
      if (result) {
        await uploadDataUrl(result);
      }
    };
    reader.onerror = () => {
      toast.error('Unable to read image file');
    };
    reader.readAsDataURL(file);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
  };

  const handleOpenCamera = async () => {
    if (uploadingImage || cameraBusy) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }
    setCameraBusy(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
    } catch {
      toast('Live camera unavailable — using camera file capture.', { icon: '📷' });
      cameraInputRef.current?.click();
    } finally {
      setCameraBusy(false);
    }
  };

  const handleCaptureLivePhoto = async () => {
    const video = videoRef.current;
    if (!video) return;
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      toast.error('Failed to capture photo frame');
      return;
    }
    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    stopCamera();
    await uploadDataUrl(dataUrl);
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

  const openAdd = () => {
    const fresh = createDefaultForm();
    setForm(fresh);
    setInitialForm(fresh);
    setLocalPreview(null);
    setPreviewError(false);
    setUploadError(null);
    stopCamera();
    setFieldErrors({});
    setShowModal(true);
  };

  const openEdit = (s: any) => {
    const editState: SeedFormState = {
      id: s.id,
      name: s.name || '',
      crop_type: s.crop_type || '',
      variety: s.variety || '',
      price_per_kg: s.price_per_kg !== undefined && s.price_per_kg !== null ? String(s.price_per_kg) : '',
      stock_kg: s.stock_kg ? String(parseFloat(s.stock_kg) / 100) : '0',
      description: s.description || '',
      image_url: s.image_url || '',
      warehouse_ids: (s.warehouses || []).map((w: any) => w.id),
      is_active: s.is_active ? 1 : 0,
      grades: {
        A: { enabled: s.price_grade_a != null, price: s.price_grade_a != null ? String(s.price_grade_a) : '' },
        B: { enabled: s.price_grade_b != null, price: s.price_grade_b != null ? String(s.price_grade_b) : '' },
        C: { enabled: s.price_grade_c != null, price: s.price_grade_c != null ? String(s.price_grade_c) : '' },
      },
    };
    setForm(editState);
    setInitialForm(editState);
    setLocalPreview(s.image_url || null);
    setPreviewError(false);
    setUploadError(null);
    stopCamera();
    setFieldErrors({});
    setShowModal(true);
  };

  const isUnchanged = !!form.id && JSON.stringify(form) === JSON.stringify(initialForm);

  const toggleGrade = (grade: GradeKey, checked: boolean) => {
    setForm((f) => ({
      ...f,
      grades: {
        ...f.grades,
        [grade]: {
          enabled: checked,
          price: checked ? (f.grades[grade].price || f.price_per_kg || '') : '',
        },
      },
    }));
    if (!checked) {
      setFieldErrors((prev) => ({ ...prev, [`grade_${grade}`]: null }));
    }
  };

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
    const stockQtl = parseFloat(form.stock_kg as any);
    const nameErr = validators.seedName(trimmedName);
    const priceErr = validators.positiveNumber(form.price_per_kg, null, 'Price per kg');
    const stockErr = isNaN(stockQtl) || stockQtl < 0 ? 'Stock quantity must be 0 or greater' : null;
    const gradeErrors: Record<string, string | null> = {};
    for (const g of SEED_GRADES) {
      if (form.grades[g].enabled) {
        gradeErrors[`grade_${g}`] = validators.positiveNumber(form.grades[g].price, null, `Grade ${g} price`);
      } else {
        gradeErrors[`grade_${g}`] = null;
      }
    }
    const nextErrors = { name: nameErr, price_per_kg: priceErr, stock_kg: stockErr, ...gradeErrors };
    setFieldErrors(nextErrors);
    const firstError = Object.values(nextErrors).find(Boolean);
    if (firstError) {
      toast.error(firstError);
      return;
    }
    setSaving(true);
    try {
      const stockKgValue = stockQtl * 100;
      const seedPayload = {
        name: trimmedName,
        crop_type: form.crop_type.trim() || null,
        variety: form.variety || null,
        price_per_kg: parseFloat(form.price_per_kg as any),
        price_grade_a: form.grades.A.enabled ? parseFloat(form.grades.A.price) : null,
        price_grade_b: form.grades.B.enabled ? parseFloat(form.grades.B.price) : null,
        price_grade_c: form.grades.C.enabled ? parseFloat(form.grades.C.price) : null,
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
      stopCamera();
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
  const filtered = seeds.filter((s: any) =>
    s.name?.toLowerCase().includes(search.toLowerCase()) ||
    (s.variety || '').toLowerCase().includes(search.toLowerCase()) ||
    (s.crop_type || '').toLowerCase().includes(search.toLowerCase())
  );
  const sortedSeeds = sortArray(filtered, sort, order);

  const activePreviewSrc = (!previewError && form.image_url) ? form.image_url : localPreview;

  const renderGradeBadges = (s: any) => {
    const entries = [
      { key: 'A', price: s.price_grade_a },
      { key: 'B', price: s.price_grade_b },
      { key: 'C', price: s.price_grade_c },
    ].filter((g) => g.price != null && Number(g.price) > 0);
    if (entries.length === 0) {
      return <span className="text-[11px] text-gray-400">Standard</span>;
    }
    return (
      <div className="flex flex-wrap gap-1">
        {entries.map((g) => (
          <span key={g.key} className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[10px] font-semibold tabular-nums">
            G{g.key}: ₹{g.price}
          </span>
        ))}
      </div>
    );
  };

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
          <button type="button" onClick={openAdd} className="btn-primary flex items-center gap-2"><Plus size={16} />{t("add_seed")}</button>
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
                    <div className="flex items-center gap-3 min-w-0">
                      <SeedThumb src={s.image_url} name={s.name} />
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-800 truncate">{s.name}</p>
                        <p className="text-xs text-gray-500 truncate">{s.variety || '-'}{s.crop_type ? ` · ${s.crop_type}` : ''}</p>
                      </div>
                    </div>
                    <span className={`badge shrink-0 ${s.is_active ? 'badge-green' : 'badge-gray'}`}>{s.is_active ? t('active') : t('inactive')}</span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
                    <span className="font-bold text-agro-green">₹{s.price_per_kg}/kg</span>
                    <span className={s.stock_kg < 500 ? 'text-red-500 font-bold' : ''}>{(s.stock_kg / 100).toLocaleString('en-IN')} Qtl stock</span>
                    {s.stock_kg < 500 && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded uppercase">{t('low')}</span>}
                    <span className="text-amber-600 font-semibold">{((s.on_hold_kg || 0) / 100).toLocaleString('en-IN')} Qtl on hold</span>
                  </div>
                  {renderGradeBadges(s)}
                  {s.warehouses && s.warehouses.length > 0 && (
                    <div className="flex flex-wrap gap-1">{s.warehouses.map((w: any) => <span key={w.id} className="badge-blue text-[10px]">{w.name}</span>)}</div>
                  )}
                  {canManageSeeds && (
                    <div className="flex gap-1.5 pt-1">
                      <button type="button" onClick={() => openEdit(s)} aria-label={`Edit ${s.name}`} className="p-1.5 rounded-lg bg-blue-50 text-blue-500 hover:bg-blue-100" title={t('edit')}><Edit size={14} /></button>
                      <button type="button" onClick={() => setDeleteTarget(s)} aria-label={`Delete ${s.name}`} className="p-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100" title={t('delete', 'Delete')}><Trash2 size={14} /></button>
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
              <th>Grades</th>
              <SortableTh label={t("stock_qtl", "Stock (Quintals)")} column="stock_kg" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <SortableTh label={t("on_hold", "On Hold")} column="on_hold_kg" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <th>{t("warehouse", "Warehouse")}</th>
              <SortableTh label={t("status")} column="is_active" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              {canManageSeeds && <th>{t("actions")}</th>}
            </tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={canManageSeeds ? 9 : 8} className="p-0"><TableSkeleton rows={5} /></td></tr>
                : sortedSeeds.length === 0 ? (
                  <tr>
                    <td colSpan={canManageSeeds ? 9 : 8} className="text-center py-10 text-gray-400">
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
                      <td>
                        <div className="flex items-center gap-3">
                          <SeedThumb src={s.image_url} name={s.name} />
                          <div>
                            <p className="font-semibold text-gray-800">{s.name}</p>
                            {s.crop_type && <p className="text-[11px] text-gray-400">{s.crop_type}</p>}
                          </div>
                        </div>
                      </td>
                      <td>{s.variety || '-'}</td>
                      <td className="font-bold text-agro-green">₹{s.price_per_kg}</td>
                      <td>{renderGradeBadges(s)}</td>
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
                              <button type="button" onClick={() => openEdit(s)} aria-label={`Edit ${s.name}`} className="p-1.5 rounded-lg bg-blue-50 text-blue-500 hover:bg-blue-100"><Edit size={14} /></button>
                            </Tooltip>
                            <Tooltip content={t('delete', 'Delete seed')} position="top">
                              <button type="button" onClick={() => setDeleteTarget(s)} aria-label={`Delete ${s.name}`} className="p-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100"><Trash2 size={14} /></button>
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
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...overlayProps}>
          <div {...contentProps} className="modal-content w-full mx-3 max-h-[90vh] overflow-y-auto focus:outline-none">
            <div className="modal-header">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center"><Package size={20} className="text-primary-600" /></div>
                <div><h3 className="font-bold text-gray-800">{form.id ? t('edit_seed') : t('add_new_seed')}</h3></div>
              </div>
              <button type="button" onClick={closeSeedModal} aria-label="Close seed modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form id="seed-form" onSubmit={handleSubmit} noValidate className="modal-body space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">{t("seed_name")} *</label>
                  <input value={form.name} onChange={e => { setForm(f => ({ ...f, name: e.target.value })); setFieldErrors(prev => ({ ...prev, name: null })); }} onBlur={() => setFieldErrors(prev => ({ ...prev, name: validators.seedName((form.name || '').trim()) }))} className={`input-field ${fieldErrors.name ? 'border-red-400 ring-1 ring-red-200' : ''}`} placeholder="e.g. Sona Masoori BPT-5204" required />
                  <FieldError error={fieldErrors.name} />
                </div>
                <div>
                  <label className="label">{t("variety")}</label>
                  <input value={form.variety} onChange={e => setForm(f => ({ ...f, variety: e.target.value }))} className="input-field" placeholder="e.g. Hybrid / BPT-5204" />
                </div>
                <div>
                  <label className="label">Crop Type</label>
                  <select value={form.crop_type} onChange={e => setForm(f => ({ ...f, crop_type: e.target.value }))} className="input-field">
                    <option value="">-- Optional Crop Category --</option>
                    {CROP_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">
                    Base Price/kg (₹) *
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

              {/* Seed Grades & Grade-wise Pricing */}
              <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="label mb-0">Seed Grades &amp; Grade-Wise Pricing (₹/kg)</label>
                  <span className="text-[11px] text-gray-500">Select grades offered to farmers</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {SEED_GRADES.map((g) => {
                    const gradeState = form.grades[g];
                    const err = fieldErrors[`grade_${g}`];
                    return (
                      <div key={g} className={`rounded-xl border p-2.5 transition-colors ${gradeState.enabled ? 'bg-white border-primary-300 shadow-xs' : 'bg-gray-50 border-gray-200'}`}>
                        <label className="flex items-center gap-2 cursor-pointer mb-2">
                          <input
                            type="checkbox"
                            checked={gradeState.enabled}
                            onChange={(e) => toggleGrade(g, e.target.checked)}
                            className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                          />
                          <span className="text-xs font-bold text-gray-800">Grade {g}</span>
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="1"
                          disabled={!gradeState.enabled}
                          value={gradeState.price}
                          onChange={(e) => {
                            const val = e.target.value;
                            setForm((f) => ({
                              ...f,
                              grades: { ...f.grades, [g]: { ...f.grades[g], price: val } },
                            }));
                            setFieldErrors((prev) => ({ ...prev, [`grade_${g}`]: null }));
                          }}
                          onBlur={() => {
                            if (gradeState.enabled) {
                              setFieldErrors((prev) => ({
                                ...prev,
                                [`grade_${g}`]: validators.positiveNumber(gradeState.price, null, `Grade ${g} price`),
                              }));
                            }
                          }}
                          placeholder={gradeState.enabled ? '₹ / kg' : 'Disabled'}
                          className={`input-field py-1.5 text-xs ${!gradeState.enabled ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : ''} ${err ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                        />
                        <FieldError error={err} />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Seed Image: Upload + Take Live Photo + Live Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="label mb-0">Seed Image</label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingImage || cameraBusy}
                      className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                    >
                      <ImagePlus size={14} /> Upload Image
                    </button>
                    <button
                      type="button"
                      onClick={cameraOpen ? stopCamera : handleOpenCamera}
                      disabled={uploadingImage || cameraBusy}
                      className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-200 inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                    >
                      <Camera size={14} /> {cameraOpen ? 'Close Camera' : 'Take Live Photo'}
                    </button>
                  </div>
                </div>

                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImageUpload} />

                {cameraOpen && (
                  <div className="rounded-xl border border-primary-200 bg-slate-950 p-3 space-y-2.5">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-48 object-cover rounded-lg bg-black"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-300">Position seed sample in frame</span>
                      <div className="flex gap-2">
                        <button type="button" onClick={stopCamera} className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-medium hover:bg-slate-700">
                          Cancel
                        </button>
                        <button type="button" onClick={handleCaptureLivePhoto} className="px-3 py-1.5 rounded-lg bg-primary-600 text-white text-xs font-semibold hover:bg-primary-500 inline-flex items-center gap-1.5">
                          <Camera size={14} /> Capture Photo
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {activePreviewSrc ? (
                  <div className="relative rounded-xl border border-gray-200 overflow-hidden bg-gray-50">
                    <img
                      src={activePreviewSrc}
                      alt="Seed preview"
                      onError={() => {
                        if (form.image_url && !previewError) {
                          setPreviewError(true);
                        }
                      }}
                      className="h-36 w-full object-cover"
                    />
                    <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white/95 border-t border-gray-100 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        {uploadingImage ? (
                          <span className="inline-flex items-center gap-1.5 text-primary-700 font-medium">
                            <span className="w-3 h-3 border-2 border-primary-300 border-t-primary-600 rounded-full animate-spin" />
                            Uploading photo...
                          </span>
                        ) : uploadError ? (
                          <span className="text-red-600 font-medium truncate" title={uploadError}>
                            Upload error ({uploadError})
                          </span>
                        ) : (
                          <span className="text-green-700 font-medium">Preview ready</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {uploadError && localPreview && (
                          <button type="button" onClick={() => uploadDataUrl(localPreview)} className="text-primary-600 hover:underline font-semibold inline-flex items-center gap-1">
                            <RefreshCw size={12} /> Retry
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setForm(f => ({ ...f, image_url: '' }));
                            setLocalPreview(null);
                            setPreviewError(false);
                            setUploadError(null);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                            if (cameraInputRef.current) cameraInputRef.current.value = '';
                          }}
                          className="text-red-600 hover:underline font-semibold"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ) : !cameraOpen ? (
                  <div className="h-24 border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center gap-1 text-gray-400 px-4 text-center">
                    {uploadingImage ? (
                      <span className="w-5 h-5 border-2 border-primary-300 border-t-primary-600 rounded-full animate-spin" />
                    ) : (
                      <>
                        <ImagePlus size={20} />
                        <span className="text-xs">Choose &ldquo;Upload Image&rdquo; or &ldquo;Take Live Photo&rdquo; above to preview</span>
                      </>
                    )}
                  </div>
                ) : null}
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
              <button type="button" onClick={closeSeedModal} className="btn-ghost">{t("cancel")}</button>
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
