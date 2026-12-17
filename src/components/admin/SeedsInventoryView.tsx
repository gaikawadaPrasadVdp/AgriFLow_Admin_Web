'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import storageService from '@/services/storageService';
import warehouseService from '@/services/warehouseService';
import { useAuth } from '@/context/AuthContext';
import { CACHE_TIMES } from '@/lib/queryConfig';
import {
  Package, Plus, X, CheckCircle, Edit, Search, Trash2, ImagePlus, Camera,
  RefreshCw, Eye, Warehouse as WarehouseIcon, ChevronDown, Phone, Mail,
  MapPin, ExternalLink, Calendar, Info,
} from 'lucide-react';
import toast from 'react-hot-toast';
import validators from '@/utils/validators';
import FieldError from '@/components/shared/FieldError';
import { ConfirmDialog, ListSkeleton, PaginationBar, SortableTh, TableSkeleton, Tooltip, useModalDialog } from '@/components/ui';
import { localizeApiValue } from '@/lib/i18nLabels';
import { usePagination, paginateArray, sortArray } from '@/hooks/usePagination';

const SEED_GRADES = ['A', 'B', 'C'] as const;
const CROP_OPTIONS = ['Rice', 'Wheat', 'Maize', 'Cotton', 'Groundnut', 'Sugarcane', 'Turmeric', 'Chili', 'Pulses', 'Oilseeds'];
const VARIETY_OPTIONS = ['Hybrid', 'Open Pollinated (OP)', 'BPT-5204 (Sona Masoori)', 'RNR-15048', 'MTU-1010', 'Kaveri', 'Siri', 'Bt Cotton', 'Desi', 'Certified', 'Foundation'];

type GradeKey = (typeof SEED_GRADES)[number];
type SeedFormState = {
  id: string | null;
  name: string;
  crop_type: string;
  variety: string;
  price_per_kg: string;
  max_order_quantity_kg: string;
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
  max_order_quantity_kg: '',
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

function compressDataUrl(dataUrl: string, maxDim = 256, quality = 0.8): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(dataUrl);
    const img = new window.Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round((img.width || maxDim) * scale));
      const h = Math.max(1, Math.round((img.height || maxDim) * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function SeedThumb({ src, name }: { src?: string | null; name: string }) {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [src]);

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
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');
  const [form, setForm] = useState<SeedFormState>(createDefaultForm);
  const [initialForm, setInitialForm] = useState<SeedFormState>(createDefaultForm);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteReasonError, setDeleteReasonError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [detailSeed, setDetailSeed] = useState<any>(null);
  const [selectedWarehouseChip, setSelectedWarehouseChip] = useState<{ id: string; name?: string } | null>(null);
  const {
    data: warehouseDetail,
    isLoading: warehouseDetailLoading,
    isError: warehouseDetailError,
    refetch: refetchWarehouseDetail,
  } = useQuery<any>({
    queryKey: ['warehouse-detail', selectedWarehouseChip?.id],
    queryFn: () => warehouseService.getWarehouseById(selectedWarehouseChip!.id),
    enabled: !!selectedWarehouseChip?.id,
    staleTime: 60_000,
  });

  const openWarehouseDetail = (w: any) => {
    const whId = String(w?.id || w?.warehouse_id || '').trim();
    if (!whId) {
      toast.error(t('warehouse_id_unavailable', 'Warehouse ID is unavailable'));
      return;
    }
    setWarehousePopover(null);
    setSelectedWarehouseChip({ id: whId, name: w?.name });
  };
  const [warehousePickerOpen, setWarehousePickerOpen] = useState(false);
  const [warehouseSearch, setWarehouseSearch] = useState('');
  const [showAllWarehouses, setShowAllWarehouses] = useState(false);
  const warehousePickerRef = useRef<HTMLDivElement>(null);
  const [warehousePopover, setWarehousePopover] = useState<{
    seedId: string;
    seedName: string;
    warehouses: any[];
    anchorRect?: { top: number; left: number; right: number; bottom: number };
  } | null>(null);
  const [gradesPopover, setGradesPopover] = useState<{
    seedId: string;
    seedName: string;
    entries: { key: string; price: number }[];
    anchorRect?: { top: number; left: number; right: number; bottom: number };
  } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | null>>({});
  const [customCropMode, setCustomCropMode] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setWarehousePopover(null);
        setGradesPopover(null);
        setDetailSeed(null);
        setWarehousePickerOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (
        warehousePickerOpen &&
        warehousePickerRef.current &&
        !warehousePickerRef.current.contains(e.target as Node)
      ) {
        setWarehousePickerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [warehousePickerOpen]);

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
    setCustomCropMode(false);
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
      max_order_quantity_kg: s.max_order_quantity_kg != null ? String(s.max_order_quantity_kg) : '',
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
    setCustomCropMode(false);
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
    const trimmedReason = deleteReason.trim();
    if (!trimmedReason) {
      setDeleteReasonError(t('delete_reason_required', 'Please enter a reason before deleting this seed variety'));
      toast.error(t('delete_reason_required', 'Please enter a reason before deleting this seed variety'));
      return;
    }
    setDeleteReasonError(null);
    setDeleting(true);
    try {
      await adminService.deleteSeed(deleteTarget.id, trimmedReason);
      toast.success(t('seed_deleted', 'Seed deleted successfully'));
      setDeleteTarget(null);
      setDeleteReason('');
      setDeleteReasonError(null);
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
    const trimmedMaxOrder = (form.max_order_quantity_kg || '').trim();
    const maxOrderErr = trimmedMaxOrder
      ? validators.positiveNumber(trimmedMaxOrder, null, 'Maximum order quantity')
      : null;
    const gradeErrors: Record<string, string | null> = {};
    for (const g of SEED_GRADES) {
      if (form.grades[g].enabled) {
        gradeErrors[`grade_${g}`] = validators.positiveNumber(form.grades[g].price, null, `Grade ${g} price`);
      } else {
        gradeErrors[`grade_${g}`] = null;
      }
    }
    const nextErrors = {
      name: nameErr,
      price_per_kg: priceErr,
      stock_kg: stockErr,
      max_order_quantity_kg: maxOrderErr,
      ...gradeErrors,
    };
    setFieldErrors(nextErrors);
    const firstError = Object.values(nextErrors).find(Boolean);
    if (firstError) {
      toast.error(firstError);
      return;
    }
    if (uploadingImage) {
      toast.error('Please wait for the seed image upload to finish');
      return;
    }
    setSaving(true);
    try {
      const stockKgValue = stockQtl * 100;
      const seedPayload = {
        name: trimmedName,
        crop_type: form.crop_type.trim() || null,
        variety: (form.variety || '').trim() || null,
        price_per_kg: parseFloat(form.price_per_kg as any),
        price_grade_a: form.grades.A.enabled ? parseFloat(form.grades.A.price) : null,
        price_grade_b: form.grades.B.enabled ? parseFloat(form.grades.B.price) : null,
        price_grade_c: form.grades.C.enabled ? parseFloat(form.grades.C.price) : null,
        max_order_quantity_kg: trimmedMaxOrder ? parseFloat(trimmedMaxOrder) : null,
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

  const canManageSeeds = user?.role === 'super_admin';
  const dynamicCropOptions: string[] = Array.from(
    new Set<string>([
      ...CROP_OPTIONS,
      ...seeds.map((s: any): string => String(s.crop_type || '').trim()).filter(Boolean),
      ...(form.crop_type && !customCropMode ? [form.crop_type.trim()] : []),
    ])
  ).filter(Boolean);
  const dynamicVarietyOptions: string[] = Array.from(
    new Set<string>(
      seeds
        .filter((s: any) => {
          const activeCrop = form.crop_type.trim().toLowerCase();
          return !activeCrop || String(s.crop_type || '').trim().toLowerCase() === activeCrop;
        })
        .map((s: any): string => String(s.variety || '').trim())
        .filter(Boolean)
    )
  );
  const filtered = seeds.filter((s: any) =>
    s.name?.toLowerCase().includes(search.toLowerCase()) ||
    (s.variety || '').toLowerCase().includes(search.toLowerCase()) ||
    (s.crop_type || '').toLowerCase().includes(search.toLowerCase())
  );
  const sortedSeeds = sortArray(filtered, sort, order);

  const activePreviewSrc = (!previewError && form.image_url)
    ? form.image_url
    : (localPreview && localPreview.startsWith('data:') ? localPreview : null);

  const getGradeEntries = (s: any) =>
    [
      { key: 'A', price: s.price_grade_a },
      { key: 'B', price: s.price_grade_b },
      { key: 'C', price: s.price_grade_c },
    ]
      .filter((g) => g.price != null && Number(g.price) > 0)
      .map((g) => ({ key: g.key, price: Number(g.price) }));

  const openPopoverAtButton = (
    e: React.MouseEvent<HTMLButtonElement>
  ): { top: number; left: number; right: number; bottom: number } => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom };
  };

  const renderCompactGrades = (s: any) => {
    const entries = getGradeEntries(s);
    if (entries.length === 0) {
      return <span className="text-xs text-gray-400">{localizeApiValue(t, 'Standard', i18n.language)}</span>;
    }
    const first = entries[0];
    const remaining = entries.length - 1;
    const isOpen = gradesPopover?.seedId === s.id;
    return (
      <div className="inline-flex items-center gap-1 whitespace-nowrap">
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-semibold tabular-nums">
          G{first.key}: ₹{first.price}
        </span>
        {remaining > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setWarehousePopover(null);
              if (isOpen) {
                setGradesPopover(null);
              } else {
                setGradesPopover({
                  seedId: s.id,
                  seedName: s.name,
                  entries,
                  anchorRect: openPopoverAtButton(e),
                });
              }
            }}
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            aria-label={`View all ${entries.length} grade prices for ${s.name}`}
            className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-gray-100 hover:bg-emerald-100 text-gray-700 hover:text-emerald-800 text-[11px] font-semibold transition-colors"
          >
            +{remaining} {t('more_label', 'more')}
          </button>
        )}
      </div>
    );
  };

  const renderCompactWarehouses = (s: any) => {
    const list = Array.isArray(s.warehouses) ? s.warehouses : [];
    if (list.length === 0) {
      return <span className="text-xs text-gray-400 italic">{t('unassigned', 'Unassigned')}</span>;
    }
    const first = list[0];
    const remaining = list.length - 1;
    const isOpen = warehousePopover?.seedId === s.id;
    return (
      <div className="inline-flex items-center gap-1 max-w-full whitespace-nowrap">
        <span
          title={first.name}
          className="inline-block max-w-[72px] truncate px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/70 text-[11px] font-semibold"
        >
          {first.name}
        </span>
        {remaining > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setGradesPopover(null);
              if (isOpen) {
                setWarehousePopover(null);
              } else {
                setWarehousePopover({
                  seedId: s.id,
                  seedName: s.name,
                  warehouses: list,
                  anchorRect: openPopoverAtButton(e),
                });
              }
            }}
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            aria-label={`View all ${list.length} warehouses for ${s.name}`}
            className="inline-flex items-center px-2 py-0.5 rounded-md bg-gray-100 hover:bg-blue-100 text-gray-700 hover:text-blue-800 text-[11px] font-semibold transition-colors shrink-0"
          >
            +{remaining} {t('more_label', 'more')}
          </button>
        )}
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
      <div className="page-header flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="min-w-0">
          <h1 className="page-title">{t('seeds_inventory')}</h1>
          <p className="page-subtitle">{t("seeds_inventory_desc")}</p>
        </div>
        {canManageSeeds && (
          <button type="button" onClick={openAdd} className="btn-primary flex items-center gap-2 shrink-0">
            <Plus size={16} />{t("add_seed")}
          </button>
        )}
      </div>

      <div className="relative mb-5">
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
                <div key={s.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailSeed(s)}
                      className="flex items-center gap-3 min-w-0 text-left group"
                    >
                      <SeedThumb key={s.image_url || 'no-img'} src={s.image_url} name={s.name} />
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-800 truncate group-hover:text-primary-700">{s.name}</p>
                        <p className="text-xs text-gray-500 truncate">{s.variety || '-'}{s.crop_type ? ` · ${s.crop_type}` : ''}</p>
                        {s.description && (
                          <p className="text-[11px] text-gray-400 truncate">{s.description}</p>
                        )}
                      </div>
                    </button>
                    <span className={`badge shrink-0 text-[11px] px-2 py-0.5 ${s.is_active ? 'badge-green' : 'badge-gray'}`}>{s.is_active ? t('active') : t('inactive')}</span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600 tabular-nums">
                    <span className="font-bold text-agro-green">₹{s.price_per_kg}/kg</span>
                    <span className={s.stock_kg < 500 ? 'text-red-500 font-bold' : ''}>{(s.stock_kg / 100).toLocaleString('en-IN')} Qtl stock</span>
                    {s.stock_kg < 500 && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded uppercase">{t('low')}</span>}
                    <span className="text-amber-600 font-semibold">{((s.on_hold_kg || 0) / 100).toLocaleString('en-IN')} Qtl on hold</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {renderCompactGrades(s)}
                    {renderCompactWarehouses(s)}
                  </div>
                  <div className="flex items-center gap-1.5 pt-1">
                    <button type="button" onClick={() => setDetailSeed(s)} aria-label={`View ${s.name}`} className="p-1.5 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200" title="View details"><Eye size={14} /></button>
                    {canManageSeeds && (
                      <>
                        <button type="button" onClick={() => openEdit(s)} aria-label={`Edit ${s.name}`} className="p-1.5 rounded-lg bg-blue-50 text-blue-500 hover:bg-blue-100" title={t('edit')}><Edit size={14} /></button>
                        <button type="button" onClick={() => setDeleteTarget(s)} aria-label={`Delete ${s.name}`} className="p-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100" title={t('delete', 'Delete')}><Trash2 size={14} /></button>
                      </>
                    )}
                  </div>
                </div>
              ))
          }
        </div>
        {/* Desktop table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/90 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                <SortableTh label={t("seed_name")} column="name" currentSort={sort} currentOrder={order} onSort={toggleSort} className="pl-3 pr-2 py-2.5 min-w-[130px] max-w-[165px]" />
                <th className="px-2 py-2.5 whitespace-nowrap max-w-[76px]">{t("variety")}</th>
                <SortableTh label={t("price_per_kg")} column="price_per_kg" currentSort={sort} currentOrder={order} onSort={toggleSort} alignRight className="px-2 py-2.5 text-right whitespace-nowrap" />
                <th className="px-2 py-2.5 whitespace-nowrap">{t('grades', 'Grades')}</th>
                <SortableTh label={t("stock_qtl", "Stock (Qtl)")} column="stock_kg" currentSort={sort} currentOrder={order} onSort={toggleSort} alignRight className="px-2 py-2.5 text-right whitespace-nowrap" />
                <SortableTh label={t("on_hold", "On Hold")} column="on_hold_kg" currentSort={sort} currentOrder={order} onSort={toggleSort} alignRight className="px-2 py-2.5 text-right whitespace-nowrap" />
                <th className="px-2 py-2.5 whitespace-nowrap">{t("warehouse", "Warehouse")}</th>
                <SortableTh label={t("status")} column="is_active" currentSort={sort} currentOrder={order} onSort={toggleSort} className="px-2 py-2.5 whitespace-nowrap" />
                <th className="sticky right-0 bg-gray-50/95 pl-2 pr-3 py-2.5 text-right whitespace-nowrap shadow-[-4px_0_8px_-6px_rgba(0,0,0,0.08)]">{t("actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? <tr><td colSpan={9} className="p-0"><TableSkeleton rows={5} /></td></tr>
                : sortedSeeds.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center py-10 text-gray-400">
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
                    <tr key={s.id} className="group hover:bg-gray-50/70 transition-colors">
                      <td className="pl-3 pr-2 py-2.5 align-middle max-w-[165px]">
                        <button
                          type="button"
                          onClick={() => setDetailSeed(s)}
                          className="flex items-center gap-2 min-w-0 w-full text-left group"
                        >
                          <SeedThumb key={s.image_url || s.photo_url || s.image_path || 'no-img'} src={s.image_url || s.photo_url || s.image_path} name={s.name} />
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-gray-800 truncate group-hover:text-primary-700" title={s.name}>
                              {s.name}
                            </p>
                            {s.crop_type && (
                              <p className="text-[11px] text-gray-400 truncate">{localizeApiValue(t, s.crop_type, i18n.language)}</p>
                            )}
                            {s.description && (
                              <p className="text-[11px] text-gray-400 truncate" title={s.description}>
                                {s.description}
                              </p>
                            )}
                          </div>
                        </button>
                      </td>
                      <td className="px-2 py-2.5 align-middle text-xs sm:text-sm text-gray-700 max-w-[76px] truncate" title={s.variety || '-'}>{s.variety || '-'}</td>
                      <td className="px-2 py-2.5 align-middle text-right text-xs sm:text-sm font-bold text-agro-green tabular-nums whitespace-nowrap">
                        ₹{Number(s.price_per_kg || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                      </td>
                      <td className="px-2 py-2.5 align-middle whitespace-nowrap">{renderCompactGrades(s)}</td>
                      <td className="px-2 py-2.5 align-middle text-right text-xs sm:text-sm tabular-nums whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span className={s.stock_kg < 500 ? 'text-red-500 font-bold' : 'text-gray-800 font-medium'}>
                            {(s.stock_kg / 100).toLocaleString('en-IN')}
                          </span>
                          {s.stock_kg < 500 && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded uppercase font-semibold">{t("low")}</span>}
                        </div>
                      </td>
                      <td className="px-2 py-2.5 align-middle text-right text-xs sm:text-sm tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-amber-600">{((s.on_hold_kg || 0) / 100).toLocaleString('en-IN')} {t('qtl', 'Qtl')}</span>
                      </td>
                      <td className="px-2 py-2.5 align-middle whitespace-nowrap">{renderCompactWarehouses(s)}</td>
                      <td className="px-2 py-2.5 align-middle whitespace-nowrap">
                        <span className={`badge text-[11px] px-2 py-0.5 ${s.is_active ? 'badge-green' : 'badge-gray'}`}>{s.is_active ? t('active') : t('inactive')}</span>
                      </td>
                      <td className="sticky right-0 bg-white group-hover:bg-gray-50 pl-2 pr-3 py-2.5 align-middle text-right whitespace-nowrap shadow-[-4px_0_8px_-6px_rgba(0,0,0,0.08)]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Tooltip content="View details" position="top">
                            <button type="button" onClick={() => setDetailSeed(s)} aria-label={`View ${s.name}`} className="p-1.5 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200"><Eye size={14} /></button>
                          </Tooltip>
                          {canManageSeeds && (
                            <>
                              <Tooltip content={t('edit', 'Edit seed')} position="top">
                                <button type="button" onClick={() => openEdit(s)} aria-label={`Edit ${s.name}`} className="p-1.5 rounded-lg bg-blue-50 text-blue-500 hover:bg-blue-100"><Edit size={14} /></button>
                              </Tooltip>
                              <Tooltip content={t('delete', 'Delete seed')} position="top">
                                <button type="button" onClick={() => setDeleteTarget(s)} aria-label={`Delete ${s.name}`} className="p-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100"><Trash2 size={14} /></button>
                              </Tooltip>
                            </>
                          )}
                        </div>
                      </td>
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
          <div {...contentProps} className="modal-content max-w-2xl w-full mx-3 max-h-[90vh] flex flex-col overflow-hidden focus:outline-none">
            <div className="modal-header shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center"><Package size={20} className="text-primary-600" /></div>
                <div><h3 className="font-bold text-gray-800">{form.id ? t('edit_seed') : t('add_new_seed')}</h3></div>
              </div>
              <button type="button" onClick={closeSeedModal} aria-label="Close seed modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form id="seed-form" onSubmit={handleSubmit} noValidate className="modal-body flex-1 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div>
                  <label className="label" htmlFor="seed-name-input">{t("seed_name")} *</label>
                  <input
                    id="seed-name-input"
                    value={form.name}
                    onChange={e => { setForm(f => ({ ...f, name: e.target.value })); setFieldErrors(prev => ({ ...prev, name: null })); }}
                    onBlur={() => setFieldErrors(prev => ({ ...prev, name: validators.seedName((form.name || '').trim()) }))}
                    className={`input-field min-h-[42px] py-2 leading-normal ${fieldErrors.name ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    placeholder="e.g. Sona Masoori BPT-5204"
                    required
                  />
                  <FieldError error={fieldErrors.name} />
                </div>
                <div>
                  <label className="label" htmlFor="seed-variety-select">{t("variety")}</label>
                  <select
                    id="seed-variety-select"
                    value={form.variety}
                    onChange={e => setForm(f => ({ ...f, variety: e.target.value }))}
                    className="input-field min-h-[42px] py-2 leading-normal"
                  >
                    <option value="">-- Select Variety --</option>
                    {form.variety && !VARIETY_OPTIONS.includes(form.variety) && (
                      <option value={form.variety}>{form.variety}</option>
                    )}
                    {VARIETY_OPTIONS.map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="seed-crop-select">Crop Type</label>
                  <select
                    id="seed-crop-select"
                    value={form.crop_type}
                    onChange={e => setForm(f => ({ ...f, crop_type: e.target.value }))}
                    className="input-field min-h-[42px] py-2 leading-normal"
                  >
                    <option value="">-- Optional Crop Category --</option>
                    {dynamicCropOptions.map(c => <option key={c} value={c}>{c}</option>)}
                    <option value="__other__">Other (Custom)</option>
                  </select>
                  {customCropMode && (
                    <input
                      value={form.crop_type}
                      onChange={e => setForm(f => ({ ...f, crop_type: e.target.value }))}
                      placeholder="Enter custom crop type"
                      className="input-field mt-2"
                    />
                  )}
                </div>
                <div>
                  <label className="label" htmlFor="seed-price-input">
                    Base Price/kg (₹) *
                  </label>
                  <input
                    id="seed-price-input"
                    type="number"
                    value={form.price_per_kg}
                    onChange={e => { setForm(f => ({ ...f, price_per_kg: e.target.value })); setFieldErrors(prev => ({ ...prev, price_per_kg: null })); }}
                    onBlur={() => setFieldErrors(prev => ({ ...prev, price_per_kg: validators.positiveNumber(form.price_per_kg, null, 'Price per kg') }))}
                    className={`input-field min-h-[42px] py-2 leading-normal ${fieldErrors.price_per_kg ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    step="0.5"
                    min="1"
                    required
                  />
                  <FieldError error={fieldErrors.price_per_kg} />
                </div>
                <div>
                  <label className="label" htmlFor="seed-stock-input">{t("stock_qtl", "Stock (Qtl)")} *</label>
                  <input
                    id="seed-stock-input"
                    type="number"
                    value={form.stock_kg}
                    onChange={e => { setForm(f => ({ ...f, stock_kg: e.target.value })); setFieldErrors(prev => ({ ...prev, stock_kg: null })); }}
                    onBlur={() => { const s = parseFloat(form.stock_kg as any); setFieldErrors(prev => ({ ...prev, stock_kg: isNaN(s) || s < 0 ? 'Stock quantity must be 0 or greater' : null })); }}
                    className={`input-field min-h-[42px] py-2 leading-normal ${fieldErrors.stock_kg ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    step="0.1"
                    min="0"
                    required
                  />
                  <FieldError error={fieldErrors.stock_kg} />
                </div>
                <div className="hidden sm:block" aria-hidden="true" />
                <div className="sm:col-span-2" ref={warehousePickerRef}>
                  <label className="label">{t("warehouse", "Warehouse")}</label>
                  <div className="relative">
                    {(() => {
                      const selectedList = warehouses.filter((w: any) => form.warehouse_ids.includes(w.id));
                      const triggerText =
                        selectedList.length === 0
                          ? 'Select warehouses...'
                          : selectedList.length === 1
                          ? selectedList[0].name
                          : `${selectedList.length} warehouses selected`;
                      const filteredWarehouses = warehouses.filter((w: any) =>
                        (w.name || '').toLowerCase().includes(warehouseSearch.trim().toLowerCase())
                      );
                      return (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setWarehouseSearch('');
                              setWarehousePickerOpen((v) => !v);
                            }}
                            aria-expanded={warehousePickerOpen}
                            aria-haspopup="listbox"
                            aria-label="Select warehouses"
                            className="input-field h-10 w-full flex items-center justify-between gap-2 text-left"
                          >
                            <span className={`truncate ${selectedList.length === 0 ? 'text-gray-400' : 'text-gray-800 font-medium'}`}>
                              {triggerText}
                            </span>
                            <ChevronDown size={16} className={`text-gray-400 shrink-0 transition-transform ${warehousePickerOpen ? 'rotate-180' : ''}`} />
                          </button>

                          {warehousePickerOpen && (
                            <div className="mt-1.5 rounded-xl border border-gray-200 bg-white shadow-lg overflow-hidden z-20">
                              <div className="p-2 border-b border-gray-100 bg-gray-50/70">
                                <div className="relative">
                                  <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                  <input
                                    type="text"
                                    value={warehouseSearch}
                                    onChange={(e) => setWarehouseSearch(e.target.value)}
                                    placeholder="Search warehouses..."
                                    aria-label="Search warehouses"
                                    className="input-field h-8 pl-8 py-1 text-xs"
                                  />
                                </div>
                              </div>
                              <div role="listbox" aria-multiselectable="true" className="max-h-48 overflow-y-auto p-1.5 space-y-0.5">
                                {filteredWarehouses.length === 0 ? (
                                  <p className="text-xs text-gray-400 text-center py-3">
                                    {warehouses.length === 0 ? t('no_warehouses', 'No warehouses available') : 'No matching warehouses'}
                                  </p>
                                ) : (
                                  <>
                                    {(warehouseSearch.trim() || showAllWarehouses ? filteredWarehouses : filteredWarehouses.slice(0, 6)).map((w: any) => {
                                      const checked = form.warehouse_ids.includes(w.id);
                                      return (
                                        <label
                                          key={w.id}
                                          className="flex items-start gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors"
                                        >
                                          <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={e => setForm(f => ({
                                              ...f,
                                              warehouse_ids: e.target.checked
                                                ? [...f.warehouse_ids, w.id]
                                                : f.warehouse_ids.filter(id => id !== w.id)
                                            }))}
                                            className="w-4 h-4 mt-0.5 rounded border-gray-300 text-primary-600 focus:ring-primary-500 shrink-0"
                                          />
                                          <span className="text-sm text-gray-700 leading-snug break-words">{w.name}</span>
                                        </label>
                                      );
                                    })}
                                    {!warehouseSearch.trim() && filteredWarehouses.length > 6 && (
                                      <button
                                        type="button"
                                        onClick={() => setShowAllWarehouses(v => !v)}
                                        className="w-full text-left px-2.5 py-1.5 text-xs font-semibold text-primary-700 hover:bg-primary-50 rounded-lg transition-colors"
                                      >
                                        {showAllWarehouses ? 'Show less' : `Show more (${filteredWarehouses.length - 6} more)`}
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                  <p className="text-xs text-gray-400 mt-1.5">{t('seed_warehouse_hint', 'Where this seed batch is physically stocked.')}</p>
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

              <div>
                <label htmlFor="seed-max-order-qty" className="label">Maximum Order Quantity (Kg)</label>
                <input
                  id="seed-max-order-qty"
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={form.max_order_quantity_kg}
                  onChange={e => {
                    setForm(f => ({ ...f, max_order_quantity_kg: e.target.value }));
                    setFieldErrors(prev => ({ ...prev, max_order_quantity_kg: null }));
                  }}
                  onBlur={() => {
                    const trimmed = (form.max_order_quantity_kg || '').trim();
                    setFieldErrors(prev => ({
                      ...prev,
                      max_order_quantity_kg: trimmed
                        ? validators.positiveNumber(trimmed, null, 'Maximum order quantity')
                        : null,
                    }));
                  }}
                  placeholder="Leave blank for unlimited"
                  className={`input-field ${fieldErrors.max_order_quantity_kg ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                />
                <p className="text-[11px] text-gray-400 mt-1">Maximum kg a farmer can purchase in a single order.</p>
                <FieldError error={fieldErrors.max_order_quantity_kg} />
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

                {(activePreviewSrc || (form.image_url && previewError)) ? (
                  <div className="relative rounded-xl border border-gray-200 overflow-hidden bg-gray-50">
                    {activePreviewSrc ? (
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
                    ) : (
                      <div className="h-28 w-full flex flex-col items-center justify-center gap-1.5 text-gray-400 bg-gray-50">
                        <Package size={24} className="text-primary-400" />
                        <span className="text-xs font-medium text-gray-500">Saved image URL could not be loaded — upload a new photo</span>
                      </div>
                    )}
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
            <div className="modal-footer shrink-0 flex items-center justify-end gap-3">
              <button type="button" onClick={closeSeedModal} className="btn-ghost h-10 px-4">{t("cancel")}</button>
              <button type="submit" form="seed-form" disabled={saving || uploadingImage || isUnchanged} className="btn-primary h-10 px-5 flex items-center gap-2">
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
        onCancel={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteReason('');
            setDeleteReasonError(null);
          }
        }}
      >
        <div>
          <label htmlFor="seed-delete-reason" className="label">
            {t('deletion_reason', 'Deletion Reason')} *
          </label>
          <textarea
            id="seed-delete-reason"
            rows={2}
            value={deleteReason}
            onChange={(e) => {
              setDeleteReason(e.target.value);
              if (deleteReasonError && e.target.value.trim()) setDeleteReasonError(null);
            }}
            placeholder={t('deletion_reason_placeholder', 'e.g. Discontinued variety, out of season, duplicate entry...')}
            className={`input-field resize-none ${deleteReasonError ? 'border-red-400 focus:ring-red-400' : ''}`}
          />
          <FieldError error={deleteReasonError} />
        </div>
      </ConfirmDialog>

      {/* Warehouses Popover (Desktop) & Sheet (Mobile) */}
      {warehousePopover && (
        <div
          className="fixed inset-0 z-50 bg-black/40 sm:bg-transparent flex items-end sm:block"
          onClick={() => setWarehousePopover(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Warehouses for ${warehousePopover.seedName}`}
            onClick={(e) => e.stopPropagation()}
            style={
              warehousePopover.anchorRect && typeof window !== 'undefined' && window.innerWidth >= 640
                ? {
                    position: 'fixed',
                    top: Math.min(warehousePopover.anchorRect.bottom + 6, window.innerHeight - 280),
                    left: Math.min(Math.max(16, warehousePopover.anchorRect.left - 80), window.innerWidth - 300),
                  }
                : undefined
            }
            className="w-full sm:w-72 bg-white rounded-t-2xl sm:rounded-xl border border-gray-200 shadow-xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between gap-2 bg-gray-50">
              <div className="min-w-0">
                <p className="text-xs font-bold text-gray-900 truncate">
                  Warehouses ({warehousePopover.warehouses.length})
                </p>
                <p className="text-[11px] text-gray-500 truncate">{warehousePopover.seedName}</p>
              </div>
              <button
                type="button"
                onClick={() => setWarehousePopover(null)}
                aria-label="Close warehouses list"
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200/60"
              >
                <X size={15} />
              </button>
            </div>
            <ul className="max-h-60 overflow-y-auto divide-y divide-gray-100 p-2 space-y-0.5">
              {warehousePopover.warehouses.map((w: any) => (
                <li key={w.id || w.name}>
                  <button
                    type="button"
                    onClick={() => openWarehouseDetail(w)}
                    className="w-full text-left flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-gray-800 hover:bg-blue-50 hover:text-blue-700 cursor-pointer transition-colors"
                  >
                    <WarehouseIcon size={13} className="text-blue-600 shrink-0" />
                    <span className="break-words">{w.name || w.id}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Grades Popover (Desktop) & Sheet (Mobile) */}
      {gradesPopover && (
        <div
          className="fixed inset-0 z-50 bg-black/40 sm:bg-transparent flex items-end sm:block"
          onClick={() => setGradesPopover(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Grade prices for ${gradesPopover.seedName}`}
            onClick={(e) => e.stopPropagation()}
            style={
              gradesPopover.anchorRect && typeof window !== 'undefined' && window.innerWidth >= 640
                ? {
                    position: 'fixed',
                    top: Math.min(gradesPopover.anchorRect.bottom + 6, window.innerHeight - 220),
                    left: Math.min(Math.max(16, gradesPopover.anchorRect.left - 40), window.innerWidth - 260),
                  }
                : undefined
            }
            className="w-full sm:w-60 bg-white rounded-t-2xl sm:rounded-xl border border-gray-200 shadow-xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between gap-2 bg-gray-50">
              <div className="min-w-0">
                <p className="text-xs font-bold text-gray-900">Grade Prices</p>
                <p className="text-[11px] text-gray-500 truncate">{gradesPopover.seedName}</p>
              </div>
              <button
                type="button"
                onClick={() => setGradesPopover(null)}
                aria-label="Close grade prices"
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200/60"
              >
                <X size={15} />
              </button>
            </div>
            <div className="p-3 space-y-2">
              {gradesPopover.entries.map((g) => (
                <div key={g.key} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-emerald-50/70 border border-emerald-100 text-xs">
                  <span className="font-semibold text-emerald-900">Grade {g.key}</span>
                  <span className="font-bold text-emerald-700 tabular-nums">₹{g.price.toLocaleString('en-IN')}/kg</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Seed Details Modal */}
      {detailSeed && (
        <div
          className="modal-overlay items-start pt-4 sm:items-center sm:pt-0"
          onClick={() => setDetailSeed(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Details for ${detailSeed.name}`}
            onClick={(e) => e.stopPropagation()}
            className="modal-content max-w-lg w-full mx-3 max-h-[90vh] overflow-y-auto"
          >
            <div className="modal-header">
              <div className="flex items-center gap-3 min-w-0">
                <SeedThumb src={detailSeed.image_url || detailSeed.photo_url || detailSeed.image_path} name={detailSeed.name} />
                <div className="min-w-0">
                  <h3 className="modal-title truncate">{detailSeed.name}</h3>
                  <p className="text-xs text-gray-500 truncate">
                    {detailSeed.variety || '-'}{detailSeed.crop_type ? ` · ${detailSeed.crop_type}` : ''}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setDetailSeed(null)} aria-label="Close seed details" className="btn-icon">
                <X size={18} />
              </button>
            </div>
            <div className="modal-body space-y-4">
              {(detailSeed.image_url || detailSeed.photo_url || detailSeed.image_path) && (
                <div className="rounded-xl overflow-hidden border border-gray-200 bg-gray-50 flex items-center justify-center max-h-56">
                  <img
                    src={detailSeed.image_url || detailSeed.photo_url || detailSeed.image_path}
                    alt={detailSeed.name}
                    className="w-full max-h-56 object-contain"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-gray-50">
                  <p className="text-gray-400 font-semibold uppercase">Base Price</p>
                  <p className="text-sm font-bold text-agro-green mt-0.5 tabular-nums">₹{detailSeed.price_per_kg}/kg</p>
                </div>
                <div className="p-3 rounded-xl bg-gray-50">
                  <p className="text-gray-400 font-semibold uppercase">Stock</p>
                  <p className="text-sm font-bold text-gray-800 mt-0.5 tabular-nums">{(detailSeed.stock_kg / 100).toLocaleString('en-IN')} Qtl</p>
                </div>
                <div className="p-3 rounded-xl bg-gray-50">
                  <p className="text-gray-400 font-semibold uppercase">On Hold</p>
                  <p className="text-sm font-bold text-amber-600 mt-0.5 tabular-nums">{((detailSeed.on_hold_kg || 0) / 100).toLocaleString('en-IN')} Qtl</p>
                </div>
              </div>

              {detailSeed.description && (
                <div>
                  <p className="text-xs font-bold uppercase text-gray-400 mb-1">Description</p>
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{detailSeed.description}</p>
                </div>
              )}

              <div>
                <p className="text-xs font-bold uppercase text-gray-400 mb-1.5">Grades</p>
                {getGradeEntries(detailSeed).length === 0 ? (
                  <p className="text-xs text-gray-400">Standard pricing only</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {getGradeEntries(detailSeed).map((g) => (
                      <span key={g.key} className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold tabular-nums">
                        Grade {g.key}: ₹{g.price}/kg
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-bold uppercase text-gray-400 mb-1.5">
                  Warehouses ({Array.isArray(detailSeed.warehouses) ? detailSeed.warehouses.length : 0})
                </p>
                {Array.isArray(detailSeed.warehouses) && detailSeed.warehouses.length > 0 ? (
                  <div className="max-h-40 overflow-y-auto flex flex-wrap gap-1.5">
                    {detailSeed.warehouses.map((w: any) => (
                      <button
                        key={w.id || w.warehouse_id || w.name}
                        type="button"
                        onClick={() => openWarehouseDetail(w)}
                        className="badge-blue text-xs cursor-pointer hover:bg-blue-100 hover:border-blue-300 border border-transparent transition-colors inline-flex items-center gap-1"
                        title={`View details for ${w.name || w.id}`}
                      >
                        <WarehouseIcon size={11} />
                        <span>{w.name || w.id}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 italic">Unassigned</p>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" onClick={() => setDetailSeed(null)} className="btn-ghost">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Warehouse Details Modal */}
      {selectedWarehouseChip && (
        <div
          className="modal-overlay items-start pt-4 sm:items-center sm:pt-0 z-[60]"
          onClick={() => setSelectedWarehouseChip(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Warehouse details for ${warehouseDetail?.name || selectedWarehouseChip.name || selectedWarehouseChip.id}`}
            onClick={(e) => e.stopPropagation()}
            className="modal-content max-w-2xl w-full mx-3 max-h-[90vh] overflow-y-auto"
          >
            <div className="modal-header">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center shrink-0">
                  <WarehouseIcon size={20} className="text-blue-600" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="modal-title truncate">
                      {warehouseDetail?.name || selectedWarehouseChip.name || 'Warehouse Details'}
                    </h3>
                    {warehouseDetail && (
                      <span className={`badge text-[10px] ${warehouseDetail.is_active !== false ? 'badge-green' : 'badge-gray'}`}>
                        {warehouseDetail.is_active !== false ? t('active', 'Active') : t('inactive', 'Inactive')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 font-mono truncate">ID: {selectedWarehouseChip.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWarehouseChip(null)}
                aria-label="Close warehouse details"
                className="btn-icon"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body space-y-4">
              {warehouseDetailLoading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-3 text-gray-500">
                  <span className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
                  <p className="text-xs font-medium">Loading warehouse details...</p>
                </div>
              ) : warehouseDetailError || !warehouseDetail ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-red-600">Unable to load warehouse details.</p>
                  <button type="button" onClick={() => refetchWarehouseDetail()} className="btn-primary text-xs">
                    Retry
                  </button>
                </div>
              ) : (() => {
                const totalCap = Number(warehouseDetail.total_capacity_kg || 0);
                const occupiedCap = Number(warehouseDetail.current_load_kg || 0);
                const availableCap = Math.max(0, totalCap - occupiedCap);
                const utilization = totalCap > 0 ? Math.min(100, (occupiedCap / totalCap) * 100) : 0;
                const lat = warehouseDetail.latitude ?? warehouseDetail.lat;
                const lng = warehouseDetail.longitude ?? warehouseDetail.lng;
                const hasCoords = lat != null && lng != null && !isNaN(Number(lat)) && !isNaN(Number(lng));
                const mapsQuery = hasCoords
                  ? `${lat},${lng}`
                  : [warehouseDetail.address, warehouseDetail.location, warehouseDetail.district, warehouseDetail.state].filter(Boolean).join(', ');
                const mapsUrl = mapsQuery ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}` : null;

                return (
                  <div className="space-y-4 text-xs">
                    {/* Basic Information */}
                    <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2.5">
                      <p className="font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                        <Info size={13} className="text-primary-600" /> Basic Information
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <span className="text-gray-400">Warehouse Name</span>
                          <p className="font-semibold text-gray-900 mt-0.5">{warehouseDetail.name || 'Unavailable'}</p>
                        </div>
                        <div>
                          <span className="text-gray-400">Warehouse ID</span>
                          <p className="font-mono text-gray-800 mt-0.5 break-all">{warehouseDetail.id || selectedWarehouseChip.id}</p>
                        </div>
                        {warehouseDetail.code && (
                          <div>
                            <span className="text-gray-400">Warehouse Code</span>
                            <p className="font-semibold text-gray-800 mt-0.5">{warehouseDetail.code}</p>
                          </div>
                        )}
                        {warehouseDetail.type && (
                          <div>
                            <span className="text-gray-400">Warehouse Type</span>
                            <p className="font-semibold text-gray-800 mt-0.5">{warehouseDetail.type}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Contact Information */}
                    <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2.5">
                      <p className="font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                        <Phone size={13} className="text-primary-600" /> Contact Information
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <span className="text-gray-400">Contact / Manager</span>
                          <p className="font-semibold text-gray-900 mt-0.5">
                            {warehouseDetail.manager_name || warehouseDetail.contact_person || 'Unavailable'}
                          </p>
                        </div>
                        <div>
                          <span className="text-gray-400">Phone Number</span>
                          {warehouseDetail.contact_number || warehouseDetail.phone ? (
                            <p className="mt-0.5">
                              <a
                                href={`tel:${warehouseDetail.contact_number || warehouseDetail.phone}`}
                                className="font-semibold text-primary-700 hover:underline inline-flex items-center gap-1"
                              >
                                <Phone size={12} /> {warehouseDetail.contact_number || warehouseDetail.phone}
                              </a>
                            </p>
                          ) : (
                            <p className="text-gray-400 italic mt-0.5">Unavailable</p>
                          )}
                        </div>
                        {warehouseDetail.email && (
                          <div>
                            <span className="text-gray-400">Email Address</span>
                            <p className="mt-0.5">
                              <a
                                href={`mailto:${warehouseDetail.email}`}
                                className="font-semibold text-primary-700 hover:underline inline-flex items-center gap-1"
                              >
                                <Mail size={12} /> {warehouseDetail.email}
                              </a>
                            </p>
                          </div>
                        )}
                        {warehouseDetail.alternate_contact && (
                          <div>
                            <span className="text-gray-400">Alternate Contact</span>
                            <p className="font-semibold text-gray-800 mt-0.5">{warehouseDetail.alternate_contact}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Location Information */}
                    <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <p className="font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                          <MapPin size={13} className="text-primary-600" /> Location Information
                        </p>
                        {mapsUrl && (
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-600 text-white font-semibold hover:bg-primary-700 transition-colors"
                          >
                            Open in Google Maps <ExternalLink size={11} />
                          </a>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="sm:col-span-2">
                          <span className="text-gray-400">Complete Address</span>
                          <p className="font-semibold text-gray-900 mt-0.5">{warehouseDetail.address || 'Unavailable'}</p>
                        </div>
                        <div>
                          <span className="text-gray-400">Village / Town / Location</span>
                          <p className="font-semibold text-gray-800 mt-0.5">{warehouseDetail.village || warehouseDetail.location || 'Unavailable'}</p>
                        </div>
                        {warehouseDetail.mandal && (
                          <div>
                            <span className="text-gray-400">Mandal</span>
                            <p className="font-semibold text-gray-800 mt-0.5">{warehouseDetail.mandal}</p>
                          </div>
                        )}
                        {warehouseDetail.district && (
                          <div>
                            <span className="text-gray-400">District</span>
                            <p className="font-semibold text-gray-800 mt-0.5">{warehouseDetail.district}</p>
                          </div>
                        )}
                        {warehouseDetail.state && (
                          <div>
                            <span className="text-gray-400">State</span>
                            <p className="font-semibold text-gray-800 mt-0.5">{warehouseDetail.state}</p>
                          </div>
                        )}
                        {warehouseDetail.pincode && (
                          <div>
                            <span className="text-gray-400">PIN Code</span>
                            <p className="font-semibold text-gray-800 mt-0.5">{warehouseDetail.pincode}</p>
                          </div>
                        )}
                        {hasCoords && (
                          <div>
                            <span className="text-gray-400">GPS Coordinates</span>
                            <p className="font-mono text-gray-800 mt-0.5">{lat}, {lng}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Storage Information */}
                    <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-3">
                      <p className="font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                        <Package size={13} className="text-primary-600" /> Storage Information
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="p-2.5 rounded-lg bg-white border border-gray-100">
                          <span className="text-gray-400 block">Total Capacity</span>
                          <span className="font-bold text-gray-900 tabular-nums">{(totalCap / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })} Qtl</span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-white border border-gray-100">
                          <span className="text-gray-400 block">Occupied</span>
                          <span className="font-bold text-amber-700 tabular-nums">{(occupiedCap / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })} Qtl</span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-white border border-gray-100">
                          <span className="text-gray-400 block">Available</span>
                          <span className="font-bold text-emerald-700 tabular-nums">{(availableCap / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })} Qtl</span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-white border border-gray-100">
                          <span className="text-gray-400 block">Utilization</span>
                          <span className="font-bold text-blue-700 tabular-nums">{utilization.toFixed(1)}%</span>
                        </div>
                      </div>
                      <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${utilization > 80 ? 'bg-red-500' : utilization > 60 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                          style={{ width: `${utilization}%` }}
                        />
                      </div>
                    </div>

                    {/* Additional Information */}
                    {(warehouseDetail.created_at || warehouseDetail.updated_at || warehouseDetail.description) && (
                      <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2">
                        <p className="font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                          <Calendar size={13} className="text-primary-600" /> Additional Information
                        </p>
                        {warehouseDetail.description && (
                          <p className="text-gray-700 whitespace-pre-wrap">{warehouseDetail.description}</p>
                        )}
                        <div className="flex flex-wrap gap-4 text-gray-500">
                          {warehouseDetail.created_at && (
                            <span>Created: <strong className="text-gray-800">{new Date(warehouseDetail.created_at).toLocaleDateString('en-IN')}</strong></span>
                          )}
                          {warehouseDetail.updated_at && (
                            <span>Updated: <strong className="text-gray-800">{new Date(warehouseDetail.updated_at).toLocaleDateString('en-IN')}</strong></span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="modal-footer">
              <button type="button" onClick={() => setSelectedWarehouseChip(null)} className="btn-ghost">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
