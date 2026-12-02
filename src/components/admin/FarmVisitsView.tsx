'use client';

import { useState, useEffect } from 'react';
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
import { GridSkeleton, PaginationBar } from '@/components/ui';
import { usePagination } from '@/hooks/usePagination';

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
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, setSortOrder } = usePagination(12, 'scheduled_date', 'asc');
  const [selectedPhoto, setSelectedPhoto] = useState<Record<string, string>>({});
  const [selectedPhotoPath, setSelectedPhotoPath] = useState<Record<string, string>>({});
  const [visitReportText, setVisitReportText] = useState<Record<string, string>>({});
  const [visitAcres, setVisitAcres] = useState<Record<string, string>>({});
  const [visitDiagnosis, setVisitDiagnosis] = useState<Record<string, string>>({});
  const [uploadingPhoto, setUploadingPhoto] = useState<Record<string, boolean>>({});
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [detailVisit, setDetailVisit] = useState<any>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [activeCrops, setActiveCrops] = useState<any[]>([]);
  const [addForm, setAddForm] = useState({ crop_id: '', farmer_id: '', admin_id: '', visit_month: '', scheduled_date: '' });
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!showAddModal && !detailVisit && !previewPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !adding) {
        setShowAddModal(false);
        setDetailVisit(null);
        setPreviewPhoto(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAddModal, detailVisit, previewPhoto, adding]);

  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';

  const { data: managersData } = useQuery<any>({
    queryKey: ['admin-managers'],
    queryFn: () => adminService.getManagers(),
    enabled: isSuperAdmin
  });
  const managers = Array.isArray(managersData) ? managersData : (managersData?.managers || []);

  const { data: visitsResult, isLoading: loading, isFetching, isError, refetch } = useQuery<any>({
    queryKey: ['admin-visits', user?.id, user?.role, page, pageSize, filter, search, sort, order],
    queryFn: () => managerService.getVisitsPaginated(user?.id, user?.role, { page, page_size: pageSize, status: filter, search, sort, order }),
    enabled: !!user?.id,
    placeholderData: keepPreviousData,
  });
  const visits = visitsResult?.items || [];
  const pagination = visitsResult?.pagination || { page, page_size: pageSize, total: visits.length, total_pages: 1 };

  const handleAction = async (id: string, status: string) => {
    const rawAcres = (visitAcres[id] || '').trim();
    if (rawAcres) {
      const parsed = parseFloat(rawAcres);
      if (isNaN(parsed) || parsed <= 0) {
        return toast.error('Verified acres must be greater than 0');
      }
    }
    const acresVal = rawAcres ? parseFloat(rawAcres) : undefined;
    setCompletingId(id);
    try {
      const reportNote = (visitReportText[id] || '').trim() || 'Farm visit verified and completed';
      const visitData: any = {
        status,
        actual_date: new Date().toISOString().split('T')[0],
        ...(acresVal !== undefined ? { verified_acres: acresVal } : {}),
        report: reportNote,
        diagnosis: visitDiagnosis[id] || null,
        image_path: selectedPhotoPath[id] || selectedPhoto[id] || null,
      };
      await managerService.updateVisit(id, visitData, user?.id);
      toast.success('Visit marked as ' + status);
      setSelectedPhoto(prev => { const n = { ...prev }; delete n[id]; return n; });
      setSelectedPhotoPath(prev => { const n = { ...prev }; delete n[id]; return n; });
      setVisitReportText(prev => { const n = { ...prev }; delete n[id]; return n; });
      queryClient.invalidateQueries({ queryKey: ['admin-visits'] });
    } catch (err: any) {
      toast.error(err.message || t('action_failed'));
    } finally {
      setCompletingId(null);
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
    if (!addForm.crop_id || !addForm.visit_month || !addForm.scheduled_date) return toast.error('All fields required');
    const vm = Number(addForm.visit_month);
    if (!Number.isInteger(vm) || vm < 1 || vm > 6) return toast.error('Visit month must be between 1 and 6');
    setAdding(true);
    try {
      await managerService.scheduleVisit(addForm, user?.id, user?.role);
      toast.success('Visit scheduled successfully');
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

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>, id: string, cropAddress?: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be under 5MB');

    setUploadingPhoto(prev => ({ ...prev, [id]: true }));

    let gpsCoords: any = null;

    try {
      const pos: any = await new Promise((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000 })
      );
      gpsCoords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy };

      if (cropAddress) {
        const farmCoords = await geocodeAddress(cropAddress);
        if (farmCoords) {
          const distKm = haversineKm(gpsCoords.latitude, gpsCoords.longitude, farmCoords.lat, farmCoords.lon);
          if (distKm > GEOFENCE_RADIUS_KM) {
            toast.error(`You are ${(distKm * 1000).toFixed(0)}m away from the farm. Must be within 500m to upload.`);
            setUploadingPhoto(prev => ({ ...prev, [id]: false }));
            e.target.value = '';
            return;
          }
        }
      }
    } catch {
      toast('Location unavailable — geofence skipped.', { icon: '⚠️' });
    }

    try {
      const orientation = await getExifOrientation(file);
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          let imageData = reader.result as string;
          if (gpsCoords) {
            imageData = await stampImageWithLocation(imageData, { ...gpsCoords, address: cropAddress }, orientation);
          }
          const uploadRes = await storageService.uploadBase64(imageData, 'visit');
          setSelectedPhoto(prev => ({ ...prev, [id]: uploadRes.url }));
          if (uploadRes.object_path || uploadRes.filename) {
            setSelectedPhotoPath(prev => ({ ...prev, [id]: uploadRes.object_path || uploadRes.filename }));
          }
          toast.success('Photo uploaded!');
        } catch {
          toast.error('Photo upload failed');
        } finally {
          setUploadingPhoto(prev => ({ ...prev, [id]: false }));
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setUploadingPhoto(prev => ({ ...prev, [id]: false }));
    }
  };

  const filtered = visits;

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
          onClick={() => setPreviewPhoto(null)}
        >
          <div className="relative max-w-lg w-full mx-4" onClick={e => e.stopPropagation()}>
            <button
              onClick={() => setPreviewPhoto(null)}
              className="absolute -top-10 right-0 text-white/80 hover:text-white"
            >
              <X size={28} />
            </button>
            <img src={previewPhoto} alt="Farm visit" loading="lazy" decoding="async" className="w-full rounded-2xl shadow-2xl" />
          </div>
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title">{t('farm_visits')}</h1>
          <p className="page-subtitle">{t('farm_visits_desc')}</p>
        </div>
        <div className="flex gap-3 items-center">
          <div className="text-xs text-gray-500 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl flex items-center gap-1.5 hidden sm:flex">
            <Bell size={13} className="text-amber-600" />
            <span>Farmers get notified <strong>2 days</strong> before each visit</span>
          </div>
          <button onClick={openAddModal} className="btn-primary flex items-center gap-2 py-2">
            <Plus size={16} /> Schedule Visit
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); resetPage(); }}
            placeholder="Search by farmer, crop or phone…"
            className="input-field pl-10"
          />
        </div>
        <div className="tab-nav scroll-snap-x mb-0 flex-shrink-0">
          {[
            { key: 'all', label: 'All' },
            { key: 'scheduled', label: 'Scheduled' },
            { key: 'pending_review', label: 'Pending Review' },
            { key: 'completed', label: 'Done' },
          ].map(({ key, label }) => (
            <button
              key={key}
              className={`tab-btn scroll-snap-item capitalize ${filter === key ? 'active' : ''}`}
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
        <select
          aria-label="Sort farm visits"
          value={`${sort}:${order}`}
          onChange={e => {
            const [s, o] = e.target.value.split(':');
            setSortOrder(s, o as 'asc' | 'desc');
          }}
          className="input-field w-full sm:w-44 py-2 text-xs flex-shrink-0"
        >
          <option value="scheduled_date:asc">Sort: Earliest Scheduled</option>
          <option value="scheduled_date:desc">Sort: Latest Scheduled</option>
          <option value="created_at:desc">Sort: Recently Created</option>
          <option value="status:asc">Sort: Status</option>
        </select>
      </div>

      {isError ? (
        <div className="glass-card p-8 text-center text-red-600 space-y-3">
          <p className="font-semibold">Failed to load farm visits. Please try again.</p>
          <button type="button" onClick={() => refetch()} className="btn-primary text-sm">Retry</button>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {loading ? (
          <GridSkeleton count={6} />
        ) : filtered.length === 0 ? (
          <div className="col-span-full text-center py-12 text-gray-400 space-y-2">
            <p>{t('no_visits_found')}</p>
            {(search || filter !== 'all') && (
              <button type="button" onClick={() => { setSearch(''); setFilter('all'); resetPage(); }} className="text-xs font-semibold text-primary-600 hover:underline">
                Clear filters
              </button>
            )}
          </div>
        ) : (
          filtered.map((v: any) => (
            <div key={v.id} className="glass-card p-5 hover-lift flex flex-col gap-0">
              <div className="flex justify-between items-start mb-3">
                <span className={`badge ${statusBadge(v.status)}`}>{v.status}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-2 py-1 rounded">Month {v.visit_month}</span>
                  {(v.status === 'scheduled' || v.status === 'pending_review' || v.status === 'pending') && v.scheduled_date && (
                    <DaysChip dateStr={v.scheduled_date} />
                  )}
                  <button 
                    onClick={() => setDetailVisit(v)} 
                    className="text-xs bg-primary-50 text-primary-600 hover:bg-primary-100 px-2 py-1 rounded font-medium flex items-center gap-1 transition-colors"
                  >
                    View Detail
                  </button>
                </div>
              </div>

              <h3 className="font-bold text-gray-800 text-lg mb-0.5">{v.farmer_name}</h3>
              {v.farmer_phone && (
                <p className="text-xs text-gray-500 mb-1 flex items-center gap-1">
                  <Phone size={11} className="text-gray-400" /> {v.farmer_phone}
                </p>
              )}
              {v.crop_address && (
                <p className="text-xs text-gray-500 mb-3 flex items-center gap-1">
                  <MapPin size={11} className="text-gray-400" />
                  <span className="truncate">{v.crop_address}</span>
                </p>
              )}

              <div className="bg-primary-50 p-3 rounded-xl border border-primary-100 mb-4 text-sm">
                <div className="flex justify-between mb-1">
                  <span className="text-gray-500 text-xs">{t('crop')}</span>
                  <span className="font-semibold text-gray-800">{v.crop_type}</span>
                </div>
                {v.sowing_date && (
                  <div className="flex justify-between">
                    <span className="text-gray-500 text-xs">{t('sowed')}</span>
                    <span className="text-gray-700">{v.sowing_date}</span>
                  </div>
                )}
              </div>

              {(v.status === 'scheduled' || v.status === 'pending_review' || v.status === 'pending') && (
                <div className="mb-4">
                  {v.scheduled_date && (
                    <div className="flex items-center gap-2 mb-2 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
                      <Calendar size={13} className="text-blue-500 flex-shrink-0" />
                      <div>
                        <p className="text-[10px] text-blue-500 font-medium uppercase tracking-wide">Scheduled for</p>
                        <p className="text-sm font-bold text-blue-700">
                          {new Date(v.scheduled_date).toLocaleDateString('en-IN', {
                            weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
                          })}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {(v.status === 'pending_review' || v.status === 'pending' || v.status === 'scheduled') && (
                <div className="space-y-3 mt-auto border-t border-gray-100 pt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      placeholder="Verified Acres"
                      value={visitAcres[v.id] ?? ''}
                      onChange={e => setVisitAcres(p => ({ ...p, [v.id]: e.target.value }))}
                      className="input-field py-1.5 text-xs"
                    />
                    <select
                      value={visitDiagnosis[v.id] ?? ''}
                      onChange={e => setVisitDiagnosis(p => ({ ...p, [v.id]: e.target.value }))}
                      className="input-field py-1.5 text-xs"
                    >
                      <option value="">Health Diagnosis...</option>
                      <option value="Healthy">Healthy</option>
                      <option value="Pest Issue">Pest Issue</option>
                      <option value="Nutrient Deficiency">Nutrient Deficiency</option>
                      <option value="Water Stress">Water Stress</option>
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Inspection notes / observations..."
                    value={visitReportText[v.id] ?? ''}
                    onChange={e => setVisitReportText(p => ({ ...p, [v.id]: e.target.value }))}
                    className="input-field py-1.5 text-xs resize-none"
                  />
                  <p className="text-xs font-semibold text-gray-600 flex items-center gap-1">
                    <ImageIcon size={13} /> Capture Farm Status
                  </p>
                  <div className="flex gap-2">
                    <label className="flex-1 flex flex-col items-center justify-center gap-1 py-3 bg-blue-50 text-blue-700 rounded-xl cursor-pointer hover:bg-blue-100 transition-colors border border-blue-200 border-dashed">
                      <Upload size={18} />
                      <span className="text-xs font-semibold">Upload Image</span>
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload(e, v.id, v.crop_address)} />
                    </label>
                    <label className="flex-1 flex flex-col items-center justify-center gap-1 py-3 bg-green-50 text-green-700 rounded-xl cursor-pointer hover:bg-green-100 transition-colors border border-green-200 border-dashed">
                      <Camera size={18} />
                      <span className="text-xs font-semibold">Take Photo</span>
                      <input type="file" capture="environment" className="hidden" onChange={(e) => handlePhotoUpload(e, v.id, v.crop_address)} />
                    </label>
                  </div>

                  {uploadingPhoto[v.id] && (
                    <div className="flex items-center justify-center gap-2 py-3 bg-blue-50 rounded-xl">
                      <div className="w-4 h-4 border-2 border-blue-300 border-t-blue-600 rounded-full animate-spin" />
                      <span className="text-xs text-blue-600 font-medium">Uploading photo...</span>
                    </div>
                  )}

                  {selectedPhoto[v.id] && !uploadingPhoto[v.id] && (
                    <div className="relative mt-1 group cursor-pointer" onClick={() => setPreviewPhoto(selectedPhoto[v.id])}>
                      <img
                        src={selectedPhoto[v.id]}
                        alt="Farm visit preview"
                        loading="lazy"
                        decoding="async"
                        className="h-28 w-full object-contain rounded-xl shadow-inner border border-gray-200 bg-gray-50"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 rounded-xl transition-colors flex items-center justify-center">
                        <span className="opacity-0 group-hover:opacity-100 text-white text-xs font-semibold bg-black/50 px-2 py-1 rounded-full">Preview</span>
                      </div>
                      <button
                        className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPhoto(p => { const n = { ...p }; delete n[v.id]; return n; });
                          setSelectedPhotoPath(p => { const n = { ...p }; delete n[v.id]; return n; });
                        }}
                      >
                        <X size={11} />
                      </button>
                      <div className="absolute bottom-2 left-2 bg-green-500 text-white text-[10px] px-2 py-0.5 rounded-full">
                        ✓ Photo ready
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAction(v.id, 'completed')}
                      disabled={completingId === v.id || uploadingPhoto[v.id]}
                      className="btn-primary w-full flex justify-center items-center gap-1 text-sm disabled:opacity-70"
                    >
                      {completingId === v.id
                        ? <div className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin" />
                        : <><CheckCircle size={14} />{t('submit', 'Submit')}</>
                      }
                    </button>
                  </div>
                </div>
              )}

              {v.status === 'completed' && (() => {
                const visitPhoto = v.image_url || (v.report && /^https?:\/\//i.test(v.report) ? v.report : null);
                const reportText = v.report && !/^https?:\/\//i.test(v.report) ? v.report : null;
                return (
                  <div className="mt-auto pt-3 border-t border-gray-100 space-y-2">
                    <p className="text-xs text-green-600 font-medium flex items-center gap-1 justify-center py-2 bg-green-50 rounded-lg">
                      <CheckCircle size={13} /> {t('visit_completed')}
                    </p>
                    {v.actual_date && (
                      <p className="text-xs text-gray-400 text-center flex items-center gap-1 justify-center">
                        <Calendar size={11} /> Visited on {new Date(v.actual_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    )}
                    {v.diagnosis && (
                      <p className="text-xs text-center font-semibold text-primary-700 bg-primary-50 rounded py-1">{v.diagnosis}</p>
                    )}
                    {reportText && (
                      <p className="text-xs text-gray-600 bg-gray-50 rounded-lg p-2 line-clamp-2">{reportText}</p>
                    )}
                    {visitPhoto && (
                      <img
                        src={visitPhoto}
                        alt="Farm visit photo"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-32 object-cover rounded-xl shadow-sm border border-gray-100 cursor-pointer hover:opacity-90 transition-opacity"
                        onClick={() => setPreviewPhoto(visitPhoto)}
                      />
                    )}
                  </div>
                );
              })()}
            </div>
          ))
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
        <div className="modal-overlay" onClick={() => !adding && setShowAddModal(false)}>
          <div role="dialog" aria-modal="true" className="modal-content" onClick={e => e.stopPropagation()}>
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
                <select 
                  className="input-field" 
                  value={addForm.crop_id} 
                  onChange={(e) => {
                    const crop = activeCrops.find(c => String(c.id || c.crop_id || '') === e.target.value);
                    const cropVisits = crop ? visits.filter((v: any) => v.crop_type === crop.crop_type && v.farmer_id === crop.farmer_id) : [];
                    const nextVisit = cropVisits.length + 1;
                    setAddForm(f => ({ ...f, crop_id: e.target.value, farmer_id: crop ? crop.farmer_id : '', visit_month: nextVisit.toString() }));
                  }}
                  required
                >
                  <option value="">-- Choose an active crop --</option>
                  {activeCrops.map(c => {
                    const cropKey = c.id || c.crop_id || '';
                    return (
                      <option key={cropKey} value={cropKey}>
                        {c.farmer_name || 'Farmer'} - {c.crop_type} ({c.acres} acres) sowed {c.sowing_date}
                      </option>
                    );
                  })}
                </select>
              </div>

              {isSuperAdmin && (
                <div>
                  <label className="label">Assign Manager (Optional)</label>
                  <select 
                    className="input-field"
                    value={addForm.admin_id}
                    onChange={(e) => setAddForm(f => ({ ...f, admin_id: e.target.value }))}
                  >
                    <option value="">-- Unassigned --</option>
                    {managers.map((m: any) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Visit Number *</label>
                  <input 
                    type="number" 
                    min="1" 
                    max="6"
                    className="input-field" 
                    placeholder="1–6"
                    value={addForm.visit_month}
                    onChange={e => setAddForm(f => ({ ...f, visit_month: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="label">Scheduled Date *</label>
                  <input 
                    type="date" 
                    min={new Date().toISOString().split('T')[0]}
                    className="input-field" 
                    value={addForm.scheduled_date}
                    onChange={e => setAddForm(f => ({ ...f, scheduled_date: e.target.value }))}
                    required
                  />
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

      {detailVisit && (
        <div className="modal-overlay" onClick={() => setDetailVisit(null)}>
          <div role="dialog" aria-modal="true" className="modal-content max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center text-primary-600">
                  <MapPin size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-800">Visit Detail</h3>
                  <p className="text-xs text-gray-500">Status: {detailVisit.status}</p>
                </div>
              </div>
              <button type="button" onClick={() => setDetailVisit(null)} aria-label="Close visit detail modal" className="btn-icon"><X size={18} /></button>
            </div>
            
            <div className="modal-body space-y-6 pb-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                  <h4 className="font-bold text-gray-700 mb-3 text-sm flex items-center gap-1.5"><MapPin size={14} className="text-gray-400"/> Farmer Details</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between"><span className="text-gray-500">Name:</span> <span className="font-semibold text-gray-800">{detailVisit.farmer_name || 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Phone:</span> <span className="text-gray-700">{detailVisit.farmer_phone || 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Crop:</span> <span className="text-gray-700">{detailVisit.crop_type || 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Sowed:</span> <span className="text-gray-700">{detailVisit.sowing_date || 'N/A'}</span></div>
                    <div className="mt-2 text-gray-500 text-xs">Address:<br/><span className="text-gray-700 block mt-0.5">{detailVisit.crop_address || 'N/A'}</span></div>
                  </div>
                </div>

                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                  <h4 className="font-bold text-gray-700 mb-3 text-sm flex items-center gap-1.5"><Phone size={14} className="text-gray-400"/> Manager Details</h4>
                  <div className="space-y-3 text-sm">
                    {isSuperAdmin ? (
                      <div className="flex flex-col gap-1">
                        <span className="text-gray-500">Assign Manager:</span>
                        <select
                          className="input-field py-1 px-2 text-sm"
                          value={detailVisit.staff_id || detailVisit.admin_id || ''}
                          onChange={(e) => handleAssignManager(detailVisit.id, e.target.value)}
                        >
                          <option value="">-- Unassigned --</option>
                          {managers.map((m: any) => (
                            <option key={m.id} value={m.id}>{m.name}</option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="flex justify-between"><span className="text-gray-500">Manager:</span> <span className="font-semibold text-gray-800">{detailVisit.manager_name || 'Unassigned'}</span></div>
                    )}
                    <div className="flex justify-between"><span className="text-gray-500">Phone:</span> <span className="text-gray-700">{detailVisit.manager_phone || 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Visit Month:</span> <span className="text-gray-700">Month {detailVisit.visit_month}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Scheduled:</span> <span className="text-gray-700">{detailVisit.scheduled_date ? new Date(detailVisit.scheduled_date).toLocaleDateString() : 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Visited On:</span> <span className="text-gray-700">{detailVisit.actual_date ? new Date(detailVisit.actual_date).toLocaleDateString() : 'N/A'}</span></div>
                  </div>
                </div>
              </div>

              <div className="bg-amber-50 p-4 rounded-xl border border-amber-100 space-y-2">
                <h4 className="font-bold text-gray-700 text-sm">Inspection Report &amp; Notes</h4>
                <p className="text-sm text-gray-700">
                  {(detailVisit.report && !/^https?:\/\//i.test(detailVisit.report) ? detailVisit.report : null) ||
                    detailVisit.notes ||
                    detailVisit.description ||
                    'No inspection notes provided.'}
                </p>
                {detailVisit.diagnosis && <p className="text-xs font-semibold text-primary-700">Diagnosis: {detailVisit.diagnosis}</p>}
                {detailVisit.recommendation && <p className="text-xs text-gray-600">Recommendation: {detailVisit.recommendation}</p>}
              </div>

              <div>
                <h4 className="font-bold text-gray-700 mb-3 text-sm flex items-center gap-1.5"><ImageIcon size={14} className="text-gray-400"/> Uploaded Photo</h4>
                {(() => {
                  const detailPhoto = detailVisit.image_url || (detailVisit.report && /^https?:\/\//i.test(detailVisit.report) ? detailVisit.report : null);
                  return detailPhoto ? (
                    <div className="rounded-xl overflow-hidden border border-gray-200">
                      <img
                        src={detailPhoto}
                        alt="Farm visit"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-auto max-h-64 object-cover"
                      />
                    </div>
                  ) : (
                    <div className="bg-gray-50 text-gray-400 text-sm py-8 rounded-xl border border-gray-200 border-dashed text-center">
                      No photo uploaded yet.
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
