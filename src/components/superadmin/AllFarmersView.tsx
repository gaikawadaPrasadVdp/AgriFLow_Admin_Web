'use client';

import { useTranslation } from 'react-i18next';
import { useState, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import managerService from '@/services/managerService';
import { useAuth } from '@/context/AuthContext';
import { Search, MapPin, Eye, EyeOff, X, Phone, Mail, Calendar, Landmark, Shield, UserPlus, Edit2, Check, FileText, Upload, ExternalLink, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import validators, { sanitizeMobileInput } from '@/utils/validators';
import FieldError from '@/components/shared/FieldError';
import { ConfirmDialog, ListSkeleton, PaginationBar, Skeleton, SortableTh, TableSkeleton, useModalDialog } from '@/components/ui';
import { usePagination } from '@/hooks/usePagination';
import { useNotificationFocus } from '@/hooks/useNotificationFocus';

export default function AllFarmersView() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canCreateFarmer = user?.role === 'super_admin' || user?.role === 'admin' || user?.role === 'manager';
  const canManageFarmer = user?.role === 'super_admin' || user?.role === 'admin' || user?.role === 'manager';
  const isSuperAdmin = user?.role === 'super_admin';
  const [search, setSearch] = useState('');
  const [selectedFarmer, setSelectedFarmer] = useState<any>(null);
  const [farmerDetail, setFarmerDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<'summary' | 'agriculture' | 'documents' | 'transactions' | 'bank'>('summary');
  const [docType, setDocType] = useState<'aadhaar' | 'passbook' | 'land' | 'avatar'>('aadhaar');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docUploading, setDocUploading] = useState(false);
  const [docProgress, setDocProgress] = useState<{ pct: number; label: string } | null>(null);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [confirmFarmerAction, setConfirmFarmerAction] = useState<{ farmer: any; mode: 'reject' | 'delete' } | null>(null);
  const [confirmingFarmer, setConfirmingFarmer] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [editForm, setEditForm] = useState({
    name: '', phone: '', email: '', address: '', acres_of_land: '',
    soil_type: '', irrigation_type: '', primary_crop: '', secondary_crop: '',
  });
  const [editErrors, setEditErrors] = useState<Record<string, string | null>>({});
  const [editSaving, setEditSaving] = useState(false);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createSaving, setCreateSaving] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '', phone: '', email: '', password: '', address: '', acres_of_land: '', crop_address: ''
  });
  const [createErrors, setCreateErrors] = useState<Record<string, string | null>>({});
  const { overlayProps: farmerOverlayProps, contentProps: farmerContentProps } = useModalDialog(
    !!selectedFarmer,
    () => { setSelectedFarmer(null); setFarmerDetail(null); }
  );
  const { overlayProps: editOverlayProps, contentProps: editContentProps } = useModalDialog(
    !!editTarget,
    () => !editSaving && setEditTarget(null),
    editSaving
  );
  const { overlayProps: createOverlayProps, contentProps: createContentProps } = useModalDialog(
    showCreateModal,
    () => !createSaving && setShowCreateModal(false),
    createSaving
  );
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');
  const { focusId, focusQuery, clearFocus } = useNotificationFocus();

  useEffect(() => {
    if (focusQuery && !focusId && !search) {
      setSearch(focusQuery);
    }
  }, [focusQuery, focusId, search]);

  const openFarmerDetails = async (farmer: any) => {
    setSelectedFarmer(farmer);
    setFarmerDetail(null);
    setDetailTab('summary');
    setDocFile(null);
    setDetailLoading(true);
    try {
      const data = await adminService.getFarmerDetails(farmer.id);
      setFarmerDetail(data);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load full farmer details');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatusChange = async (farmer: any, status: string) => {
    if (statusUpdating) return;
    setStatusUpdating(true);
    try {
      await managerService.approveFarmer(farmer.id, status, null, user?.id);
      toast.success(`Farmer ${status === 'active' ? 'activated' : status}`);
      queryClient.invalidateQueries({ queryKey: ['superadmin-all-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      setSelectedFarmer((prev: any) => (prev && prev.id === farmer.id ? { ...prev, status } : prev));
      setFarmerDetail((prev: any) => {
        if (!prev) return prev;
        const fObj = prev.farmer || prev;
        return { ...prev, farmer: { ...fObj, status } };
      });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update farmer status');
    } finally {
      setStatusUpdating(false);
    }
  };

  const executeConfirmFarmerAction = async () => {
    if (!confirmFarmerAction) return;
    const { farmer, mode } = confirmFarmerAction;
    setConfirmingFarmer(true);
    try {
      if (mode === 'delete') {
        await adminService.deleteFarmer(farmer.id, user?.id, user?.name, farmer.profileId);
        toast.success('Farmer account rejected');
        if (selectedFarmer?.id === farmer.id) {
          setSelectedFarmer(null);
          setFarmerDetail(null);
        }
      } else {
        await managerService.approveFarmer(farmer.id, 'rejected', null, user?.id);
        toast.success('Farmer rejected');
        setSelectedFarmer((prev: any) => (prev && prev.id === farmer.id ? { ...prev, status: 'rejected' } : prev));
        setFarmerDetail((prev: any) => {
          if (!prev) return prev;
          const fObj = prev.farmer || prev;
          return { ...prev, farmer: { ...fObj, status: 'rejected' } };
        });
      }
      setConfirmFarmerAction(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-all-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast.error(err?.message || 'Action failed');
    } finally {
      setConfirmingFarmer(false);
    }
  };

  const openEditModal = (farmer: any) => {
    setEditErrors({});
    setEditTarget(farmer);
    setEditForm({
      name: farmer.name || '',
      phone: farmer.phone || '',
      email: farmer.email || '',
      address: farmer.address || farmer.farmer_profile?.address || farmer.village || '',
      acres_of_land: (farmer.acres_of_land ?? farmer.farmer_profile?.acres_of_land ?? '') !== null
        ? String(farmer.acres_of_land ?? farmer.farmer_profile?.acres_of_land ?? '')
        : '',
      soil_type: farmer.soil_type || farmer.farmer_profile?.soil_type || '',
      irrigation_type: farmer.irrigation_type || farmer.farmer_profile?.irrigation_type || '',
      primary_crop: farmer.primary_crop || farmer.farmer_profile?.primary_crop || '',
      secondary_crop: farmer.secondary_crop || farmer.farmer_profile?.secondary_crop || '',
    });
  };

  const validateEditField = (field: string, value: string) => {
    let err: string | null = null;
    switch (field) {
      case 'name': err = validators.name(value); break;
      case 'phone': err = validators.phone(value); break;
      case 'email': err = validators.email(value); break;
      case 'acres_of_land': err = value !== '' ? validators.acres(value) : null; break;
      default: break;
    }
    setEditErrors(prev => ({ ...prev, [field]: err }));
    return err;
  };

  const handleEditFarmer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editSaving || !editTarget) return;
    const cleanPhone = sanitizeMobileInput(editForm.phone);
    const nameErr = validateEditField('name', editForm.name);
    const phoneErr = validateEditField('phone', cleanPhone);
    const emailErr = validateEditField('email', editForm.email);
    const acresErr = validateEditField('acres_of_land', editForm.acres_of_land);
    if (nameErr || phoneErr || emailErr || acresErr) return;

    setEditSaving(true);
    try {
      await adminService.updateFarmer(editTarget.id, {
        ...editForm,
        name: editForm.name.trim(),
        phone: cleanPhone,
        email: editForm.email.trim(),
      });
      toast.success('Farmer profile updated successfully');
      const targetId = editTarget.id;
      setEditTarget(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-all-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      if (selectedFarmer?.id === targetId) {
        const refreshed = await adminService.getFarmerDetails(targetId);
        setFarmerDetail(refreshed);
        if (refreshed?.farmer) {
          setSelectedFarmer((prev: any) => prev ? { ...prev, ...refreshed.farmer } : prev);
        }
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update farmer');
    } finally {
      setEditSaving(false);
    }
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFarmer || !docFile) {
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
      await adminService.uploadFarmerDocument(selectedFarmer.id, docType, docFile);
      setDocProgress({ pct: 95, label: 'Syncing verified record...' });
      toast.success('KYC document uploaded');
      setDocFile(null);
      const docs = await adminService.getFarmerDocuments(selectedFarmer.id);
      setFarmerDetail((prev: any) => prev ? { ...prev, documents: docs } : prev);
    } catch (err: any) {
      toast.error(err?.message || 'Document upload failed');
    } finally {
      setDocUploading(false);
      setDocProgress(null);
    }
  };

  const validateCreateField = (field: string, value: string) => {
    let error: string | null = null;
    switch (field) {
      case 'name': error = validators.name(value); break;
      case 'phone': error = validators.phone(value); break;
      case 'email': error = validators.email(value); break;
      case 'password': error = validators.password(value); break;
      case 'address': error = value.trim() ? validators.address(value) : null; break;
      case 'acres_of_land': error = value !== '' ? validators.acres(value) : null; break;
      case 'crop_address': error = value.trim() ? validators.address(value) : null; break;
      default: break;
    }
    setCreateErrors(prev => ({ ...prev, [field]: error }));
    return error;
  };

  const updateCreateForm = (field: string, value: string) => {
    setCreateForm(f => ({ ...f, [field]: value }));
    if (createErrors[field]) validateCreateField(field, value);
  };

  const handleCreateFarmer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createSaving) return;

    const cleanPhone = sanitizeMobileInput(createForm.phone);
    const nameErr = validateCreateField('name', createForm.name);
    const phoneErr = validateCreateField('phone', cleanPhone);
    const emailErr = validateCreateField('email', createForm.email.trim());
    const passErr = validateCreateField('password', createForm.password);
    const addrErr = validateCreateField('address', createForm.address);
    const acresErr = validateCreateField('acres_of_land', createForm.acres_of_land);
    const cropAddrErr = validateCreateField('crop_address', createForm.crop_address);

    if (nameErr || phoneErr || emailErr || passErr || addrErr || acresErr || cropAddrErr) {
      return;
    }

    setCreateSaving(true);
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
        setCreateErrors(prev => ({ ...prev, phone: 'This phone number is already registered' }));
        toast.error('Phone number already exists. Please use a different number.');
        return;
      }

      const payload: any = {
        name: createForm.name.trim(),
        phone: cleanPhone,
        password: createForm.password,
      };
      if (createForm.email.trim()) payload.email = createForm.email.trim();
      if (createForm.address.trim()) payload.address = createForm.address.trim();
      if (createForm.crop_address.trim()) payload.crop_address = createForm.crop_address.trim();
      if (createForm.acres_of_land !== '') payload.acres_of_land = parseFloat(createForm.acres_of_land);

      await adminService.createFarmer(payload);
      toast.success('Farmer created successfully!');
      queryClient.invalidateQueries({ queryKey: ['superadmin-all-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      setShowCreateModal(false);
      setCreateForm({ name: '', phone: '', email: '', password: '', address: '', acres_of_land: '', crop_address: '' });
      setCreateErrors({});
    } catch (err: any) {
      const msg = err?.message || 'Failed to create farmer';
      if (/already|exist|duplicate|phone|conflict/i.test(msg)) {
        setCreateErrors(prev => ({ ...prev, phone: msg }));
      }
      toast.error(msg);
    } finally {
      setCreateSaving(false);
    }
  };

  const { data: farmersResult, isLoading: loading, isFetching, isError } = useQuery<any>({
    queryKey: ['superadmin-all-farmers', page, pageSize, search, sort, order],
    queryFn: () => adminService.getFarmersPaginated({ page, page_size: pageSize, search, sort, order }),
    placeholderData: keepPreviousData,
  });
  const rawFarmers = useMemo(() => farmersResult?.items || [], [farmersResult]);
  const farmers = useMemo(() => {
    if (!focusId) return rawFarmers;
    const exact = rawFarmers.filter((f: any) => String(f.id) === String(focusId));
    return exact.length > 0 ? exact : rawFarmers;
  }, [rawFarmers, focusId]);

  useEffect(() => {
    if (!focusId) return;
    const match = rawFarmers.find((f: any) => String(f.id) === String(focusId));
    if (match) {
      openFarmerDetails(match);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId, rawFarmers]);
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
        <div className="flex flex-wrap items-center gap-3">
          {canCreateFarmer && (
            <button
              type="button"
              onClick={() => {
                setCreateForm({ name: '', phone: '', email: '', password: '', address: '', acres_of_land: '', crop_address: '' });
                setCreateErrors({});
                setShowCreateModal(true);
              }}
              className="btn-primary flex items-center gap-2 shrink-0"
            >
              <UserPlus size={16} /> Create Farmer
            </button>
          )}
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
                <div
                  key={f.id}
                  onClick={() => openFarmerDetails(f)}
                  className="p-4 space-y-2 cursor-pointer hover:bg-gray-50/70 transition-colors"
                >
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
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${f.status === 'active' ? 'bg-green-100 text-green-600' : f.status === 'rejected' || f.status === 'suspended' ? 'bg-red-100 text-red-600' : 'bg-yellow-100 text-yellow-600'}`}>
                        {t(f.status)}
                      </span>
                      <button
                        type="button"
                        onClick={e => { e.stopPropagation(); openFarmerDetails(f); }}
                        aria-label={`View ${f.name}`}
                        className="p-1.5 bg-gray-100 text-gray-500 hover:text-primary-600 rounded-lg hover:bg-primary-50 transition-colors"
                      >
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
                    <tr
                      key={f.id}
                      onClick={() => openFarmerDetails(f)}
                      className="hover:bg-primary-50/30 transition-colors cursor-pointer"
                    >
                      <td className="p-4 font-semibold text-gray-800 break-words">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-500 font-bold shrink-0">{f.name?.[0]}</div>
                          <span className="break-all hover:text-primary-700">{f.name}</span>
                        </div>
                      </td>
                      <td className="p-4 text-gray-600"><p className="break-all">{f.phone}</p><p className="text-xs text-gray-400 break-all">{f.email || t('no_email')}</p></td>
                      <td className="p-4 text-gray-600">
                        <p className="flex items-start gap-1 text-sm break-words"><MapPin size={14} className="text-gray-400 mt-1 shrink-0" />{f.address || 'Unknown'}</p>
                        <p className="text-xs text-primary-600 ml-5 font-semibold shrink-0">{f.acres_of_land || 0} {t('acres')}</p>
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${f.status === 'active' ? 'bg-green-100 text-green-600' : f.status === 'rejected' || f.status === 'suspended' ? 'bg-red-100 text-red-600' : 'bg-yellow-100 text-yellow-600'}`}>
                          {t(f.status)}
                        </span>
                      </td>
                      <td className="p-4 text-gray-500 text-sm">{new Date(f.created_at).toLocaleDateString()}</td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); openFarmerDetails(f); }}
                          aria-label={`View ${f.name}`}
                          className="p-2 bg-gray-100 text-gray-500 hover:text-primary-600 rounded-lg hover:bg-primary-50 transition-colors"
                        >
                          <Eye size={16} />
                        </button>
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

      {selectedFarmer && (() => {
        const farmer = farmerDetail?.farmer || selectedFarmer;
        const address = farmer.address || farmer.farmer_profile?.address || farmer.village;
        const acres = farmer.acres_of_land ?? farmer.farmer_profile?.acres_of_land;
        const bankStatus = farmer.bank_status || farmer.farmer_profile?.bank_status;
        const bankName = farmer.bank_name || farmer.farmer_profile?.bank_name;
        const accountNumber = farmer.account_number || farmer.farmer_profile?.account_number;
        const ifscCode = farmer.ifsc_code || farmer.farmer_profile?.ifsc_code;
        const upiId = farmer.upi_id || farmer.farmer_profile?.upi_id;
        const soilType = farmer.soil_type || farmer.farmer_profile?.soil_type;
        const irrigationType = farmer.irrigation_type || farmer.farmer_profile?.irrigation_type;
        const primaryCrop = farmer.primary_crop || farmer.farmer_profile?.primary_crop;
        const secondaryCrop = farmer.secondary_crop || farmer.farmer_profile?.secondary_crop;
        const cropsList = farmerDetail?.crops || [];
        const txList = farmerDetail?.transactions || [];
        const salesList = farmerDetail?.grainSales || [];
        const docsList = farmerDetail?.documents || [];

        return (
          <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...farmerOverlayProps}>
            <div className="modal-content max-w-2xl w-full mx-3 max-h-[92vh] flex flex-col overflow-hidden" {...farmerContentProps}>
              <div className="modal-header shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center text-white font-bold text-lg shrink-0">
                    {farmer.name?.[0]?.toUpperCase() || 'F'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-gray-900 text-lg truncate">{farmer.name}</h3>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                        farmer.status === 'active'
                          ? 'bg-green-100 text-green-700'
                          : farmer.status === 'rejected' || farmer.status === 'suspended'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-yellow-100 text-yellow-700'
                      }`}>
                        {farmer.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 truncate">
                      {farmer.phone}{farmer.email ? ` • ${farmer.email}` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => { setSelectedFarmer(null); setFarmerDetail(null); }}
                  aria-label="Close farmer details modal"
                  className="btn-icon shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Action Bar: Edit Profile + Suspend / Activate / Approve */}
              {canManageFarmer && (
                <div className="px-6 py-3 bg-gray-50/80 border-b border-gray-100 flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(farmer)}
                    className="px-3.5 py-2 text-xs rounded-xl bg-primary-50 text-primary-700 hover:bg-primary-100 flex items-center gap-1.5 transition-colors font-semibold"
                  >
                    <Edit2 size={14} /> Edit Profile
                  </button>
                  {farmer.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        disabled={statusUpdating}
                        onClick={() => handleStatusChange(farmer, 'active')}
                        className="px-3.5 py-2 text-xs rounded-xl bg-green-600 text-white hover:bg-green-700 flex items-center gap-1.5 transition-colors font-semibold disabled:opacity-50"
                      >
                        <Check size={14} /> Approve Farmer
                      </button>
                      <button
                        type="button"
                        disabled={statusUpdating}
                        onClick={() => setConfirmFarmerAction({ farmer, mode: 'reject' })}
                        className="px-3.5 py-2 text-xs rounded-xl bg-red-50 text-red-700 hover:bg-red-100 flex items-center gap-1.5 transition-colors font-semibold disabled:opacity-50"
                      >
                        <X size={14} /> Reject
                      </button>
                    </>
                  )}
                  {farmer.status === 'active' && (
                    <button
                      type="button"
                      disabled={statusUpdating}
                      onClick={() => handleStatusChange(farmer, 'suspended')}
                      className="px-3.5 py-2 text-xs rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 flex items-center gap-1.5 transition-colors font-semibold disabled:opacity-50"
                    >
                      Suspend Farmer
                    </button>
                  )}
                  {(farmer.status === 'suspended' || farmer.status === 'rejected') && (
                    <button
                      type="button"
                      disabled={statusUpdating}
                      onClick={() => handleStatusChange(farmer, 'active')}
                      className="px-3.5 py-2 text-xs rounded-xl bg-green-50 text-green-700 hover:bg-green-100 border border-green-200 flex items-center gap-1.5 transition-colors font-semibold disabled:opacity-50"
                    >
                      <Check size={14} /> Activate Farmer
                    </button>
                  )}
                  {isSuperAdmin && farmer.status !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() => setConfirmFarmerAction({ farmer, mode: 'delete' })}
                      className="ml-auto px-3 py-2 text-xs rounded-xl bg-red-50 text-red-600 hover:bg-red-100 flex items-center gap-1.5 transition-colors font-semibold"
                      title="Reject & disable account"
                    >
                      <Trash2 size={14} /> Reject Account
                    </button>
                  )}
                </div>
              )}

              {/* 5 Section Tabs */}
              <div className="px-6 pt-3 pb-2 border-b border-gray-100 flex flex-wrap gap-1.5 shrink-0">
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
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      detailTab === key
                        ? 'bg-primary-600 text-white shadow-sm'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="modal-body overflow-y-auto flex-1 space-y-4">
                {detailLoading ? (
                  <div className="space-y-3 py-4">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                  </div>
                ) : (
                  <>
                    {detailTab === 'summary' && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                            <Phone size={16} className="text-primary-500 mt-0.5 shrink-0" />
                            <div>
                              <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">{t('phone') || 'Phone'}</p>
                              <p className="text-sm font-semibold text-gray-800">{farmer.phone || 'N/A'}</p>
                            </div>
                          </div>
                          <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                            <Mail size={16} className="text-primary-500 mt-0.5 shrink-0" />
                            <div>
                              <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">{t('email') || 'Email'}</p>
                              <p className="text-sm font-semibold text-gray-800 break-all">{farmer.email || 'N/A'}</p>
                            </div>
                          </div>
                          <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                            <MapPin size={16} className="text-primary-500 mt-0.5 shrink-0" />
                            <div>
                              <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">{t('village') || 'Village / Address'}</p>
                              <p className="text-sm font-semibold text-gray-800">{address || 'N/A'}</p>
                            </div>
                          </div>
                          <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                            <Shield size={16} className="text-primary-500 mt-0.5 shrink-0" />
                            <div>
                              <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">{t('aadhaar') || 'Aadhaar'}</p>
                              <p className="text-sm font-semibold text-gray-800">{farmer.aadhaar_number || 'N/A'}</p>
                            </div>
                          </div>
                          <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl sm:col-span-2">
                            <Calendar size={16} className="text-primary-500 mt-0.5 shrink-0" />
                            <div>
                              <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">{t('joined_date') || 'Joined Date'}</p>
                              <p className="text-sm font-semibold text-gray-800">
                                {farmer.created_at
                                  ? new Date(farmer.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
                                  : 'N/A'}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3 text-center">
                          <div className="bg-primary-50 rounded-xl p-3">
                            <p className="text-xl font-bold text-primary-700">{cropsList.length}</p>
                            <p className="text-xs text-gray-500 font-medium">{t('crops') || 'Crops'}</p>
                          </div>
                          <div className="bg-green-50 rounded-xl p-3">
                            <p className="text-xl font-bold text-green-700">{txList.length}</p>
                            <p className="text-xs text-gray-500 font-medium">{t('txns') || 'Transactions'}</p>
                          </div>
                          <div className="bg-amber-50 rounded-xl p-3">
                            <p className="text-xl font-bold text-amber-700">{salesList.length}</p>
                            <p className="text-xs text-gray-500 font-medium">{t('sales') || 'Grain Sales'}</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {detailTab === 'agriculture' && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Agriculture Profile</h4>
                          {canManageFarmer && (
                            <button
                              type="button"
                              onClick={() => openEditModal(farmer)}
                              className="text-xs font-semibold text-primary-600 hover:text-primary-700 flex items-center gap-1"
                            >
                              <Edit2 size={12} /> Edit Agriculture
                            </button>
                          )}
                        </div>
                        <div className="bg-gray-50 rounded-xl divide-y divide-gray-100">
                          {[
                            ['Land Area', acres ? `${acres} Acres` : 'Not set'],
                            ['Primary Crop', primaryCrop || 'Not set'],
                            ['Secondary Crop', secondaryCrop || 'Not set'],
                            ['Soil Type', soilType || 'Not set'],
                            ['Irrigation Type', irrigationType || 'Not set'],
                          ].map(([k, v]) => (
                            <div key={k} className="flex justify-between items-center px-4 py-2.5 text-sm">
                              <span className="text-gray-500 text-xs">{k}</span>
                              <span className="text-gray-900 text-xs font-semibold">{v}</span>
                            </div>
                          ))}
                        </div>
                        {cropsList.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-xs font-bold text-gray-700">Active Crops ({cropsList.length})</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {cropsList.map((c: any) => (
                                <div key={c.id} className="bg-primary-50/60 px-3 py-2 rounded-lg flex justify-between items-center text-xs">
                                  <span className="font-semibold text-gray-800">{c.crop_name || c.crop_type || 'Crop'}</span>
                                  <span className="text-gray-600 font-medium">{c.acres ? `${c.acres} ac` : ''}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {detailTab === 'documents' && (
                      <div className="space-y-4">
                        <h4 className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                          <FileText size={14} className="text-primary-600" /> KYC Documents ({docsList.length})
                        </h4>
                        {docsList.length > 0 ? (
                          <div className="space-y-2">
                            {docsList.map((doc: any) => (
                              <div key={doc.id} className="bg-gray-50 px-3 py-2.5 rounded-xl flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-gray-800 uppercase">{doc.document_type}</p>
                                  <p className="text-[11px] text-gray-400">
                                    {(doc.size_bytes / 1024).toFixed(1)} KB • {new Date(doc.created_at).toLocaleDateString('en-IN')}
                                  </p>
                                </div>
                                {doc.url && (
                                  <a
                                    href={doc.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs font-semibold text-primary-600 hover:text-primary-700 inline-flex items-center gap-1 shrink-0"
                                  >
                                    View <ExternalLink size={12} />
                                  </a>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-gray-400">No KYC documents uploaded yet.</p>
                        )}

                        {canManageFarmer && (
                          <form onSubmit={handleUploadDoc} noValidate className="bg-gray-50 p-3 rounded-xl space-y-2.5 border border-gray-100">
                            <p className="text-xs font-semibold text-gray-700">Upload / Update Document</p>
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
                                className="btn-primary py-1.5 px-3.5 text-xs flex items-center gap-1 disabled:opacity-50"
                              >
                                <Upload size={13} /> {docUploading ? 'Uploading...' : 'Upload'}
                              </button>
                            </div>
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,.webp,.pdf"
                              onChange={e => setDocFile(e.target.files?.[0] || null)}
                              className="block w-full text-xs text-gray-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
                            />
                            {docProgress && (
                              <div className="space-y-1 pt-1">
                                <div className="flex justify-between text-[11px] font-medium text-primary-700">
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
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold text-gray-700">
                          {t('past_transactions') || 'Past Transactions'} ({txList.length})
                        </h4>
                        {txList.length > 0 ? (
                          <div className="max-h-72 overflow-y-auto pr-1 space-y-2 custom-scrollbar">
                            {txList.map((tx: any) => (
                              <div key={tx.id} className="bg-gray-50 p-3 rounded-xl flex justify-between items-center gap-3">
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs text-gray-800 font-semibold truncate">{tx.description || tx.category || 'Transaction'}</p>
                                  <p className="text-[11px] text-gray-400">
                                    {tx.created_at ? new Date(tx.created_at).toLocaleDateString('en-IN') : ''}
                                  </p>
                                </div>
                                <span className={`text-xs font-bold whitespace-nowrap ${tx.direction === 'credit' ? 'text-green-600' : 'text-red-500'}`}>
                                  {tx.direction === 'credit' ? '+' : '-'}₹{Number(tx.amount || 0).toLocaleString('en-IN')}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-gray-400">No transactions recorded yet.</p>
                        )}
                      </div>
                    )}

                    {detailTab === 'bank' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                            <Landmark size={13} className="text-primary-600" /> Bank Details
                          </h4>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                            bankStatus === 'verified' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                          }`}>
                            {bankStatus || 'Not verified'}
                          </span>
                        </div>
                        <div className="bg-gray-50 rounded-xl divide-y divide-gray-100">
                          {[
                            ['Bank Name', bankName || 'Not provided'],
                            ['Account Number', accountNumber ? `•••• ${String(accountNumber).slice(-4)}` : 'Not provided'],
                            ['IFSC Code', ifscCode || 'Not provided'],
                            ['UPI ID', upiId || 'Not provided'],
                          ].map(([k, v]) => (
                            <div key={k} className="flex justify-between items-center px-4 py-2.5 text-sm">
                              <span className="text-gray-500 text-xs">{k}</span>
                              <span className="text-gray-900 text-xs font-semibold">{v}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="modal-footer shrink-0">
                <button
                  type="button"
                  onClick={() => { setSelectedFarmer(null); setFarmerDetail(null); }}
                  className="btn-ghost"
                >
                  {t('close') || 'Close'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {editTarget && (
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...editOverlayProps}>
          <div {...editContentProps} className="modal-content max-w-lg w-full mx-3 max-h-[90vh] overflow-y-auto focus:outline-none">
            <div className="modal-header">
              <h3 className="modal-title">Edit Farmer Profile</h3>
              <button type="button" onClick={() => !editSaving && setEditTarget(null)} aria-label="Close edit farmer modal" className="btn-icon">
                <X size={18} />
              </button>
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">Phone (10 digits) *</label>
                    <input
                      value={editForm.phone}
                      onChange={e => {
                        const clean = sanitizeMobileInput(e.target.value);
                        setEditForm(f => ({ ...f, phone: clean }));
                        if (editErrors.phone) validateEditField('phone', clean);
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
                    <label className="label">Email Address</label>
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
                <div>
                  <label className="label">Address / Village</label>
                  <input
                    value={editForm.address}
                    onChange={e => setEditForm(f => ({ ...f, address: e.target.value }))}
                    className="input-field"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">Land Area (Acres)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editForm.acres_of_land}
                      onChange={e => { setEditForm(f => ({ ...f, acres_of_land: e.target.value })); if (editErrors.acres_of_land) validateEditField('acres_of_land', e.target.value); }}
                      onBlur={() => validateEditField('acres_of_land', editForm.acres_of_land)}
                      className={`input-field ${editErrors.acres_of_land ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    />
                    <FieldError error={editErrors.acres_of_land} />
                  </div>
                  <div>
                    <label className="label">Primary Crop</label>
                    <input
                      value={editForm.primary_crop}
                      onChange={e => setEditForm(f => ({ ...f, primary_crop: e.target.value }))}
                      className="input-field"
                      placeholder="e.g. Cotton"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="label">Secondary Crop</label>
                    <input
                      value={editForm.secondary_crop}
                      onChange={e => setEditForm(f => ({ ...f, secondary_crop: e.target.value }))}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label">Soil Type</label>
                    <input
                      value={editForm.soil_type}
                      onChange={e => setEditForm(f => ({ ...f, soil_type: e.target.value }))}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label">Irrigation Type</label>
                    <input
                      value={editForm.irrigation_type}
                      onChange={e => setEditForm(f => ({ ...f, irrigation_type: e.target.value }))}
                      className="input-field"
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setEditTarget(null)} disabled={editSaving} className="btn-ghost">
                  Cancel
                </button>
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
        onCancel={() => !confirmingFarmer && setConfirmFarmerAction(null)}
        onConfirm={executeConfirmFarmerAction}
      />

      {showCreateModal && (
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...createOverlayProps}>
          <div {...createContentProps} className="modal-content max-w-lg w-full mx-3 max-h-[90vh] overflow-y-auto focus:outline-none">
            <div className="modal-header">
              <h3 className="modal-title">Create New Farmer</h3>
              <button type="button" onClick={() => !createSaving && setShowCreateModal(false)} aria-label="Close create farmer modal" className="btn-icon">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateFarmer} noValidate autoComplete="off">
              <div className="modal-body space-y-4">
                <div>
                  <label className="label">Full Name *</label>
                  <input
                    value={createForm.name}
                    onChange={e => updateCreateForm('name', e.target.value)}
                    onBlur={() => validateCreateField('name', createForm.name)}
                    className={`input-field ${createErrors.name ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    placeholder="Farmer full name"
                    required
                  />
                  <FieldError error={createErrors.name} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">Phone (10 digits) *</label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={createForm.phone}
                      onChange={e => {
                        const clean = sanitizeMobileInput(e.target.value);
                        setCreateForm(f => ({ ...f, phone: clean }));
                        validateCreateField('phone', clean);
                      }}
                      className={`input-field ${createErrors.phone ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                      placeholder="10-digit mobile"
                      required
                    />
                    <FieldError error={createErrors.phone} />
                  </div>
                  <div>
                    <label className="label">Password *</label>
                    <div className="relative">
                      <input
                        type={showCreatePassword ? 'text' : 'password'}
                        value={createForm.password}
                        onChange={e => updateCreateForm('password', e.target.value)}
                        onBlur={() => validateCreateField('password', createForm.password)}
                        className={`input-field pr-10 ${createErrors.password ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                        placeholder="Min 8 chars, letter & number"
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
                    <FieldError error={createErrors.password} />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">Email</label>
                    <input
                      type="email"
                      value={createForm.email}
                      onChange={e => updateCreateForm('email', e.target.value)}
                      onBlur={() => validateCreateField('email', createForm.email)}
                      className={`input-field ${createErrors.email ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                      placeholder="farmer@example.com"
                    />
                    <FieldError error={createErrors.email} />
                  </div>
                  <div>
                    <label className="label">Land (Acres)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={createForm.acres_of_land}
                      onChange={e => updateCreateForm('acres_of_land', e.target.value)}
                      onBlur={() => validateCreateField('acres_of_land', createForm.acres_of_land)}
                      className={`input-field ${createErrors.acres_of_land ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                      placeholder="e.g. 5.5"
                    />
                    <FieldError error={createErrors.acres_of_land} />
                  </div>
                </div>
                <div>
                  <label className="label">Address / Village</label>
                  <input
                    value={createForm.address}
                    onChange={e => updateCreateForm('address', e.target.value)}
                    className={`input-field ${createErrors.address ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    placeholder="Village, Mandal, District"
                  />
                  <FieldError error={createErrors.address} />
                </div>
                <div>
                  <label className="label">Crop Address</label>
                  <input
                    value={createForm.crop_address}
                    onChange={e => updateCreateForm('crop_address', e.target.value)}
                    className={`input-field ${createErrors.crop_address ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    placeholder="Farm / survey location"
                  />
                  <FieldError error={createErrors.crop_address} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => !createSaving && setShowCreateModal(false)} disabled={createSaving} className="btn-ghost">
                  Cancel
                </button>
                <button type="submit" disabled={createSaving} className="btn-primary">
                  {createSaving ? 'Creating...' : 'Create Farmer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
