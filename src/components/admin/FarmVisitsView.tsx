'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import managerService from '@/services/managerService';
import storageService from '@/services/storageService';
import {
  MapPin, Search, CheckCircle, Upload, Camera,
  Image as ImageIcon, Calendar, Phone, Bell, X, Plus
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { GridSkeleton, PaginationBar, SearchableSelect, useModalDialog } from '@/components/ui';
import FieldError from '@/components/shared/FieldError';
import { usePagination } from '@/hooks/usePagination';
import { useNotificationFocus } from '@/hooks/useNotificationFocus';
import {
  formatLocalizedDate,
  localizeAddress,
  localizeApiValue,
  localizeName,
  translateDynamicText,
  translateStatus,
} from '@/lib/i18nLabels';

function DynamicFreeText({ value, recordId, className = '' }: { value: string; recordId?: string; className?: string }) {
  const { t, i18n } = useTranslation();
  const [showOriginal, setShowOriginal] = useState(false);
  const res = translateDynamicText(value, recordId, i18n.language);

  if (!res.unavailable) {
    return <span className={className}>{res.text}</span>;
  }

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      <span>{showOriginal ? res.original : res.text}</span>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setShowOriginal((v) => !v); }}
        className="text-[11px] font-semibold text-primary-600 hover:underline"
      >
        {showOriginal ? t('hide_original', 'Hide original') : t('view_original', 'View original')}
      </button>
    </span>
  );
}

function formatVisitStatus(status?: string): string {
  switch (status) {
    case 'pending_review':
    case 'pending':
      return 'Pending Review';
    case 'completed':
      return 'Completed';
    case 'scheduled':
      return 'Scheduled';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status ? status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Unknown';
  }
}

function parseVisitContent(visit: any): { notes: string | null; photos: string[]; location: string | null } {
  const photos: string[] = [];
  for (const candidate of [visit?.image_url, visit?.photo_url, visit?.image_path]) {
    if (candidate && typeof candidate === 'string') {
      const trimmed = candidate.trim();
      if (/^https?:\/\//i.test(trimmed) && !photos.includes(trimmed)) {
        photos.push(trimmed);
      }
    }
  }
  let rawReport = typeof visit?.report === 'string' ? visit.report : '';
  // Extract [Field Photo]: <url> or standalone image URLs without rendering raw URLs in notes
  const fieldPhotoRegex = /\[Field Photo\]:\s*(https?:\/\/\S+)/gi;
  let match: RegExpExecArray | null;
  while ((match = fieldPhotoRegex.exec(rawReport)) !== null) {
    if (match[1] && !photos.includes(match[1])) {
      photos.push(match[1]);
    }
  }
  rawReport = rawReport.replace(fieldPhotoRegex, '').trim();

  // Extract [Visit Location]: <coords>
  const locationRegex = /\[Visit Location\]:\s*([^\r\n]+)/i;
  const locMatch = locationRegex.exec(rawReport);
  const location =
    locMatch?.[1]?.trim() ||
    visit?.visit_location ||
    visit?.location ||
    (visit?.status === 'completed' ? (visit?.farmer_village || visit?.crop_address || null) : null) ||
    null;
  rawReport = rawReport.replace(/\[Visit Location\]:\s*[^\r\n]+/gi, '').trim();

  if (/^https?:\/\/\S+$/i.test(rawReport)) {
    if (!photos.includes(rawReport)) photos.push(rawReport);
    rawReport = '';
  }
  const notes = rawReport || visit?.notes || visit?.description || null;
  return { notes, photos, location };
}

function toPublicStorageFallback(url: string): string | null {
  if (!url || !url.includes('/storage/v1/object/sign/')) return null;
  const base = url.split('?')[0];
  return base.replace('/storage/v1/object/sign/', '/storage/v1/object/public/');
}

function VisitCardPhoto({ photoUrl, onPreview }: { photoUrl: string; onPreview: (url: string) => void }) {
  const { t } = useTranslation();
  const [broken, setBroken] = useState(false);
  const [activeSrc, setActiveSrc] = useState(photoUrl);

  useEffect(() => {
    setBroken(false);
    setActiveSrc(photoUrl);
  }, [photoUrl]);

  if (broken) {
    return null;
  }

  return (
    <img
      src={activeSrc}
      alt="Completed visit"
      loading="lazy"
      decoding="async"
      onError={() => {
        const fallback = toPublicStorageFallback(activeSrc);
        if (fallback && fallback !== activeSrc) {
          setActiveSrc(fallback);
        } else {
          setBroken(true);
        }
      }}
      onClick={() => onPreview(activeSrc)}
      className="w-full h-28 object-cover rounded-lg border border-gray-200 cursor-pointer hover:opacity-90 transition-opacity"
    />
  );
}

function VisitAttachmentCard({
  photoUrl,
  index,
  onPreview,
}: {
  photoUrl: string;
  index: number;
  onPreview: (url: string) => void;
}) {
  const { t } = useTranslation();
  const [broken, setBroken] = useState(false);
  const [activeSrc, setActiveSrc] = useState(photoUrl);

  useEffect(() => {
    setBroken(false);
    setActiveSrc(photoUrl);
  }, [photoUrl]);

  return (
    <div className="rounded-xl overflow-hidden border border-gray-200 bg-gray-50">
      {!broken ? (
        <img
          src={activeSrc}
          alt={`Field photo ${index + 1}`}
          loading="lazy"
          decoding="async"
          onError={() => {
            const fallback = toPublicStorageFallback(activeSrc);
            if (fallback && fallback !== activeSrc) {
              setActiveSrc(fallback);
            } else {
              setBroken(true);
            }
          }}
          onClick={() => onPreview(activeSrc)}
          className="w-full h-44 object-cover cursor-pointer hover:opacity-90 transition-opacity"
        />
      ) : (
        <div className="h-32 w-full flex flex-col items-center justify-center gap-1.5 text-gray-400 bg-gray-50 px-4 text-center">
          <ImageIcon size={22} className="text-gray-300" />
          <span className="text-xs font-medium text-gray-500">{t('preview_unavailable_attachment', 'Preview unavailable for this attachment')}</span>
        </div>
      )}
      <div className="px-3 py-2 bg-white border-t border-gray-100 flex items-center justify-between text-xs">
        <span className="font-medium text-gray-700">{t('field_photo', 'Field Photo')} {index + 1}</span>
        <a
          href={activeSrc}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary-600 font-semibold hover:underline"
        >
          {t('open_image', 'Open image')}
        </a>
      </div>
    </div>
  );
}

function getDaysUntil(dateStr: string) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function DaysChip({ dateStr }: { dateStr: string }) {
  const days = getDaysUntil(dateStr);
  if (days === null) return null;
  if (days < 0) return <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-600 font-semibold">Overdue</span>;
  if (days === 0) return <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-600 font-semibold animate-pulse"><Bell size={10} /> Today!</span>;
  if (days === 1) return <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold"><Bell size={10} /> Tomorrow</span>;
  if (days === 2) return <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-700 font-semibold"><Bell size={10} /> 2 days</span>;
  return <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 font-medium"><Calendar size={10} /> {days}d away</span>;
}

export default function FarmVisitsView() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage } = usePagination(12, 'scheduled_date', 'asc');
  const { focusId, clearFocus } = useNotificationFocus();
  const [selectedPhoto, setSelectedPhoto] = useState<Record<string, string>>({});
  const [selectedPhotoPreview, setSelectedPhotoPreview] = useState<Record<string, string>>({});
  const [selectedPhotoPath, setSelectedPhotoPath] = useState<Record<string, string>>({});
  const [selectedPhotoLocation, setSelectedPhotoLocation] = useState<Record<string, string>>({});
  const [visitReportText, setVisitReportText] = useState<Record<string, string>>({});
  const [visitAcres, setVisitAcres] = useState<Record<string, string>>({});
  const [visitDiagnosis, setVisitDiagnosis] = useState<Record<string, string>>({});
  const [uploadingPhoto, setUploadingPhoto] = useState<Record<string, boolean>>({});
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [detailVisit, setDetailVisit] = useState<any>(null);
  const [rescheduleVisit, setRescheduleVisit] = useState<any>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduling, setRescheduling] = useState(false);
  const [addErrors, setAddErrors] = useState<Record<string, string | null>>({});
  const [rescheduledDates, setRescheduledDates] = useState<Record<string, string>>(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem('agriflow_rescheduled_visits') : null;
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [cameraOpenForId, setCameraOpenForId] = useState<string | null>(null);
  const [cameraBusy, setCameraBusy] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpenForId(null);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const [showAddModal, setShowAddModal] = useState(false);
  const [activeCrops, setActiveCrops] = useState<any[]>([]);
  const [addForm, setAddForm] = useState({ crop_id: '', farmer_id: '', admin_id: '', visit_month: '', scheduled_date: '' });
  const [adding, setAdding] = useState(false);

  const { overlayProps: previewOverlayProps, contentProps: previewContentProps } = useModalDialog(
    !!previewPhoto,
    () => setPreviewPhoto(null)
  );
  const { overlayProps: addOverlayProps, contentProps: addContentProps } = useModalDialog(
    showAddModal,
    () => { if (!adding) setShowAddModal(false); },
    adding
  );
  const { overlayProps: detailOverlayProps, contentProps: detailContentProps } = useModalDialog(
    !!detailVisit,
    () => { stopCamera(); setDetailVisit(null); }
  );
  const { overlayProps: rescheduleOverlayProps, contentProps: rescheduleContentProps } = useModalDialog(
    !!rescheduleVisit,
    () => { if (!rescheduling) setRescheduleVisit(null); },
    rescheduling
  );

  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';

  const { data: managersData } = useQuery<any>({
    queryKey: ['admin-managers'],
    queryFn: () => adminService.getManagers(),
    enabled: isSuperAdmin
  });
  const managers = Array.isArray(managersData) ? managersData : (managersData?.managers || []);

  const hasDateFilter = Boolean(dateFrom || dateTo);
  const { data: visitsResult, isLoading: loading, isFetching, isError, refetch } = useQuery<any>({
    queryKey: ['admin-visits', user?.id, user?.role, hasDateFilter ? 'all' : page, hasDateFilter ? 100 : pageSize, filter, search, sort, order],
    queryFn: async () => {
      if (!hasDateFilter) {
        return await managerService.getVisitsPaginated(user?.id, user?.role, { page, page_size: pageSize, status: filter, search, sort, order });
      }
      const first = await managerService.getVisitsPaginated(user?.id, user?.role, { page: 1, page_size: 100, status: filter, search, sort, order });
      const allItems = [...(first?.items || [])];
      const totalPages = Math.min(first?.pagination?.total_pages || 1, 20);
      for (let p = 2; p <= totalPages; p++) {
        const next = await managerService.getVisitsPaginated(user?.id, user?.role, { page: p, page_size: 100, status: filter, search, sort, order });
        if (Array.isArray(next?.items)) allItems.push(...next.items);
      }
      return {
        items: allItems,
        pagination: { page: 1, page_size: allItems.length || pageSize, total: allItems.length, total_pages: 1 },
      };
    },
    enabled: !!user?.id,
    placeholderData: keepPreviousData,
  });
  const visits = visitsResult?.items || [];

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    if (q) {
      setSearch(q);
    }
  }, []);

  const handleAction = async (id: string, status: string) => {
    const targetVisit = detailVisit?.id === id ? detailVisit : visits.find((v: any) => v.id === id);
    const existingPhotos = targetVisit ? parseVisitContent(targetVisit).photos : [];
    const hasUploadedPhoto = Boolean(selectedPhoto[id] || selectedPhotoPath[id] || existingPhotos.length > 0);
    if (status === 'completed' && !hasUploadedPhoto) {
      return toast.error('Please upload or capture a field photo before marking this visit as completed.');
    }
    const rawFarmerAcres = targetVisit?.verified_acres ?? targetVisit?.crop_acres ?? targetVisit?.farmer_acres ?? targetVisit?.acres;
    const parsedFarmerAcres = rawFarmerAcres != null && rawFarmerAcres !== '' ? parseFloat(String(rawFarmerAcres)) : undefined;
    const acresVal = parsedFarmerAcres !== undefined && !isNaN(parsedFarmerAcres) && parsedFarmerAcres > 0 ? parsedFarmerAcres : undefined;
    setCompletingId(id);
    try {
      const baseNote = (visitReportText[id] || '').trim() || 'Farm visit verified and completed';
      const preservedPhotoNotes = existingPhotos
        .filter((u) => !baseNote.includes(u) && u !== selectedPhoto[id])
        .map((u) => `\n[Field Photo]: ${u}`)
        .join('');
      const photoUrlNote =
        selectedPhoto[id] && /^https?:\/\//i.test(selectedPhoto[id]) && !baseNote.includes(selectedPhoto[id])
          ? `\n[Field Photo]: ${selectedPhoto[id]}`
          : '';
      const resolvedLocation =
        selectedPhotoLocation[id] ||
        targetVisit?.visit_location ||
        targetVisit?.farmer_village ||
        targetVisit?.crop_address ||
        '';
      const locNote = resolvedLocation ? `\n[Visit Location]: ${resolvedLocation}` : '';
      const reportNote = `${baseNote}${preservedPhotoNotes}${photoUrlNote}${locNote}`;
      const resolvedImagePath =
        selectedPhotoPath[id] ||
        selectedPhoto[id] ||
        targetVisit?.image_path ||
        targetVisit?.photo_url ||
        targetVisit?.image_url ||
        existingPhotos[0] ||
        null;
      const visitData: any = {
        status,
        actual_date: new Date().toISOString().split('T')[0],
        ...(acresVal !== undefined ? { verified_acres: acresVal } : {}),
        report: reportNote,
        diagnosis: visitDiagnosis[id] || null,
        ...(resolvedImagePath ? { image_path: resolvedImagePath } : {}),
      };
      await managerService.updateVisit(id, visitData, user?.id);
      toast.success('Visit marked as ' + formatVisitStatus(status));
      stopCamera();
      setSelectedPhoto(prev => { const n = { ...prev }; delete n[id]; return n; });
      setSelectedPhotoPreview(prev => { const n = { ...prev }; delete n[id]; return n; });
      setSelectedPhotoPath(prev => { const n = { ...prev }; delete n[id]; return n; });
      setSelectedPhotoLocation(prev => { const n = { ...prev }; delete n[id]; return n; });
      setVisitReportText(prev => { const n = { ...prev }; delete n[id]; return n; });
      setVisitAcres(prev => { const n = { ...prev }; delete n[id]; return n; });
      setVisitDiagnosis(prev => { const n = { ...prev }; delete n[id]; return n; });
      setDetailVisit((prev: any) =>
        prev && prev.id === id
          ? {
              ...prev,
              status,
              actual_date: visitData.actual_date,
              verified_acres: acresVal ?? prev.verified_acres,
              report: reportNote,
              diagnosis: visitData.diagnosis,
              image_url: selectedPhoto[id] || prev.image_url,
            }
          : prev
      );
      queryClient.invalidateQueries({ queryKey: ['admin-visits'] });
    } catch (err: any) {
      toast.error(err.message || t('action_failed'));
    } finally {
      setCompletingId(null);
    }
  };

  const openRescheduleModal = (visit: any) => {
    setRescheduleVisit(visit);
    setRescheduleDate(visit?.scheduled_date ? String(visit.scheduled_date).slice(0, 10) : '');
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleVisit) return;
    if (!rescheduleDate) {
      toast.error('Please select a new visit date');
      return;
    }
    setRescheduling(true);
    try {
      await managerService.scheduleVisit(
        {
          visit_id: rescheduleVisit.id,
          scheduled_date: rescheduleDate,
          staff_id: rescheduleVisit.staff_id || rescheduleVisit.admin_id || undefined,
        },
        user?.id,
        user?.role
      );
      toast.success('Visit rescheduled successfully');
      setRescheduledDates(prev => {
        const next = { ...prev, [rescheduleVisit.id]: rescheduleDate };
        try {
          window.localStorage.setItem('agriflow_rescheduled_visits', JSON.stringify(next));
        } catch {}
        return next;
      });
      queryClient.setQueriesData({ queryKey: ['admin-visits'] }, (old: any) => {
        if (!old || !Array.isArray(old.items)) return old;
        return {
          ...old,
          items: old.items.map((item: any) =>
            item.id === rescheduleVisit.id ? { ...item, scheduled_date: rescheduleDate } : item
          ),
        };
      });
      if (detailVisit?.id === rescheduleVisit.id) {
        setDetailVisit((prev: any) => prev ? { ...prev, scheduled_date: rescheduleDate } : prev);
      }
      setRescheduleVisit(null);
      queryClient.invalidateQueries({ queryKey: ['admin-visits'] });
    } catch (err: any) {
      toast.error(err.message || 'Failed to reschedule visit');
    } finally {
      setRescheduling(false);
    }
  };

  const openAddModal = async () => {
    try {
      const data = await managerService.getActiveCrops();
      setActiveCrops(Array.isArray(data) ? data : (data?.crops || []));
      setAddForm({ crop_id: '', farmer_id: '', admin_id: '', visit_month: '', scheduled_date: '' });
      setShowAddModal(true);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load active crops');
    }
  };

  const handleAddVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string | null> = {};
    if (!addForm.crop_id) {
      nextErrors.crop_id = 'Please select a crop & farmer.';
    }
    const vm = Number(addForm.visit_month);
    if (!addForm.visit_month || !Number.isInteger(vm) || vm < 1 || vm > 6) {
      nextErrors.visit_month = 'Visit number must be between 1 and 6.';
    }
    if (!addForm.scheduled_date) {
      nextErrors.scheduled_date = 'Please select a scheduled date.';
    }
    setAddErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }
    setAdding(true);
    try {
      await managerService.scheduleVisit(addForm, user?.id, user?.role);
      toast.success('Visit scheduled successfully');
      setAddErrors({});
      setShowAddModal(false);
      queryClient.invalidateQueries({ queryKey: ['admin-visits'] });
    } catch (err: any) {
      toast.error(err.message || 'Failed to schedule visit');
    } finally {
      setAdding(false);
    }
  };

  const handleAssignManager = async (visitId: string, managerId: string) => {
    try {
      await managerService.assignStaffToVisit(visitId, managerId || null);
      toast.success('Manager assigned successfully');
      queryClient.invalidateQueries({ queryKey: ['admin-visits'] });
      if (detailVisit?.id === visitId) {
        const manager = managers.find(m => String(m.id || '') === managerId);
        setDetailVisit((prev: any) => ({
          ...prev,
          admin_id: managerId || null,
          staff_id: managerId || null,
          manager_name: manager?.name || 'Unassigned',
          manager_phone: manager?.phone || ''
        }));
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to assign manager');
    }
  };

  const haversineKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const geocodeAddress = async (address: string) => {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1`,
      { headers: { 'Accept-Language': 'en' } }
    );
    const data = await res.json();
    if (!data.length) return null;
    return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) };
  };

  const GEOFENCE_RADIUS_KM = 0.5;

  const getExifOrientation = (file: File): Promise<number> =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as ArrayBuffer;
        const view = new DataView(result);
        if (view.getUint16(0, false) !== 0xFFD8) return resolve(1);
        const length = view.byteLength;
        let offset = 2;
        while (offset < length) {
          const marker = view.getUint16(offset, false);
          offset += 2;
          if (marker === 0xFFE1) {
            if (view.getUint32(offset += 2, false) !== 0x45786966) return resolve(1);
            const little = view.getUint16(offset += 6, false) === 0x4949;
            offset += view.getUint32(offset + 4, little);
            const tags = view.getUint16(offset, little);
            offset += 2;
            for (let i = 0; i < tags; i++) {
              if (view.getUint16(offset + i * 12, little) === 0x0112)
                return resolve(view.getUint16(offset + i * 12 + 8, little));
            }
          } else if ((marker & 0xFF00) !== 0xFF00) break;
          else offset += view.getUint16(offset, false);
        }
        resolve(1);
      };
      reader.readAsArrayBuffer(file.slice(0, 64 * 1024));
    });

  const stampImageWithLocation = (dataUrl: string, { latitude, longitude, accuracy, address }: any, orientation: number): Promise<string> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const swap = orientation >= 5 && orientation <= 8;
        const w = swap ? img.height : img.width;
        const h = swap ? img.width : img.height;

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(dataUrl);

        const transforms: Record<number, number[]> = {
          2: [-1,0,0,1,w,0], 3: [-1,0,0,-1,w,h], 4: [1,0,0,-1,0,h],
          5: [0,1,1,0,0,0],  6: [0,1,-1,0,h,0],  7: [0,-1,-1,0,h,w],
          8: [0,-1,1,0,0,w],
        };
        if (transforms[orientation]) {
          const [a,b,c,d,e,f] = transforms[orientation];
          ctx.transform(a,b,c,d,e,f);
        }
        ctx.drawImage(img, 0, 0);
        ctx.setTransform(1,0,0,1,0,0);

        const lines = [
          `Lat: ${latitude.toFixed(6)}`,
          `Lng: ${longitude.toFixed(6)}`,
          accuracy ? `Acc: \u00b1${accuracy.toFixed(0)}m` : null,
          address ? `Farm: ${address}` : null,
          new Date().toLocaleString('en-IN'),
        ].filter(Boolean) as string[];

        const fontSize = Math.max(16, Math.round(w * 0.025));
        const pad = Math.round(fontSize * 0.7);
        const lineH = fontSize + pad;
        const boxH = lines.length * lineH + pad * 2;

        ctx.fillStyle = 'rgba(0,0,0,0.62)';
        ctx.fillRect(0, h - boxH, w, boxH);

        ctx.font = `bold ${fontSize}px monospace`;
        ctx.fillStyle = '#ffffff';
        lines.forEach((line, i) => {
          ctx.fillText(line, pad, h - boxH + pad + fontSize + i * lineH);
        });

        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.src = dataUrl;
    });

  const normalizeImageToJpeg = (dataUrl: string, orientation = 1): Promise<string> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const swap = orientation >= 5 && orientation <= 8;
        const w = swap ? img.height : img.width;
        const h = swap ? img.width : img.height;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { resolve(dataUrl); return; }
        const transforms: Record<number, [number, number, number, number, number, number]> = {
          2: [-1, 0, 0, 1, w, 0],
          3: [-1, 0, 0, -1, w, h],
          4: [1, 0, 0, -1, 0, h],
          5: [0, 1, 1, 0, 0, 0],
          6: [0, 1, -1, 0, w, 0],
          7: [0, -1, -1, 0, w, h],
          8: [0, -1, 1, 0, 0, h],
        };
        if (transforms[orientation]) {
          const [a, b, c, d, e, f] = transforms[orientation];
          ctx.transform(a, b, c, d, e, f);
        }
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>, id: string, cropAddress?: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be under 5MB');

    setUploadingPhoto(prev => ({ ...prev, [id]: true }));

    let gpsCoords: any = null;

    try {
      const pos: any = await new Promise((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 6000 })
      );
      gpsCoords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy };
    } catch {
      // Location optional when uploading from gallery
    }

    try {
      const orientation = await getExifOrientation(file);
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          let imageData = reader.result as string;
          if (gpsCoords) {
            imageData = await stampImageWithLocation(imageData, { ...gpsCoords, address: cropAddress }, orientation);
            const accText = gpsCoords.accuracy ? ` (±${Math.round(gpsCoords.accuracy)}m)` : '';
            setSelectedPhotoLocation(prev => ({
              ...prev,
              [id]: `${gpsCoords.latitude.toFixed(6)}, ${gpsCoords.longitude.toFixed(6)}${accText}`,
            }));
          } else {
            imageData = await normalizeImageToJpeg(imageData, orientation);
          }
          setSelectedPhotoPreview(prev => ({ ...prev, [id]: imageData }));
          const uploadRes = await storageService.uploadBase64(imageData, 'visit');
          setSelectedPhoto(prev => ({ ...prev, [id]: uploadRes.url || imageData }));
          if (uploadRes.object_path || uploadRes.filename) {
            setSelectedPhotoPath(prev => ({ ...prev, [id]: uploadRes.object_path || uploadRes.filename }));
          }
          toast.success('Photo uploaded!');
        } catch (err: any) {
          setSelectedPhotoPreview(prev => { const n = { ...prev }; delete n[id]; return n; });
          toast.error(err?.message || 'Photo upload failed');
        } finally {
          setUploadingPhoto(prev => ({ ...prev, [id]: false }));
          e.target.value = '';
        }
      };
      reader.onerror = () => {
        setUploadingPhoto(prev => ({ ...prev, [id]: false }));
        toast.error('Failed to read image file');
      };
      reader.readAsDataURL(file);
    } catch {
      setUploadingPhoto(prev => ({ ...prev, [id]: false }));
    }
  };

  const openLiveCamera = async (id: string) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error('Live camera is unavailable in this browser. Use Upload Image instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraOpenForId(id);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      toast.error('Could not access camera. Please allow camera permission or use Upload Image.');
    }
  };

  const captureLivePhoto = async (id: string, cropAddress?: string) => {
    if (!videoRef.current) return;
    setCameraBusy(true);
    setUploadingPhoto(prev => ({ ...prev, [id]: true }));
    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      let imageData = canvas.toDataURL('image/jpeg', 0.88);
      stopCamera();

      try {
        const pos: any = await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 6000 })
        );
        const gpsCoords = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        imageData = await stampImageWithLocation(imageData, { ...gpsCoords, address: cropAddress }, 1);
        const accText = gpsCoords.accuracy ? ` (±${Math.round(gpsCoords.accuracy)}m)` : '';
        setSelectedPhotoLocation(prev => ({
          ...prev,
          [id]: `${gpsCoords.latitude.toFixed(6)}, ${gpsCoords.longitude.toFixed(6)}${accText}`,
        }));
      } catch {
        // Location optional when capturing live photo
      }

      setSelectedPhotoPreview(prev => ({ ...prev, [id]: imageData }));
      const uploadRes = await storageService.uploadBase64(imageData, 'visit');
      setSelectedPhoto(prev => ({ ...prev, [id]: uploadRes.url || imageData }));
      if (uploadRes.object_path || uploadRes.filename) {
        setSelectedPhotoPath(prev => ({ ...prev, [id]: uploadRes.object_path || uploadRes.filename }));
      }
      toast.success('Photo captured and uploaded!');
    } catch {
      toast.error('Failed to capture photo');
    } finally {
      setCameraBusy(false);
      setUploadingPhoto(prev => ({ ...prev, [id]: false }));
    }
  };

  const allDateFiltered = useMemo(() => {
    const base = visits.filter((v: any) => {
      if (!dateFrom && !dateTo) return true;
      const candidates = [
        rescheduledDates[v.id],
        v.scheduled_date,
        v.actual_date,
      ]
        .filter(Boolean)
        .map((d) => String(d).slice(0, 10));
      if (candidates.length === 0) return false;
      return candidates.some((visitDateStr) => {
        if (dateFrom && visitDateStr < dateFrom) return false;
        if (dateTo && visitDateStr > dateTo) return false;
        return true;
      });
    });
    if (!focusId) return base;
    const exact = base.filter((v: any) => String(v.id) === String(focusId));
    return exact.length > 0 ? exact : base;
  }, [visits, dateFrom, dateTo, focusId, rescheduledDates]);

  const filtered = useMemo(() => {
    if (!hasDateFilter) return allDateFiltered;
    const start = (page - 1) * pageSize;
    return allDateFiltered.slice(start, start + pageSize);
  }, [allDateFiltered, hasDateFilter, page, pageSize]);

  const pagination = hasDateFilter
    ? {
        page,
        page_size: pageSize,
        total: allDateFiltered.length,
        total_pages: Math.max(1, Math.ceil(allDateFiltered.length / pageSize)),
      }
    : (visitsResult?.pagination || { page, page_size: pageSize, total: visits.length, total_pages: 1 });

  useEffect(() => {
    if (!focusId) return;
    const match = visits.find((v: any) => String(v.id) === String(focusId));
    if (match) setDetailVisit(match);
  }, [focusId, visits]);

  const getResolvedAcres = (v: any): number | null => {
    const raw = v?.verified_acres ?? v?.crop_acres ?? v?.farmer_acres ?? v?.acres;
    if (raw == null || raw === '') return null;
    const num = parseFloat(String(raw));
    return !isNaN(num) && num > 0 ? num : null;
  };

  const totalDisplayedAcres = useMemo(() => {
    return allDateFiltered.reduce((sum: number, v: any) => {
      return sum + (getResolvedAcres(v) ?? 0);
    }, 0);
  }, [allDateFiltered]);

  const statusBadge = (s: string) =>
    ({ scheduled: 'badge-blue', pending_review: 'badge-yellow', pending: 'badge-yellow', completed: 'badge-green', cancelled: 'badge-red' }[s] || 'badge-gray');

  const counts: Record<string, number> = {
    all: visits.length,
    scheduled: visits.filter((v: any) => v.status === 'scheduled').length,
    pending_review: visits.filter((v: any) => v.status === 'pending_review' || v.status === 'pending').length,
    completed: visits.filter((v: any) => v.status === 'completed').length,
  };

  return (
    <div className="animate-fade-in">
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          {...previewOverlayProps}
        >
          <div className="relative max-w-lg w-full mx-4" {...previewContentProps}>
            <button
              type="button"
              onClick={() => setPreviewPhoto(null)}
              aria-label="Close photo preview"
              className="absolute -top-10 right-0 text-white/80 hover:text-white"
            >
              <X size={28} />
            </button>
            <img src={previewPhoto} alt="Farm visit" loading="lazy" decoding="async" className="w-full rounded-2xl shadow-2xl" />
          </div>
        </div>
      )}

      <div className="page-header flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="min-w-0">
          <h1 className="page-title">{t('farm_visits')}</h1>
          <p className="page-subtitle">{t('farm_visits_desc')}</p>
        </div>
        {(isSuperAdmin || user?.role === 'manager' || user?.role === 'admin') && (
          <button type="button" onClick={openAddModal} className="btn-primary flex items-center gap-2 py-2 shrink-0">
            <Plus size={16} /> {t('schedule_visit')}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); resetPage(); }}
            placeholder={t('search_visits_placeholder')}
            className="input-field pl-10"
          />
        </div>
        <div className="tab-nav scroll-snap-x mb-0 flex-shrink-0">
          {[
            { key: 'all', label: t('all') },
            { key: 'scheduled', label: t('scheduled') },
            { key: 'pending_review', label: t('pending_review') },
            { key: 'completed', label: t('completed') },
          ].map(({ key, label }) => (
            <button
              key={key}
              type="button"
              className={`tab-btn scroll-snap-item ${filter === key ? 'active' : ''}`}
              onClick={() => { setFilter(key); resetPage(); }}
            >
              {label}
              {counts[key] > 0 && (
                <span className={`ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${filter === key ? 'bg-white/30 text-white' : 'bg-gray-200 text-gray-600'}`}>
                  {counts[key]}
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs">
            <Calendar size={13} className="text-gray-400 shrink-0" />
            <input
              type="date"
              aria-label="From date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); resetPage(); }}
              className="bg-transparent text-gray-700 focus:outline-none text-xs"
            />
            <span className="text-gray-400">to</span>
            <input
              type="date"
              aria-label="To date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); resetPage(); }}
              className="bg-transparent text-gray-700 focus:outline-none text-xs"
            />
            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => { setDateFrom(''); setDateTo(''); resetPage(); }}
                aria-label="Clear custom date range"
                className="text-gray-400 hover:text-gray-600 ml-0.5"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold whitespace-nowrap">
            {t('total_acres')}: {totalDisplayedAcres.toLocaleString('en-IN', { maximumFractionDigits: 2 })} {t('acres_lower')}
          </div>
        </div>
      </div>

      {isError ? (
        <div className="glass-card p-8 text-center text-red-600 space-y-3">
          <p className="font-semibold">Failed to load farm visits. Please try again.</p>
          <button type="button" onClick={() => refetch()} className="btn-primary text-sm">Retry</button>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-5">
        {loading ? (
          <GridSkeleton count={6} />
        ) : filtered.length === 0 ? (
          <div className="col-span-full text-center py-12 text-gray-400 space-y-2">
            <p>{t('no_visits_found')}</p>
            {(search || filter !== 'all' || dateFrom || dateTo || focusId) && (
              <button type="button" onClick={() => { setSearch(''); setFilter('all'); setDateFrom(''); setDateTo(''); clearFocus(); resetPage(); }} className="text-xs font-semibold text-primary-600 hover:underline">
                Clear filters
              </button>
            )}
          </div>
        ) : (
          filtered.map((v: any) => {
            const isCompleted = v.status === 'completed';
            const dateLabel = isCompleted ? t('visited_on', 'Visited on') : t('scheduled_for', 'Scheduled for');
            const dateValue = isCompleted ? (v.actual_date || v.scheduled_date) : v.scheduled_date;
            const { notes, photos, location } = parseVisitContent(v);
            return (
              <div key={v.id} className="glass-card p-4 sm:p-5 hover-lift flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  {/* Top status & month row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`badge ${statusBadge(v.status)}`}>{translateStatus(t, v.status)}</span>
                      {(v.status === 'scheduled' || v.status === 'pending_review' || v.status === 'pending') && v.scheduled_date && (
                        <DaysChip dateStr={v.scheduled_date} />
                      )}
                    </div>
                    <span className="text-xs font-semibold text-gray-600 bg-gray-100 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                      {t('month', 'Month')} {v.visit_month}
                    </span>
                  </div>

                  {/* Farmer identity */}
                  <div>
                    <h3 className="font-bold text-gray-900 text-base leading-snug truncate">{localizeName(v.farmer_name, i18n.language) || t('farmer', 'Farmer')}</h3>
                    <div className="mt-1 space-y-0.5 text-xs text-gray-500">
                      {v.farmer_phone && (
                        <p className="flex items-center gap-1.5">
                          <Phone size={12} className="text-gray-400 shrink-0" />
                          <span>{v.farmer_phone}</span>
                        </p>
                      )}
                      {v.crop_address && (
                        <p className="flex items-center gap-1.5">
                          <MapPin size={12} className="text-gray-400 shrink-0" />
                          <span className="truncate" title={v.crop_address}>{localizeAddress(v.crop_address, i18n.language)}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Crop & Date compact summary */}
                  <div className="bg-primary-50/70 px-3 py-2.5 rounded-xl border border-primary-100 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-gray-500">{t('crop_label', 'Crop')}</span>
                      <span className={`font-semibold ${v.crop_type ? 'text-gray-800' : 'text-gray-400 italic'}`}>
                        {v.crop_type ? localizeApiValue(t, v.crop_type, i18n.language) : t('crop_not_specified', 'Crop not specified')}
                      </span>
                    </div>
                    {dateValue && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-gray-500">{dateLabel}</span>
                        <span className={`font-semibold ${isCompleted ? 'text-green-700' : 'text-blue-700'}`}>
                          {formatLocalizedDate(dateValue, i18n.language)}
                        </span>
                      </div>
                    )}
                    {!isCompleted && rescheduledDates[v.id] && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-gray-500">{t('rescheduled_date', 'Rescheduled Date')}</span>
                        <span className="font-semibold text-amber-700">
                          {formatLocalizedDate(rescheduledDates[v.id], i18n.language)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Compact indicator for completed/notes/attachments without raw URLs */}
                  {(v.diagnosis || notes || photos.length > 0 || location) && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {v.diagnosis && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200/70">
                            <DynamicFreeText value={v.diagnosis} recordId={`${v.id}-diag`} />
                          </span>
                        )}
                        {notes && (
                          <span className="text-gray-500 truncate max-w-full" title={notes}>
                            <DynamicFreeText value={notes} recordId={`${v.id}-notes`} />
                          </span>
                        )}
                        {photos.length > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-medium">
                            <ImageIcon size={11} /> {localizeApiValue(t, `${photos.length} photo${photos.length > 1 ? 's' : ''}`, i18n.language)}
                          </span>
                        )}
                        {location && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-medium" title={location}>
                            <MapPin size={11} /> {localizeAddress(location, i18n.language)}
                          </span>
                        )}
                      </div>
                      {isCompleted && photos.length > 0 && (
                        <VisitCardPhoto photoUrl={photos[0]} onPreview={setPreviewPhoto} />
                      )}
                    </div>
                  )}
                </div>

                {/* Consistent Card Footer */}
                <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-gray-400 truncate">
                    {v.manager_name ? `${t('manager_colon', 'Manager:')} ${localizeName(v.manager_name, i18n.language)}` : t('unassigned', 'Unassigned')}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {(v.status === 'scheduled' || v.status === 'pending_review' || v.status === 'pending') &&
                      (isSuperAdmin || user?.role === 'manager' || user?.role === 'admin') && (
                      <>
                        <button
                          type="button"
                          onClick={() => openRescheduleModal(v)}
                          className="text-xs bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 px-2.5 py-1.5 rounded-lg font-semibold transition-colors"
                        >
                          {t('reschedule')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailVisit(v)}
                          className="text-xs bg-emerald-600 text-white hover:bg-emerald-700 px-2.5 py-1.5 rounded-lg font-semibold transition-colors"
                        >
                          {t('complete')}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setDetailVisit(v)}
                      className="text-xs bg-primary-600 text-white hover:bg-primary-700 px-2.5 py-1.5 rounded-lg font-semibold transition-colors"
                    >
                      {t('view_details')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
      )}

      {!loading && !isError && (
        <div className="mt-6 glass-card overflow-hidden">
          <PaginationBar
            page={pagination.page}
            pageSize={pagination.page_size}
            total={pagination.total}
            totalPages={pagination.total_pages}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            isFetching={isFetching}
            pageSizeOptions={[6, 12, 24, 48]}
          />
        </div>
      )}

      {showAddModal && (
        <div className="modal-overlay" {...addOverlayProps}>
          <div className="modal-content" {...addContentProps}>
            <div className="modal-header">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center text-primary-600">
                  <Calendar size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-800">Schedule Farm Visit</h3>
                  <p className="text-xs text-gray-500">Manually schedule a visit for a farmer</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowAddModal(false)} aria-label="Close schedule visit modal" className="btn-icon"><X size={18} /></button>
            </div>
            
            <form onSubmit={handleAddVisit} noValidate className="modal-body space-y-4">
              <div>
                <label className="label">Select Crop &amp; Farmer *</label>
                <SearchableSelect
                  ariaLabel="Select Crop and Farmer"
                  value={addForm.crop_id}
                  placeholder="-- Choose an active crop --"
                  searchPlaceholder="Search farmer or crop..."
                  hasError={!!addErrors.crop_id}
                  options={activeCrops.map((c: any) => {
                    const cropKey = String(c.id || c.crop_id || '');
                    return {
                      value: cropKey,
                      label: `${c.farmer_name || 'Farmer'} - ${c.crop_type} (${c.acres} acres)`,
                      sublabel: c.sowing_date ? `Sowed ${c.sowing_date}` : undefined,
                    };
                  })}
                  onChange={(val) => {
                    const crop = activeCrops.find((c: any) => String(c.id || c.crop_id || '') === val);
                    const cropVisits = crop ? visits.filter((v: any) => v.crop_type === crop.crop_type && v.farmer_id === crop.farmer_id) : [];
                    const nextVisit = Math.min(6, cropVisits.length + 1);
                    setAddForm(f => ({
                      ...f,
                      crop_id: val,
                      farmer_id: crop ? crop.farmer_id : '',
                      visit_month: nextVisit.toString(),
                    }));
                    setAddErrors(prev => ({ ...prev, crop_id: null }));
                  }}
                />
                <FieldError error={addErrors.crop_id} />
              </div>

              {isSuperAdmin && (
                <div>
                  <label className="label">Assign Manager (Optional)</label>
                  <SearchableSelect
                    ariaLabel="Assign Manager"
                    value={addForm.admin_id}
                    placeholder="-- Unassigned --"
                    emptyOptionLabel="-- Unassigned --"
                    searchPlaceholder="Search manager by name..."
                    options={managers.map((m: any) => ({
                      value: String(m.id),
                      label: m.name || 'Manager',
                      sublabel: m.phone || undefined,
                    }))}
                    onChange={(val) => setAddForm(f => ({ ...f, admin_id: val }))}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Visit Number *</label>
                  <input 
                    type="number" 
                    min="1" 
                    max="6"
                    className={`input-field ${addErrors.visit_month ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    placeholder="1–6"
                    value={addForm.visit_month}
                    onChange={e => {
                      setAddForm(f => ({ ...f, visit_month: e.target.value }));
                      setAddErrors(prev => ({ ...prev, visit_month: null }));
                    }}
                    required
                  />
                  <FieldError error={addErrors.visit_month} />
                </div>
                <div>
                  <label className="label">Scheduled Date *</label>
                  <input 
                    type="date" 
                    min={new Date().toISOString().split('T')[0]}
                    className={`input-field ${addErrors.scheduled_date ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    value={addForm.scheduled_date}
                    onChange={e => {
                      setAddForm(f => ({ ...f, scheduled_date: e.target.value }));
                      setAddErrors(prev => ({ ...prev, scheduled_date: null }));
                    }}
                    required
                  />
                  <FieldError error={addErrors.scheduled_date} />
                </div>
              </div>
            </form>

            <div className="modal-footer">
              <button type="button" onClick={() => setShowAddModal(false)} className="btn-ghost">Cancel</button>
              <button type="button" onClick={handleAddVisit} disabled={adding} className="btn-primary flex items-center gap-2">
                {adding ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle size={16} />}
                {adding ? 'Scheduling...' : 'Schedule Visit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {detailVisit && (() => {
        const { notes, photos, location } = parseVisitContent(detailVisit);
        const canComplete = detailVisit.status === 'pending_review' || detailVisit.status === 'pending' || detailVisit.status === 'scheduled';
        return (
        <div className="modal-overlay" {...detailOverlayProps}>
          <div className="modal-content max-w-2xl w-full mx-4 max-h-[90vh] flex flex-col overflow-hidden" {...detailContentProps}>
            <div className="modal-header shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center text-primary-600">
                  <MapPin size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-800">Visit Details</h3>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                    <span className={`badge ${statusBadge(detailVisit.status)}`}>{formatVisitStatus(detailVisit.status)}</span>
                    {canComplete && detailVisit.scheduled_date && <DaysChip dateStr={detailVisit.scheduled_date} />}
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => setDetailVisit(null)} aria-label="Close visit detail modal" className="btn-icon"><X size={18} /></button>
            </div>
            
            <div className="modal-body flex-1 overflow-y-auto space-y-4 p-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 flex flex-col">
                  <h4 className="font-bold text-gray-800 mb-3 text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin size={13} className="text-primary-600" /> Farmer Details
                  </h4>
                  <dl className="space-y-2 text-sm flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-gray-500 shrink-0">{t('name', 'Name')}</dt>
                      <dd className="font-semibold text-gray-900 text-right">{localizeName(detailVisit.farmer_name, i18n.language) || 'N/A'}</dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-gray-500 shrink-0">{t('phone_label', 'Phone')}</dt>
                      <dd className="text-gray-700 text-right tabular-nums">{detailVisit.farmer_phone || 'N/A'}</dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-gray-500 shrink-0">{t('crop_label', 'Crop')}</dt>
                      <dd className="text-gray-700 text-right">{detailVisit.crop_type ? localizeApiValue(t, detailVisit.crop_type, i18n.language) : t('crop_not_specified', 'Crop not specified')}</dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-gray-500 shrink-0">{t('sowing_date', 'Sowed')}</dt>
                      <dd className="text-gray-700 text-right">{detailVisit.sowing_date ? formatLocalizedDate(detailVisit.sowing_date, i18n.language) : 'N/A'}</dd>
                    </div>
                    {(() => {
                      const resolvedAcres = getResolvedAcres(detailVisit);
                      return (
                        <div className="flex items-start justify-between gap-3">
                          <dt className="text-gray-500 shrink-0">{t('acres_label', 'Acres')}</dt>
                          <dd className={`text-right tabular-nums ${resolvedAcres != null ? 'font-semibold text-gray-900' : 'text-amber-700 font-medium text-xs'}`}>
                            {resolvedAcres != null
                              ? `${resolvedAcres} ${t('acres_lower', 'acres')}`
                              : t('acres_not_registered', 'Not registered — register in Farmer profile')}
                          </dd>
                        </div>
                      );
                    })()}
                    <div className="flex items-start justify-between gap-3 pt-1 border-t border-gray-200/70">
                      <dt className="text-gray-500 shrink-0">{t('address', 'Address')}</dt>
                      <dd className="text-gray-700 text-right break-words">{detailVisit.crop_address ? localizeAddress(detailVisit.crop_address, i18n.language) : 'N/A'}</dd>
                    </div>
                  </dl>
                </div>

                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 flex flex-col">
                  <h4 className="font-bold text-gray-800 mb-3 text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <Phone size={13} className="text-primary-600" /> Manager &amp; Schedule
                  </h4>
                  <dl className="space-y-2 text-sm flex-1">
                    {isSuperAdmin ? (
                      <div className="flex flex-col gap-1 pb-1">
                        <dt className="text-gray-500 text-xs">Assign Manager</dt>
                        <dd>
                          <select
                            className="input-field py-1.5 px-2.5 text-sm"
                            value={detailVisit.staff_id || detailVisit.admin_id || ''}
                            onChange={(e) => handleAssignManager(detailVisit.id, e.target.value)}
                          >
                            <option value="">-- Unassigned --</option>
                            {managers.map((m: any) => (
                              <option key={m.id} value={m.id}>{m.name}</option>
                            ))}
                          </select>
                        </dd>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <dt className="text-gray-500 shrink-0">{t('manager', 'Manager')}</dt>
                        <dd className="font-semibold text-gray-900 text-right">{detailVisit.manager_name ? localizeName(detailVisit.manager_name, i18n.language) : t('unassigned', 'Unassigned')}</dd>
                      </div>
                    )}
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-gray-500 shrink-0">{t('phone_label', 'Phone')}</dt>
                      <dd className="text-gray-700 text-right tabular-nums">{detailVisit.manager_phone || 'N/A'}</dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-gray-500 shrink-0">{t('visit_month', 'Visit Month')}</dt>
                      <dd className="text-gray-700 text-right">{t('month', 'Month')} {detailVisit.visit_month}</dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-gray-500 shrink-0">{t('scheduled_for', 'Scheduled for')}</dt>
                      <dd className="text-gray-700 text-right">{detailVisit.scheduled_date ? formatLocalizedDate(detailVisit.scheduled_date, i18n.language) : 'N/A'}</dd>
                    </div>
                    {rescheduledDates[detailVisit.id] && (
                      <div className="flex items-start justify-between gap-3">
                        <dt className="text-gray-500 shrink-0">{t('rescheduled_date', 'Rescheduled Date')}</dt>
                        <dd className="text-amber-700 font-semibold text-right">{formatLocalizedDate(rescheduledDates[detailVisit.id], i18n.language)}</dd>
                      </div>
                    )}
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-gray-500 shrink-0">{t('visited_on', 'Visited on')}</dt>
                      <dd className="text-gray-700 text-right">{detailVisit.actual_date ? formatLocalizedDate(detailVisit.actual_date, i18n.language) : 'N/A'}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="bg-amber-50/70 p-4 rounded-xl border border-amber-200/80 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-gray-800 text-xs uppercase tracking-wider">Inspection Notes &amp; Diagnosis</h4>
                  {detailVisit.diagnosis && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                      {detailVisit.diagnosis}
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                  {notes || 'No inspection notes provided.'}
                </p>
                {detailVisit.recommendation && (
                  <p className="text-xs text-gray-600 pt-2 border-t border-amber-200/60">
                    <span className="font-semibold text-gray-700">Recommendation:</span> {detailVisit.recommendation}
                  </p>
                )}
              </div>

              <div>
                <h4 className="font-bold text-gray-800 mb-2.5 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <ImageIcon size={13} className="text-primary-600" /> Photo Attachments
                </h4>
                {photos.length > 0 ? (
                  <div className={`grid gap-3 ${photos.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 max-w-md'}`}>
                    {photos.map((photoUrl, idx) => (
                      <VisitAttachmentCard
                        key={photoUrl}
                        photoUrl={photoUrl}
                        index={idx}
                        onPreview={(url) => setPreviewPhoto(url)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="bg-gray-50 text-gray-400 text-sm py-6 rounded-xl border border-gray-200 border-dashed text-center">
                    No photo attached yet.
                  </div>
                )}
              </div>

              {location && (
                <div className="bg-emerald-50/70 px-4 py-3 rounded-xl border border-emerald-200/80 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-emerald-800 font-semibold">
                    <MapPin size={14} className="text-emerald-600 shrink-0" />
                    <span>Visit Location: {location}</span>
                  </div>
                </div>
              )}

              {canComplete && (
                <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-bold text-gray-800 text-sm">Complete Inspection &amp; Review</h4>
                    <button
                      type="button"
                      onClick={() => openRescheduleModal(detailVisit)}
                      className="text-xs bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-lg font-semibold transition-colors inline-flex items-center gap-1.5"
                    >
                      <Calendar size={13} /> Reschedule Date
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label text-xs">Health Diagnosis</label>
                      <select
                        value={visitDiagnosis[detailVisit.id] ?? ''}
                        onChange={e => setVisitDiagnosis(p => ({ ...p, [detailVisit.id]: e.target.value }))}
                        className="input-field min-h-[42px] py-2 leading-normal text-sm"
                      >
                        <option value="">Select diagnosis...</option>
                        <option value="Healthy">Healthy</option>
                        <option value="Pest Issue">Pest Issue</option>
                        <option value="Nutrient Deficiency">Nutrient Deficiency</option>
                        <option value="Water Stress">Water Stress</option>
                      </select>
                    </div>
                    {(() => {
                      const resolvedAcres = getResolvedAcres(detailVisit);
                      return (
                        <div>
                          <label className="label text-xs">{t('verified_acres', 'Verified Acres (From Farmer)')}</label>
                          <input
                            type="text"
                            readOnly
                            disabled
                            value={
                              resolvedAcres != null
                                ? `${resolvedAcres} ${t('acres_lower', 'acres')}`
                                : t('acres_not_registered', 'Not registered — register in Farmer profile')
                            }
                            className={`input-field min-h-[42px] py-2 text-sm cursor-not-allowed ${
                              resolvedAcres != null ? 'bg-gray-100 text-gray-700' : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          />
                        </div>
                      );
                    })()}
                  </div>
                  <div>
                    <label className="label text-xs">Inspection Notes / Observations</label>
                    <textarea
                      rows={3}
                      placeholder="Enter field observations..."
                      value={visitReportText[detailVisit.id] ?? ''}
                      onChange={e => setVisitReportText(p => ({ ...p, [detailVisit.id]: e.target.value }))}
                      className="input-field py-2 text-sm resize-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="flex-1 min-w-[140px] flex items-center justify-center gap-2 py-2.5 px-3 bg-blue-50 text-blue-700 rounded-xl cursor-pointer hover:bg-blue-100 transition-colors border border-blue-200 border-dashed text-xs font-semibold">
                      <Upload size={15} /> Upload Image
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload(e, detailVisit.id, detailVisit.crop_address)} />
                    </label>
                    <button
                      type="button"
                      onClick={() => openLiveCamera(detailVisit.id)}
                      className="flex-1 min-w-[140px] flex items-center justify-center gap-2 py-2.5 px-3 bg-green-50 text-green-700 rounded-xl hover:bg-green-100 transition-colors border border-green-200 border-dashed text-xs font-semibold"
                    >
                      <Camera size={15} /> Take Photo
                    </button>
                  </div>
                  {cameraOpenForId === detailVisit.id && (
                    <div className="p-3 bg-gray-900 rounded-xl space-y-2.5">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full max-h-60 rounded-lg bg-black object-cover"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="px-3 py-1.5 rounded-lg bg-gray-700 text-white text-xs font-semibold hover:bg-gray-600"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={cameraBusy}
                          onClick={() => captureLivePhoto(detailVisit.id, detailVisit.crop_address)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 disabled:opacity-60"
                        >
                          {cameraBusy ? 'Capturing...' : 'Capture Photo'}
                        </button>
                      </div>
                    </div>
                  )}
                  {uploadingPhoto[detailVisit.id] && (
                    <div className="flex items-center justify-center gap-2 py-2.5 bg-blue-50 rounded-xl">
                      <div className="w-4 h-4 border-2 border-blue-300 border-t-blue-600 rounded-full animate-spin" />
                      <span className="text-xs text-blue-600 font-medium">Uploading photo...</span>
                    </div>
                  )}
                  {(selectedPhoto[detailVisit.id] || selectedPhotoPreview[detailVisit.id]) && !uploadingPhoto[detailVisit.id] && (
                    <div
                      className="relative group cursor-pointer"
                      onClick={() => setPreviewPhoto(selectedPhotoPreview[detailVisit.id] || selectedPhoto[detailVisit.id])}
                    >
                      <img
                        src={selectedPhotoPreview[detailVisit.id] || selectedPhoto[detailVisit.id]}
                        alt="New farm visit photo"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (selectedPhotoPreview[detailVisit.id] && img.src !== selectedPhotoPreview[detailVisit.id]) {
                            img.src = selectedPhotoPreview[detailVisit.id];
                          }
                        }}
                        className="h-36 w-full object-contain rounded-xl border border-gray-200 bg-gray-50"
                      />
                      <button
                        type="button"
                        aria-label="Remove uploaded photo"
                        className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPhoto(p => { const n = { ...p }; delete n[detailVisit.id]; return n; });
                          setSelectedPhotoPreview(p => { const n = { ...p }; delete n[detailVisit.id]; return n; });
                          setSelectedPhotoPath(p => { const n = { ...p }; delete n[detailVisit.id]; return n; });
                          setSelectedPhotoLocation(p => { const n = { ...p }; delete n[detailVisit.id]; return n; });
                        }}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}
                  {!(selectedPhoto[detailVisit.id] || selectedPhotoPath[detailVisit.id] || photos.length > 0) && (
                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      A field photo (via Upload Image or Take Photo) is required before marking this visit as completed.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => handleAction(detailVisit.id, 'completed')}
                    disabled={
                      completingId === detailVisit.id ||
                      uploadingPhoto[detailVisit.id] ||
                      !(selectedPhoto[detailVisit.id] || selectedPhotoPath[detailVisit.id] || photos.length > 0)
                    }
                    className="btn-primary w-full flex justify-center items-center gap-2 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {completingId === detailVisit.id ? (
                      <div className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <CheckCircle size={15} />
                        Mark Visit Completed
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
            <div className="modal-footer shrink-0">
              <button type="button" onClick={() => { stopCamera(); setDetailVisit(null); }} className="btn-ghost">Close</button>
            </div>
          </div>
        </div>
        );
      })()}

      {rescheduleVisit && (
        <div className="modal-overlay" {...rescheduleOverlayProps}>
          <div className="modal-content max-w-md w-full" {...rescheduleContentProps}>
            <div className="modal-header">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                  <Calendar size={20} className="text-amber-700" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">Reschedule Farm Visit</h3>
                  <p className="text-xs text-gray-500">
                    {rescheduleVisit.farmer_name || 'Farmer'} {rescheduleVisit.farmer_phone ? `· ${rescheduleVisit.farmer_phone}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close reschedule modal"
                onClick={() => { if (!rescheduling) setRescheduleVisit(null); }}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleRescheduleSubmit} className="p-6 space-y-4">
              <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 text-xs space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">Crop</span>
                  <span className="font-semibold text-gray-800">{rescheduleVisit.crop_type || 'Crop not specified'}</span>
                </div>
                {rescheduleVisit.crop_address && (
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-500">Location</span>
                    <span className="text-gray-700 text-right truncate max-w-[220px]">{rescheduleVisit.crop_address}</span>
                  </div>
                )}
              </div>
              <div>
                <label className="label text-xs">New Scheduled Date *</label>
                <input
                  type="date"
                  required
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="input-field min-h-[42px] py-2"
                />
              </div>
              <div className="modal-footer pt-2">
                <button
                  type="button"
                  disabled={rescheduling}
                  onClick={() => setRescheduleVisit(null)}
                  className="btn-ghost"
                >
                  Cancel
                </button>
                <button type="submit" disabled={rescheduling} className="btn-primary flex items-center gap-2">
                  {rescheduling ? (
                    <div className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <Calendar size={15} /> Save New Date
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
