'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import managerService from '@/services/managerService';
import { useAuth } from '@/context/AuthContext';
import { Search, Eye, EyeOff, Check, X, UserPlus, Trash2, Edit2, FileText, Upload, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import validators, { sanitizeMobileInput } from '@/utils/validators';
import FieldError from '@/components/shared/FieldError';
import { ListSkeleton, PaginationBar, Skeleton, SortableTh, TableSkeleton, ConfirmDialog, Tooltip, useModalDialog } from '@/components/ui';
import { usePagination } from '@/hooks/usePagination';

export default function FarmersDirectoryView() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';
  const canCreateFarmer = user?.role === 'super_admin' || user?.role === 'admin';
  const canManageFarmer = user?.role === 'super_admin' || user?.role === 'admin';
  const [detailTab, setDetailTab] = useState<'summary' | 'agriculture' | 'documents' | 'transactions' | 'bank'>('summary');
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [editForm, setEditForm] = useState({
    name: '', phone: '', email: '', address: '', acres_of_land: '',
    soil_type: '', irrigation_type: '', primary_crop: '', secondary_crop: ''
  });
  const [editSaving, setEditSaving] = useState(false);
  const [docType, setDocType] = useState<'aadhaar' | 'passbook' | 'land' | 'avatar'>('aadhaar');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docUploading, setDocUploading] = useState(false);
  const [docProgress, setDocProgress] = useState<{ pct: number; label: string } | null>(null);
  const [confirmFarmerAction, setConfirmFarmerAction] = useState<{ farmer: any; mode: 'reject' | 'delete' } | null>(null);
  const [confirmingFarmer, setConfirmingFarmer] = useState(false);
  const [reviewingProfileChange, setReviewingProfileChange] = useState(false);
  const [rejectProfileTarget, setRejectProfileTarget] = useState<{ farmerId: string; requestId: string; name: string } | null>(null);
  const [rejectProfileReason, setRejectProfileReason] = useState('');
  const [editErrors, setEditErrors] = useState<Record<string, string | null>>({});
  const { overlayProps: regOverlayProps, contentProps: regContentProps } = useModalDialog(
    showRegisterModal,
    () => setShowRegisterModal(false)
  );
  const { overlayProps: editOverlayProps, contentProps: editContentProps } = useModalDialog(
    !!editTarget,
    () => !editSaving && setEditTarget(null),
    editSaving
  );

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !docFile) {
      toast.error('Please select a file to upload');
      return;
    }
    const maxBytes = docType === 'avatar' ? 2 * 1024 * 1024 : 5 * 1024 * 1024;
    if (docFile.size > maxBytes) {
      toast.error(`File exceeds the ${docType === 'avatar' ? '2 MB' : '5 MB'} size limit`);
      return;
    }
    setDocUploading(true);
    setDocProgress({ pct: 30, label: 'Validating document...' });
    try {
      setDocProgress({ pct: 65, label: 'Uploading KYC file securely...' });
      await adminService.uploadFarmerDocument(selected, docType, docFile);
      setDocProgress({ pct: 95, label: 'Syncing verified record...' });
      toast.success('KYC document uploaded');
      setDocFile(null);
      const docs = await adminService.getFarmerDocuments(selected);
      setDetail((prev: any) => prev ? { ...prev, documents: docs } : prev);
    } catch (err: any) {
      toast.error(err?.message || 'Document upload failed');
    } finally {
      setDocUploading(false);
      setDocProgress(null);
    }
  };

  const openEditModal = (farmer: any) => {
    setEditErrors({});
    setEditTarget(farmer);
    setEditForm({
      name: farmer.name || '',
      phone: farmer.phone || '',
      email: farmer.email || '',
      address: farmer.address || farmer.farmer_profile?.address || '',
      acres_of_land: String(farmer.acres_of_land ?? farmer.farmer_profile?.acres_of_land ?? ''),
      soil_type: farmer.soil_type || farmer.farmer_profile?.soil_type || '',
      irrigation_type: farmer.irrigation_type || farmer.farmer_profile?.irrigation_type || '',
      primary_crop: farmer.primary_crop || farmer.farmer_profile?.primary_crop || '',
      secondary_crop: farmer.secondary_crop || farmer.farmer_profile?.secondary_crop || '',
    });
  };

  const validateEditField = (field: string, value: string) => {
    let err: string | null = null;
    if (field === 'name') err = validators.name(value);
    if (field === 'phone') err = validators.phone(sanitizeMobileInput(value));
    if (field === 'email') err = validators.email(value.trim());
    if (field === 'acres_of_land' && value !== '') {
      const n = parseFloat(value);
      if (isNaN(n) || n < 0) err = 'Acres of land must be 0 or greater';
    }
    setEditErrors(prev => ({ ...prev, [field]: err }));
    return err;
  };

  const handleEditFarmer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const cleanPhone = sanitizeMobileInput(editForm.phone);
    const nameErr = validateEditField('name', editForm.name);
    const phoneErr = validateEditField('phone', cleanPhone);
    const emailErr = validateEditField('email', editForm.email);
    const acresErr = validateEditField('acres_of_land', editForm.acres_of_land);
    if (nameErr || phoneErr || emailErr || acresErr) {
      return toast.error(nameErr || phoneErr || emailErr || acresErr || 'Please fix highlighted fields');
    }
    setEditSaving(true);
    try {
      await adminService.updateFarmer(editTarget.id, { ...editForm, name: editForm.name.trim(), phone: cleanPhone, email: editForm.email.trim() });
      toast.success('Farmer profile updated successfully!');
      setEditTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-farmers'] });
      if (selected === editTarget.id) {
        loadDetail(editTarget.id);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update farmer profile');
    } finally {
      setEditSaving(false);
    }
  };
  
  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (showRegisterModal) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = 'auto';
    return () => { document.body.style.overflow = 'auto'; };
  }, [showRegisterModal]);

  const [regSaving, setRegSaving] = useState(false);
  const [registerForm, setRegisterForm] = useState({
    name: '', phone: '', email: '', password: '', address: '', acres_of_land: '', crop_address: ''
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | null>>({});

  const validateField = (field: string, value: string) => {
    let error: string | null = null;
    switch (field) {
      case 'name': error = validators.name(value); break;
      case 'phone': error = validators.phone(value); break;
      case 'email': error = validators.email(value); break;
      case 'password': error = validators.password(value); break;
      case 'address': error = validators.address(value); break;
      case 'acres_of_land': error = validators.acres(value); break;
      case 'crop_address': error = validators.address(value); break;
      default: break;
    }
    setFieldErrors(prev => ({ ...prev, [field]: error }));
    return error;
  };

  const updateForm = (field: string, value: string) => {
    setRegisterForm(f => ({ ...f, [field]: value }));
    if (fieldErrors[field]) validateField(field, value);
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const clean = sanitizeMobileInput(e.target.value);
    setRegisterForm(f => ({ ...f, phone: clean }));
    validateField('phone', clean);
  };

  const handlePhonePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const clean = sanitizeMobileInput(e.clipboardData.getData('text'));
    setRegisterForm(f => ({ ...f, phone: clean }));
    validateField('phone', clean);
  };

  const { data: farmersResult, isLoading: loading, isFetching } = useQuery<any>({
    queryKey: ['admin-farmers', page, pageSize, statusFilter, search, sort, order],
    queryFn: () => adminService.getFarmersPaginated({ page, page_size: pageSize, status: statusFilter, search, sort, order }),
    placeholderData: keepPreviousData,
  });
  const farmers = farmersResult?.items || [];
  const pagination = farmersResult?.pagination || { page, page_size: pageSize, total: farmers.length, total_pages: 1 };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    const q = params.get('q');
    if (id) {
      setSelected(id);
      loadDetail(id);
    }
    if (q) {
      setSearch(q);
    }
  }, []);

  const loadDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const data = await adminService.getFarmerDetails(id);
      setDetail(data);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load farmer details');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAction = async (id: string, status: string) => {
    try {
      await managerService.approveFarmer(id, status, null, user?.id);
      toast.success(t('farmer') + ' ' + status);
      queryClient.invalidateQueries({ queryKey: ['admin-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      if (selected === id) {
        setDetail((d: any) => {
          if (!d) return d;
          const farmerObj = d.farmer || d;
          return { ...d, farmer: { ...farmerObj, status } };
        });
      }
    } catch (err: any) { toast.error(err.message || t('action_failed')); }
  };

  const handleDelete = (farmer: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmFarmerAction({ farmer, mode: 'delete' });
  };

  const executeConfirmFarmerAction = async () => {
    if (!confirmFarmerAction) return;
    const { farmer, mode } = confirmFarmerAction;
    setConfirmingFarmer(true);
    try {
      if (mode === 'delete') {
        await adminService.deleteFarmer(farmer.id, user?.id, user?.name, farmer.profileId);
        toast.success('Farmer account rejected');
        if (selected === farmer.id) { setSelected(null); setDetail(null); }
      } else {
        await managerService.approveFarmer(farmer.id, 'rejected', null, user?.id);
        toast.success(t('farmer') + ' rejected');
        if (selected === farmer.id) {
          setDetail((d: any) => {
            if (!d) return d;
            const farmerObj = d.farmer || d;
            return { ...d, farmer: { ...farmerObj, status: 'rejected' } };
          });
        }
      }
      setConfirmFarmerAction(null);
      queryClient.invalidateQueries({ queryKey: ['admin-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast.error(err?.message || 'Action failed');
    } finally {
      setConfirmingFarmer(false);
    }
  };

  const handleReviewProfileChange = async (
    requestId: string,
    status: 'approved' | 'rejected',
    adminNotes?: string
  ) => {
    setReviewingProfileChange(true);
    try {
      await adminService.reviewProfileChangeRequest(requestId, status, adminNotes);
      toast.success(status === 'approved' ? 'Profile update approved' : 'Profile update rejected');
      setRejectProfileTarget(null);
      setRejectProfileReason('');
      if (selected) {
        await loadDetail(selected);
      }
      queryClient.invalidateQueries({ queryKey: ['admin-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-all-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to review profile update');
    } finally {
      setReviewingProfileChange(false);
    }
  };

  const handleRegisterFarmer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regSaving) return;

    const cleanPhone = sanitizeMobileInput(registerForm.phone);
    const nameErr = validateField('name', registerForm.name);
    const phoneErr = validateField('phone', cleanPhone);
    const emailErr = validateField('email', registerForm.email.trim());
    const passErr = validateField('password', registerForm.password);
    const addrErr = registerForm.address.trim() ? validateField('address', registerForm.address) : null;
    const acresErr = registerForm.acres_of_land !== '' ? validateField('acres_of_land', registerForm.acres_of_land) : null;
    const cropAddrErr = registerForm.crop_address.trim() ? validateField('crop_address', registerForm.crop_address) : null;

    if (nameErr || phoneErr || emailErr || passErr || addrErr || acresErr || cropAddrErr) {
      return;
    }

    setRegSaving(true);
    try {
      const normalizePhone = (p?: string) => String(p || '').replace(/\D/g, '').slice(-10);
      const targetPhone = normalizePhone(cleanPhone);
      let phoneExists = farmers.some((f: any) => normalizePhone(f.phone) === targetPhone);
      if (!phoneExists && targetPhone) {
        const [farmerCheck, managerCheck] = await Promise.all([
          adminService.getFarmersPaginated({ search: targetPhone, page: 1, page_size: 20 }).catch(() => ({ items: [] })),
          adminService.getManagersPaginated({ search: targetPhone, page: 1, page_size: 20 }).catch(() => ({ items: [] })),
        ]);
        phoneExists =
          (farmerCheck?.items || []).some((f: any) => normalizePhone(f.phone) === targetPhone) ||
          (managerCheck?.items || []).some((m: any) => normalizePhone(m.phone) === targetPhone);
      }
      if (phoneExists) {
        setFieldErrors(prev => ({ ...prev, phone: 'This phone number is already registered' }));
        toast.error('Phone number already exists. Please use a different number.');
        return;
      }

      const payload: any = {
        name: registerForm.name.trim(),
        phone: cleanPhone,
        password: registerForm.password,
      };
      if (registerForm.email.trim()) payload.email = registerForm.email.trim();
      if (registerForm.address.trim()) payload.address = registerForm.address.trim();
      if (registerForm.crop_address.trim()) payload.crop_address = registerForm.crop_address.trim();
      if (registerForm.acres_of_land !== '') {
        payload.acres_of_land = parseFloat(registerForm.acres_of_land);
      }

      await adminService.createFarmer(payload);
      toast.success('Farmer created successfully!');
      queryClient.invalidateQueries({ queryKey: ['admin-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-all-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      setShowRegisterModal(false);
      setRegisterForm({ name: '', phone: '', email: '', password: '', address: '', acres_of_land: '', crop_address: '' });
    } catch (err: any) {
      const msg = err?.message || 'Failed to create farmer';
      if (/already|exist|duplicate|phone|conflict/i.test(msg)) {
        setFieldErrors(prev => ({ ...prev, phone: msg }));
      }
      toast.error(msg);
    } finally { setRegSaving(false); }
  };

  const filtered = farmers.filter((f: any) => {
    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'pending'
        ? f.status === 'pending' || !!f.pending_profile_request
        : f.status === statusFilter);
    const matchSearch = !search || f.name?.toLowerCase().includes(search.toLowerCase()) || f.phone?.includes(search);
    return matchStatus && matchSearch;
  });

  const statusBadge = (s: string) => ({ active: 'badge-green', pending: 'badge-yellow', rejected: 'badge-red', suspended: 'badge-red' }[s] || 'badge-gray');

  return (
    <div className="animate-fade-in">
      <div className="page-header flex flex-wrap justify-between items-center gap-3">
        <div><h1 className="page-title">{t('farmers')}</h1><p className="page-subtitle">{t("manage_farmers_desc")}</p></div>
        {canCreateFarmer && (
          <button
            type="button"
            onClick={() => { setRegisterForm({ name: '', phone: '', email: '', password: '', address: '', acres_of_land: '', crop_address: '' }); setFieldErrors({}); setShowRegisterModal(true); }}
            className="btn-primary flex items-center gap-2 shrink-0"
          >
            <UserPlus size={16} /> Create Farmer
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="glass-card p-4 bg-emerald-50/60 border border-emerald-200/70">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">{t('active')}</p>
          <p className="text-2xl font-extrabold text-emerald-900 mt-1">{farmers.filter((f: any) => f.status === 'active').length}</p>
        </div>
        <div className="glass-card p-4 bg-amber-50/60 border border-amber-200/70">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">{t('pending')}</p>
          <p className="text-2xl font-extrabold text-amber-900 mt-1">{farmers.filter((f: any) => f.status === 'pending' || !!f.pending_profile_request).length}</p>
        </div>
        <div className="glass-card p-4 bg-red-50/60 border border-red-200/70">
          <p className="text-[11px] font-bold uppercase tracking-wider text-red-700">Inactive</p>
          <p className="text-2xl font-extrabold text-red-900 mt-1">{farmers.filter((f: any) => f.status === 'suspended' || f.status === 'rejected').length}</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => { setSearch(e.target.value); resetPage(); }} placeholder={t("search_by_name_phone")} className="input-field pl-10" />
        </div>
        <div className="tab-nav mb-0 flex-shrink-0">
          {['all', 'pending', 'active', 'suspended', 'rejected'].map(s => (
            <button key={s} className={`tab-btn capitalize ${statusFilter === s ? 'active' : ''}`} onClick={() => { setStatusFilter(s); resetPage(); }}>{s === 'suspended' ? 'Inactive' : t(s)}</button>
          ))}
        </div>
      </div>

      <div className="flex gap-5">
        {/* Table */}
        <div className={`glass-card overflow-hidden flex-1 ${selected ? 'hidden xl:block' : ''}`}>
          {/* Mobile cards */}
          <div className="sm:hidden divide-y divide-gray-100">
            {loading ? <ListSkeleton rows={4} />
              : filtered.length === 0 ? <p className="text-center py-10 text-gray-400 text-sm">{t('no_farmers_found')}</p>
              : filtered.map((f: any) => (
                <div key={f.id} className="p-4 flex justify-between items-center cursor-pointer" onClick={() => { setSelected(f.id); loadDetail(f.id); }}>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold">{f.name?.[0]}</div>
                    <div>
                      <p className="font-semibold text-gray-800">{f.name}</p>
                      <p className="text-xs text-gray-500">{f.phone}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className={`badge ${statusBadge(f.status)}`}>{t(f.status)}</span>
                    {(f.status === 'pending' || f.pending_profile_request) && (
                      <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                        {f.pending_profile_request ? 'Profile update' : 'New registration'}
                      </span>
                    )}
                  </div>
                </div>
              ))
            }
          </div>
          {/* Desktop table */}
          <div className="hidden sm:block table-container">
            <table className="data-table">
              <thead><tr>
                <SortableTh label={t("farmer")} column="name" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <SortableTh label={t("phone")} column="phone" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>{t("address")}</th><th>{t("acres")}</th>
                <SortableTh label={t("status")} column="status" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <SortableTh label={t("registered")} column="created_at" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>{t("actions")}</th>
              </tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={7} className="p-0"><TableSkeleton rows={5} /></td></tr>
                  : filtered.length === 0 ? <tr><td colSpan={7} className="text-center py-10 text-gray-400">{t("no_farmers_found")}</td></tr>
                    : filtered.map((f: any) => (
                      <tr key={f.id} className={`cursor-pointer ${selected === f.id ? 'bg-primary-50' : ''}`} onClick={() => { setSelected(f.id); loadDetail(f.id); }}>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold text-sm">{f.name?.[0]}</div>
                            <span className="font-semibold text-gray-800">{f.name}</span>
                          </div>
                        </td>
                        <td>{f.phone}</td>
                        <td className="text-xs max-w-[120px] truncate">{f.address || '-'}</td>
                        <td>{f.acres_of_land || '-'}</td>
                        <td>
                          <div className="flex flex-col items-start gap-1">
                            <span className={`badge ${statusBadge(f.status)}`}>{t(f.status)}</span>
                            {(f.status === 'pending' || f.pending_profile_request) && (
                              <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                                {f.pending_profile_request ? 'Profile update' : 'New registration'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="text-xs">
                          {(() => {
                            const raw = f.status === 'active' ? (f.verified_at || f.created_at) : f.created_at;
                            const d = new Date(raw);
                            return isNaN(d.getTime()) ? '-' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
                          })()}
                        </td>
                        <td>
                          <div className="flex gap-1">
                            {canManageFarmer && f.status === 'pending' && (
                              <>
                                <Tooltip content={t('approve')}>
                                  <button type="button" onClick={e => { e.stopPropagation(); handleAction(f.id, 'active'); }}
                                    aria-label={`Approve ${f.name}`}
                                    className="p-1.5 rounded-lg bg-green-100 text-green-600 hover:bg-green-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500">
                                    <Check size={14} />
                                  </button>
                                </Tooltip>
                                <Tooltip content={t('reject')}>
                                  <button type="button" onClick={e => { e.stopPropagation(); setConfirmFarmerAction({ farmer: f, mode: 'reject' }); }}
                                    aria-label={`Reject ${f.name}`}
                                    className="p-1.5 rounded-lg bg-red-100 text-red-500 hover:bg-red-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500">
                                    <X size={14} />
                                  </button>
                                </Tooltip>
                              </>
                            )}
                            <Tooltip content="View profile">
                              <button type="button" onClick={e => { e.stopPropagation(); setSelected(f.id); loadDetail(f.id); }} aria-label={`View ${f.name}`} className="p-1.5 rounded-lg bg-gray-100 text-gray-500 hover:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><Eye size={14} /></button>
                            </Tooltip>
                            {isSuperAdmin && (
                              <Tooltip content="Reject & disable account">
                                <button type="button" onClick={e => handleDelete(f, e)} aria-label={`Reject account ${f.name}`} className="p-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"><Trash2 size={14} /></button>
                              </Tooltip>
                            )}
                          </div>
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

        {/* Detail Panel */}
        {selected && (
          <div className="w-full xl:w-80 flex-shrink-0">
            <div className="glass-card p-5 sticky top-0 max-h-[calc(100vh-8rem)] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-gray-800">{t("farmer_details")}</h3>
                <button onClick={() => { setSelected(null); setDetail(null); }} className="btn-icon"><X size={16} /></button>
              </div>
              {detailLoading ? (
                <div className="space-y-3 py-4">
                  <Skeleton className="h-16 w-16 rounded-full mx-auto" />
                  <Skeleton className="h-4 w-1/2 mx-auto" />
                  <Skeleton className="h-3 w-1/3 mx-auto" />
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-24 w-full" />
                </div>
              )
                : detail && (() => {
                    const farmer = detail.farmer || detail;
                    const address = farmer.address || farmer.farmer_profile?.address || null;
                    const acres = farmer.acres_of_land || farmer.farmer_profile?.acres_of_land;
                    const bankStatus = farmer.bank_status || farmer.farmer_profile?.bank_status;
                    const bankName = farmer.bank_name || farmer.farmer_profile?.bank_name;
                    const accountNumber = farmer.account_number || farmer.farmer_profile?.account_number;
                    const ifscCode = farmer.ifsc_code || farmer.farmer_profile?.ifsc_code;
                    const upiId = farmer.upi_id || farmer.farmer_profile?.upi_id;
                    const soilType = farmer.soil_type || farmer.farmer_profile?.soil_type;
                    const irrigationType = farmer.irrigation_type || farmer.farmer_profile?.irrigation_type;
                    const primaryCrop = farmer.primary_crop || farmer.farmer_profile?.primary_crop;
                    const secondaryCrop = farmer.secondary_crop || farmer.farmer_profile?.secondary_crop;

                    return (
                      <div className="space-y-4">
                        <div className="text-center">
                          <div className="w-16 h-16 bg-gradient-to-br from-primary-400 to-primary-600 rounded-full flex items-center justify-center text-white text-2xl font-bold mx-auto mb-2">
                            {farmer.name?.[0] || 'F'}
                          </div>
                          <h4 className="font-bold text-gray-900">{farmer.name}</h4>
                          <p className="text-gray-500 text-sm">{farmer.phone}</p>
                          {farmer.email && <p className="text-gray-400 text-xs">{farmer.email}</p>}
                          <span className={`badge ${statusBadge(farmer.status)} mt-1`}>{t(farmer.status || 'active')}</span>
                        </div>

                        {farmer.pending_profile_request && (
                          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-amber-900">Requested Changes</span>
                              <span className="text-[10px] font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                                Profile update
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              {(farmer.pending_profile_request.changes || []).map((diff: any) => (
                                <div key={diff.field} className="rounded-lg bg-white p-2 border border-amber-100 text-xs">
                                  <div className="flex items-center justify-between font-semibold text-gray-800 mb-1">
                                    <span>{diff.label}</span>
                                    {(diff.change_type === 'added' || diff.change_type === 'cleared') && (
                                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${diff.change_type === 'added' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                        {diff.change_type === 'added' ? 'Added' : 'Cleared'}
                                      </span>
                                    )}
                                  </div>
                                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                                    <div>
                                      <span className="text-gray-400 block">Current value</span>
                                      <span className="text-gray-600">{diff.current ?? '—'}</span>
                                    </div>
                                    <div>
                                      <span className="text-primary-700 block font-medium">Requested value</span>
                                      <span className="text-primary-800 font-semibold">{diff.requested ?? 'Cleared'}</span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                            {canManageFarmer && (
                              <div className="flex gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={reviewingProfileChange}
                                  onClick={() => handleReviewProfileChange(farmer.pending_profile_request.id, 'approved')}
                                  className="btn-primary flex-1 py-2 text-xs flex items-center justify-center gap-1"
                                >
                                  <Check size={14} /> Approve Update
                                </button>
                                <button
                                  type="button"
                                  disabled={reviewingProfileChange}
                                  onClick={() => {
                                    setRejectProfileReason('');
                                    setRejectProfileTarget({
                                      farmerId: farmer.id,
                                      requestId: farmer.pending_profile_request.id,
                                      name: farmer.name,
                                    });
                                  }}
                                  className="btn-danger flex-1 py-2 text-xs flex items-center justify-center gap-1"
                                >
                                  <X size={14} /> Reject Update
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {canManageFarmer && farmer.status === 'pending' && !farmer.pending_profile_request && (
                          <div className="flex gap-2">
                            <button type="button" onClick={() => handleAction(farmer.id, 'active')} className="btn-primary flex-1 py-2 text-xs flex items-center justify-center gap-1"><Check size={14} />{t("approve")}</button>
                            <button type="button" onClick={() => setConfirmFarmerAction({ farmer, mode: 'reject' })} className="btn-danger flex-1 py-2 text-xs flex items-center justify-center gap-1"><X size={14} />{t("reject")}</button>
                          </div>
                        )}

                        {canManageFarmer && (
                          <div className="flex flex-wrap gap-2 mt-1">
                            <button type="button" onClick={() => openEditModal(farmer)} className="flex-1 py-2 px-2 text-xs rounded-xl bg-primary-50 text-primary-700 hover:bg-primary-100 flex items-center justify-center gap-1 transition-colors font-semibold">
                              <Edit2 size={13} /> Edit
                            </button>
                            {farmer.status === 'active' && (
                              <button type="button" onClick={() => handleAction(farmer.id, 'suspended')} className="flex-1 py-2 px-2 text-xs rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-100 flex items-center justify-center gap-1 transition-colors font-semibold">
                                Suspend
                              </button>
                            )}
                            {(farmer.status === 'suspended' || farmer.status === 'rejected') && (
                              <button type="button" onClick={() => handleAction(farmer.id, 'active')} className="flex-1 py-2 px-2 text-xs rounded-xl bg-green-50 text-green-700 hover:bg-green-100 flex items-center justify-center gap-1 transition-colors font-semibold">
                                <Check size={13} /> Activate
                              </button>
                            )}
                            {isSuperAdmin && farmer.status !== 'rejected' && (
                              <button type="button" onClick={e => handleDelete(farmer, e)} className="py-2 px-2.5 text-xs rounded-xl bg-red-50 text-red-600 hover:bg-red-100 flex items-center justify-center gap-1 transition-colors" title="Reject & disable account">
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        )}

                        {/* Section Tabs: Summary, Agriculture, Documents, Transactions, Bank Details */}
                        <div className="flex flex-wrap gap-1 border-b border-gray-100 pb-2">
                          {([
                            ['summary', 'Summary'],
                            ['agriculture', 'Agriculture'],
                            ['documents', 'Documents'],
                            ['transactions', 'Transactions'],
                            ['bank', 'Bank Details'],
                          ] as const).map(([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setDetailTab(key)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                                detailTab === key
                                  ? 'bg-primary-600 text-white'
                                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        {detailTab === 'summary' && (
                          <div className="space-y-3">
                            <div className="space-y-2 text-sm">
                              {[
                                [t('email') || 'Email', farmer.email],
                                [t('address') || 'Address', address],
                                ['Registered On', farmer.created_at ? new Date(farmer.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : null],
                              ].map(([k, v]) => v && (
                                <div key={k as string} className="flex justify-between py-1.5 border-b border-gray-50">
                                  <span className="text-gray-400 text-xs">{k}</span>
                                  <span className="text-gray-700 text-xs font-medium text-right">{v as string}</span>
                                </div>
                              ))}
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-center">
                              <div className="bg-primary-50 rounded-xl p-2"><p className="text-lg font-bold text-primary-700">{detail.crops?.length || 0}</p><p className="text-[10px] text-gray-500">{t("crops")}</p></div>
                              <div className="bg-green-50 rounded-xl p-2"><p className="text-lg font-bold text-green-700">{detail.transactions?.length || 0}</p><p className="text-[10px] text-gray-500">{t("txns")}</p></div>
                              <div className="bg-amber-50 rounded-xl p-2"><p className="text-lg font-bold text-amber-700">{detail.grainSales?.length || 0}</p><p className="text-[10px] text-gray-500">{t("sales")}</p></div>
                            </div>
                          </div>
                        )}

                        {detailTab === 'agriculture' && (
                          <div className="space-y-3">
                            <div className="space-y-2 text-sm">
                              {[
                                [t('acres') || 'Land Area', acres ? `${acres} Acres` : 'Not set'],
                                ['Primary Crop', primaryCrop || 'Not set'],
                                ['Secondary Crop', secondaryCrop || 'Not set'],
                                ['Soil Type', soilType || 'Not set'],
                                ['Irrigation', irrigationType || 'Not set'],
                              ].map(([k, v]) => (
                                <div key={k as string} className="flex justify-between py-1.5 border-b border-gray-50">
                                  <span className="text-gray-400 text-xs">{k}</span>
                                  <span className="text-gray-700 text-xs font-medium text-right">{v as string}</span>
                                </div>
                              ))}
                            </div>
                            {detail.crops?.length > 0 && (
                              <div className="space-y-1.5 pt-1">
                                <p className="text-xs font-bold text-gray-700">Active Crops ({detail.crops.length})</p>
                                {detail.crops.map((c: any) => (
                                  <div key={c.id} className="bg-primary-50/60 px-2.5 py-2 rounded-lg flex justify-between items-center text-xs">
                                    <span className="font-semibold text-gray-800">{c.crop_name || c.crop_type || 'Crop'}</span>
                                    <span className="text-gray-600">{c.acres ? `${c.acres} ac` : ''}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {detailTab === 'documents' && (
                        <div className="pt-1">
                          <h5 className="text-xs font-bold text-gray-700 mb-2 flex items-center gap-1.5">
                            <FileText size={13} className="text-primary-600" /> KYC Documents ({detail.documents?.length || 0})
                          </h5>
                          {detail.documents?.length > 0 ? (
                            <div className="space-y-1.5 mb-3">
                              {detail.documents.map((doc: any) => (
                                <div key={doc.id} className="bg-gray-50 px-2.5 py-2 rounded-lg flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-semibold text-gray-800 uppercase">{doc.document_type}</p>
                                    <p className="text-[10px] text-gray-400">
                                      {(doc.size_bytes / 1024).toFixed(1)} KB • {new Date(doc.created_at).toLocaleDateString('en-IN')}
                                    </p>
                                  </div>
                                  {doc.url && (
                                    <a
                                      href={doc.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[11px] font-semibold text-primary-600 hover:text-primary-700 inline-flex items-center gap-1 flex-shrink-0"
                                    >
                                      View <ExternalLink size={11} />
                                    </a>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[11px] text-gray-400 mb-3">No KYC documents uploaded yet.</p>
                          )}

                          {canCreateFarmer && (
                            <form onSubmit={handleUploadDoc} noValidate className="bg-gray-50 p-2.5 rounded-xl space-y-2">
                              <div className="flex gap-2">
                                <select
                                  value={docType}
                                  onChange={e => setDocType(e.target.value as any)}
                                  className="input-field py-1.5 text-xs flex-1"
                                >
                                  <option value="aadhaar">Aadhaar Card</option>
                                  <option value="passbook">Bank Passbook</option>
                                  <option value="land">Land Ownership</option>
                                  <option value="avatar">Profile Photo</option>
                                </select>
                                <button
                                  type="submit"
                                  disabled={docUploading || !docFile}
                                  className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1 disabled:opacity-50"
                                >
                                  <Upload size={12} /> {docUploading ? '...' : 'Upload'}
                                </button>
                              </div>
                              <input
                                type="file"
                                accept=".jpg,.jpeg,.png,.webp,.pdf"
                                onChange={e => setDocFile(e.target.files?.[0] || null)}
                                className="block w-full text-[11px] text-gray-500 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-[11px] file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
                              />
                              {docProgress && (
                                <div className="space-y-1 pt-1">
                                  <div className="flex justify-between text-[10px] font-medium text-primary-700">
                                    <span>{docProgress.label}</span>
                                    <span>{docProgress.pct}%</span>
                                  </div>
                                  <div className="progress-bar h-1.5">
                                    <div className="progress-fill bg-primary-600" style={{ width: `${docProgress.pct}%` }} />
                                  </div>
                                </div>
                              )}
                            </form>
                          )}
                        </div>
                        )}

                        {detailTab === 'transactions' && (
                          <div className="pt-1">
                            <h5 className="text-xs font-bold text-gray-700 mb-2">{t("past_transactions")} ({detail.transactions?.length || 0})</h5>
                            {detail.transactions?.length > 0 ? (
                              <div className="max-h-60 overflow-y-auto pr-1 space-y-2 custom-scrollbar">
                                {detail.transactions.map((tx: any) => (
                                  <div key={tx.id} className="bg-gray-50 p-2 rounded-lg flex justify-between items-center">
                                    <div className="flex-1 min-w-0 pr-2">
                                      <p className="text-[11px] text-gray-800 font-medium truncate">{tx.description}</p>
                                      <p className="text-[9px] text-gray-400">{new Date(tx.created_at).toLocaleDateString('en-IN')}</p>
                                    </div>
                                    <span className={`text-xs font-bold whitespace-nowrap ${tx.direction === 'credit' ? 'text-green-600' : 'text-red-500'}`}>
                                      {tx.direction === 'credit' ? '+' : '-'}₹{tx.amount.toLocaleString()}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-[11px] text-gray-400">No transactions recorded yet.</p>
                            )}
                          </div>
                        )}

                        {detailTab === 'bank' && (
                          <div className="space-y-2 text-sm pt-1">
                            {[
                              ['Bank Status', bankStatus || 'Not verified'],
                              ['Bank Name', bankName || 'Not provided'],
                              ['Account Number', accountNumber ? `•••• ${String(accountNumber).slice(-4)}` : 'Not provided'],
                              ['IFSC Code', ifscCode || 'Not provided'],
                              ['UPI ID', upiId || 'Not provided'],
                            ].map(([k, v]) => (
                              <div key={k as string} className="flex justify-between py-1.5 border-b border-gray-50">
                                <span className="text-gray-400 text-xs">{k}</span>
                                <span className="text-gray-700 text-xs font-medium text-right">{v as string}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()
              }
            </div>
          </div>
        )}
      </div>

      {/* Register Farmer Modal */}
      {showRegisterModal && (
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...regOverlayProps}>
          <div {...regContentProps} className="modal-content max-w-lg w-full mx-3 max-h-[90vh] overflow-y-auto focus:outline-none">
            <div className="modal-header">
              <h3 className="modal-title">Create New Farmer</h3>
              <button type="button" onClick={() => setShowRegisterModal(false)} aria-label="Close register farmer modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form onSubmit={handleRegisterFarmer} noValidate autoComplete="off">
              <div className="modal-body space-y-4">
                <div>
                  <label className="label">Full Name *</label>
                  <input value={registerForm.name} onChange={e => updateForm('name', e.target.value)} onBlur={() => validateField('name', registerForm.name)} className={`input-field ${fieldErrors.name ? 'border-red-400 ring-1 ring-red-200' : ''}`} placeholder="Farmer full name" autoComplete="off" required />
                  <FieldError error={fieldErrors.name} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label" htmlFor="reg-farmer-phone">Phone (10 digits) *</label>
                    <input
                      id="reg-farmer-phone"
                      value={registerForm.phone}
                      onChange={handlePhoneChange}
                      onPaste={handlePhonePaste}
                      onBlur={() => validateField('phone', registerForm.phone)}
                      className={`input-field ${fieldErrors.phone ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                      placeholder="9876543210"
                      maxLength={18}
                      inputMode="numeric"
                      autoComplete="off"
                      required
                      aria-invalid={!!fieldErrors.phone}
                      aria-describedby={fieldErrors.phone ? 'reg-farmer-phone-error' : undefined}
                    />
                    <FieldError error={fieldErrors.phone} id="reg-farmer-phone-error" />
                  </div>
                  <div>
                    <label className="label">Email Address</label>
                    <input type="email" value={registerForm.email} onChange={e => updateForm('email', e.target.value)} onBlur={() => validateField('email', registerForm.email)} className={`input-field ${fieldErrors.email ? 'border-red-400 ring-1 ring-red-200' : ''}`} placeholder="farmer@example.com (Optional)" autoComplete="off" />
                    <FieldError error={fieldErrors.email} />
                  </div>
                </div>
                <div>
                  <label className="label">Password *</label>
                  <div className="relative">
                    <input
                      type={showCreatePassword ? 'text' : 'password'}
                      value={registerForm.password}
                      onChange={e => updateForm('password', e.target.value)}
                      onBlur={() => validateField('password', registerForm.password)}
                      className={`input-field pr-10 ${fieldErrors.password ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                      placeholder="Min. 8 characters"
                      autoComplete="new-password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowCreatePassword(p => !p)}
                      aria-label={showCreatePassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                    >
                      {showCreatePassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <FieldError error={fieldErrors.password} />
                </div>
                <div>
                  <label className="label">Address *</label>
                  <input value={registerForm.address} onChange={e => updateForm('address', e.target.value)} onBlur={() => validateField('address', registerForm.address)} className={`input-field ${fieldErrors.address ? 'border-red-400 ring-1 ring-red-200' : ''}`} placeholder="Village / Town" autoComplete="off" />
                  <FieldError error={fieldErrors.address} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Acres of Land *</label>
                    <input type="number" value={registerForm.acres_of_land} onChange={e => updateForm('acres_of_land', e.target.value)} onBlur={() => validateField('acres_of_land', registerForm.acres_of_land)} className={`input-field ${fieldErrors.acres_of_land ? 'border-red-400 ring-1 ring-red-200' : ''}`} placeholder="e.g. 5" autoComplete="off" />
                    <FieldError error={fieldErrors.acres_of_land} />
                  </div>
                  <div>
                    <label className="label">Crop Address *</label>
                    <input value={registerForm.crop_address} onChange={e => updateForm('crop_address', e.target.value)} onBlur={() => validateField('crop_address', registerForm.crop_address)} className={`input-field ${fieldErrors.crop_address ? 'border-red-400 ring-1 ring-red-200' : ''}`} placeholder="Farm location" autoComplete="off" />
                    <FieldError error={fieldErrors.crop_address} />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => { setRegisterForm({ name: '', phone: '', email: '', password: '', address: '', acres_of_land: '', crop_address: '' }); setFieldErrors({}); setShowRegisterModal(false); }} className="btn-ghost">Cancel</button>
                <button type="submit" disabled={regSaving} className="btn-primary flex items-center gap-2">
                  {regSaving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <UserPlus size={16} />}
                  {regSaving ? 'Registering...' : 'Register Farmer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Edit Farmer Modal */}
      {editTarget && (
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...editOverlayProps}>
          <div {...editContentProps} className="modal-content max-w-lg w-full mx-3 max-h-[90vh] overflow-y-auto focus:outline-none">
            <div className="modal-header">
              <h3 className="modal-title">Edit Farmer Profile</h3>
              <button type="button" onClick={() => !editSaving && setEditTarget(null)} aria-label="Close edit farmer modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form onSubmit={handleEditFarmer} noValidate>
              <div className="modal-body space-y-4">
                <div>
                  <label className="label">Full Name *</label>
                  <input
                    value={editForm.name}
                    onChange={e => { setEditForm(f => ({ ...f, name: e.target.value })); if (editErrors.name) validateEditField('name', e.target.value); }}
                    onBlur={() => validateEditField('name', editForm.name)}
                    className={`input-field ${editErrors.name ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    required
                  />
                  <FieldError error={editErrors.name} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Phone *</label>
                    <input
                      value={editForm.phone}
                      onChange={e => {
                        const clean = sanitizeMobileInput(e.target.value);
                        setEditForm(f => ({ ...f, phone: clean }));
                        if (editErrors.phone) validateEditField('phone', clean);
                      }}
                      onPaste={e => {
                        e.preventDefault();
                        const clean = sanitizeMobileInput(e.clipboardData.getData('text'));
                        setEditForm(f => ({ ...f, phone: clean }));
                        validateEditField('phone', clean);
                      }}
                      onBlur={() => validateEditField('phone', editForm.phone)}
                      maxLength={18}
                      inputMode="numeric"
                      className={`input-field ${editErrors.phone ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                      required
                    />
                    <FieldError error={editErrors.phone} />
                  </div>
                  <div>
                    <label className="label">Email</label>
                    <input
                      type="email"
                      value={editForm.email}
                      onChange={e => { setEditForm(f => ({ ...f, email: e.target.value })); if (editErrors.email) validateEditField('email', e.target.value); }}
                      onBlur={() => validateEditField('email', editForm.email)}
                      className={`input-field ${editErrors.email ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    />
                    <FieldError error={editErrors.email} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Address</label>
                    <input value={editForm.address} onChange={e => setEditForm(f => ({ ...f, address: e.target.value }))} className="input-field" />
                  </div>
                  <div>
                    <label className="label">Acres of Land</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editForm.acres_of_land}
                      onChange={e => { setEditForm(f => ({ ...f, acres_of_land: e.target.value })); if (editErrors.acres_of_land) validateEditField('acres_of_land', e.target.value); }}
                      onBlur={() => validateEditField('acres_of_land', editForm.acres_of_land)}
                      className={`input-field ${editErrors.acres_of_land ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    />
                    <FieldError error={editErrors.acres_of_land} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Primary Crop</label>
                    <input value={editForm.primary_crop} onChange={e => setEditForm(f => ({ ...f, primary_crop: e.target.value }))} className="input-field" />
                  </div>
                  <div>
                    <label className="label">Secondary Crop</label>
                    <input value={editForm.secondary_crop} onChange={e => setEditForm(f => ({ ...f, secondary_crop: e.target.value }))} className="input-field" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Soil Type</label>
                    <input value={editForm.soil_type} onChange={e => setEditForm(f => ({ ...f, soil_type: e.target.value }))} className="input-field" />
                  </div>
                  <div>
                    <label className="label">Irrigation Type</label>
                    <input value={editForm.irrigation_type} onChange={e => setEditForm(f => ({ ...f, irrigation_type: e.target.value }))} className="input-field" />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setEditTarget(null)} className="btn-ghost">Cancel</button>
                <button type="submit" disabled={editSaving} className="btn-primary">
                  {editSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!confirmFarmerAction}
        title={confirmFarmerAction?.mode === 'delete' ? 'Disable Farmer Account' : 'Reject Farmer Registration'}
        description="Rejecting this farmer prevents portal sign-in. You can review status in the directory anytime."
        confirmLabel="Reject Farmer"
        variant="danger"
        isLoading={confirmingFarmer}
        previewItems={
          confirmFarmerAction
            ? [
                { label: 'Farmer', value: confirmFarmerAction.farmer.name || '-' },
                { label: 'Mobile', value: confirmFarmerAction.farmer.phone || '-' },
                { label: 'Current Status', value: confirmFarmerAction.farmer.status || '-' },
              ]
            : undefined
        }
        onConfirm={executeConfirmFarmerAction}
        onCancel={() => setConfirmFarmerAction(null)}
      />

      {rejectProfileTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 space-y-4">
            <h3 className="text-base font-bold text-gray-900">
              Rejection Reason ({rejectProfileTarget.name})
            </h3>
            <textarea
              value={rejectProfileReason}
              onChange={(e) => setRejectProfileReason(e.target.value)}
              rows={3}
              placeholder="Enter reason for rejecting profile update (optional)..."
              className="input-field w-full"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={reviewingProfileChange}
                onClick={() => setRejectProfileTarget(null)}
                className="btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reviewingProfileChange}
                onClick={() =>
                  handleReviewProfileChange(
                    rejectProfileTarget.requestId,
                    'rejected',
                    rejectProfileReason.trim() || undefined
                  )
                }
                className="btn-danger px-4 py-2 text-xs"
              >
                {reviewingProfileChange ? 'Rejecting...' : 'Reject Update'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
