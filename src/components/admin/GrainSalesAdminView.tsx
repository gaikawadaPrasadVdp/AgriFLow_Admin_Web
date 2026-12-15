'use client';

import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import managerService from '@/services/managerService';
import adminService from '@/services/adminService';
import marketService from '@/services/marketService';
import { Wheat, Search, CheckCircle, X, Plus, ClipboardCheck, Edit2, IndianRupee } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { quintalsToKg, kgToQuintals } from '@/utils/units';
import { ListSkeleton, Modal, PaginationBar, SearchableSelect, SortableTh, TableSkeleton, WorkflowStepper, useModalDialog } from '@/components/ui';
import { formatLocalizedDate, translateStatus } from '@/lib/i18nLabels';
import { usePagination } from '@/hooks/usePagination';

const GRAIN_TYPES = ['Rice', 'Wheat', 'Maize', 'Cotton', 'Groundnut', 'Sugarcane', 'Turmeric', 'Chili'];

export default function GrainSalesAdminView() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const canManageGrainSales =
    user?.role === 'super_admin' || user?.role === 'admin' || user?.role === 'manager';
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [showLogModal, setShowLogModal] = useState(false);
  const [selectedSale, setSelectedSale] = useState<any>(null);
  const [reviewTarget, setReviewTarget] = useState<any>(null);
  const [reviewForm, setReviewForm] = useState({
    good_qty: '',
    bad_qty: '0',
    total_amount: '',
    amountEdited: false,
    rejection_reason: '',
    approve: true,
  });
  const [yieldTarget, setYieldTarget] = useState<any>(null);
  const [yieldForm, setYieldForm] = useState({ good_qty: '', waste_qty: '0' });
  const [payTarget, setPayTarget] = useState<any>(null);
  const [payRef, setPayRef] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const { overlayProps: logOverlayProps, contentProps: logContentProps } = useModalDialog(
    showLogModal,
    () => { if (!saving) setShowLogModal(false); },
    saving
  );
  const { overlayProps: reviewOverlayProps, contentProps: reviewContentProps } = useModalDialog(
    !!reviewTarget,
    () => { if (!actionLoading) setReviewTarget(null); },
    actionLoading
  );
  const { overlayProps: yieldOverlayProps, contentProps: yieldContentProps } = useModalDialog(
    !!yieldTarget,
    () => { if (!actionLoading) setYieldTarget(null); },
    actionLoading
  );
  const { overlayProps: payOverlayProps, contentProps: payContentProps } = useModalDialog(
    !!payTarget,
    () => { if (!actionLoading) setPayTarget(null); },
    actionLoading
  );
  const [form, setForm] = useState({
    farmer_id: '',
    grain_type: '',
    grade: 'A',
    raw_material_kg: '',
    good_material_kg: '',
    wastage_kg: ''
  });

  const { data: salesResult, isLoading: loading, isFetching } = useQuery<any>({
    queryKey: ['admin-grain-sales', page, pageSize, filter, search, sort, order],
    queryFn: () => managerService.getGrainSalesPaginated({ page, page_size: pageSize, status: filter, search, sort, order }),
    enabled: !!user?.id,
    placeholderData: keepPreviousData,
  });
  const sales = salesResult?.items || [];
  const pagination = salesResult?.pagination || { page, page_size: pageSize, total: sales.length, total_pages: 1 };

  const { data: farmersData, isLoading: farmersLoading } = useQuery<any>({
    queryKey: ['admin-farmers'],
    queryFn: () => adminService.getFarmers(),
    enabled: !!user?.id,
  });
  const farmers = Array.isArray(farmersData) ? farmersData : (farmersData?.farmers || []);

  const { data: farmerCrops = [] } = useQuery<any[]>({
    queryKey: ['admin-crops-for-grain-sales'],
    queryFn: () => adminService.getCrops({ page_size: 200 }),
    enabled: !!user?.id,
    staleTime: 60_000,
  });
  const { data: marketRates = [] } = useQuery<any[]>({
    queryKey: ['admin-market-rates-for-grain-sales'],
    queryFn: () => marketService.getRates(),
    enabled: !!user?.id,
    staleTime: 60_000,
  });
  const allCropOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const c of GRAIN_TYPES) {
      seen.set(c.toLowerCase(), c);
    }
    for (const r of marketRates) {
      const name = String(r?.crop_type || '').trim();
      if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
    }
    for (const c of farmerCrops) {
      const name = String(c?.crop_type || '').trim();
      if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
    }
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
  }, [marketRates, farmerCrops]);

  const invalidateGrainQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-grain-sales'] });
    queryClient.invalidateQueries({ queryKey: ['admin-transactions'] });
    queryClient.invalidateQueries({ queryKey: ['admin-billing-tx'] });
    queryClient.invalidateQueries({ queryKey: ['admin-billing-summary'] });
    queryClient.invalidateQueries({ queryKey: ['admin-warehouses'] });
    queryClient.invalidateQueries({ queryKey: ['admin-warehouse-inventory'] });
    queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
  };

  const openReviewModal = (sale: any, approve = true) => {
    const rawQ = kgToQuintals(sale.raw_material_kg || 0, 4);
    const defaultGood = sale.good_material_kg > 0 ? kgToQuintals(sale.good_material_kg, 4) : rawQ;
    const defaultBad = kgToQuintals(sale.wastage_kg || 0, 4);
    const rate = Number(sale.price_per_kg || sale.offered_price_per_kg || 0);
    const computedTotal = rate > 0 ? Math.round(quintalsToKg(defaultGood) * rate) : 0;
    const initialTotal = sale.total_amount && Number(sale.total_amount) > 0
      ? String(Math.round(Number(sale.total_amount)))
      : computedTotal > 0
        ? String(computedTotal)
        : '';
    setReviewTarget(sale);
    setReviewForm({
      good_qty: String(defaultGood),
      bad_qty: String(defaultBad),
      total_amount: initialTotal,
      amountEdited: false,
      rejection_reason: '',
      approve,
    });
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    const goodKg = quintalsToKg(parseFloat(reviewForm.good_qty) || 0);
    const badKg = quintalsToKg(parseFloat(reviewForm.bad_qty) || 0);
    if (goodKg < 0 || badKg < 0) return toast.error('Quantities cannot be negative');
    let parsedTotalAmount: number | null = null;
    if (reviewForm.approve) {
      if (goodKg <= 0) return toast.error('Good quantity must be greater than 0 to approve');
      const rawKg = Number(reviewTarget.raw_material_kg || 0);
      if (rawKg > 0 && Math.abs((goodKg + badKg) - rawKg) > 0.01) {
        return toast.error(
          `Good + Bad quantity (${kgToQuintals(goodKg + badKg, 4)} Q) must equal raw intake (${kgToQuintals(rawKg, 4)} Q)`
        );
      }
      if (reviewForm.total_amount.trim() !== '') {
        const amt = parseFloat(reviewForm.total_amount);
        if (isNaN(amt) || amt <= 0) {
          return toast.error('Total payout amount must be greater than 0');
        }
        parsedTotalAmount = amt;
      }
    }
    if (!reviewForm.approve && !reviewForm.rejection_reason.trim()) {
      return toast.error('Please enter a rejection reason');
    }

    setActionLoading(true);
    try {
      await managerService.reviewGrainSale(reviewTarget.id, {
        booking_slot_id: reviewTarget.booking_slot_id || null,
        good_quantity_kg: goodKg,
        bad_quantity_kg: badKg,
        rejection_reason: reviewForm.rejection_reason.trim() || null,
        approve: reviewForm.approve,
        ...(parsedTotalAmount !== null ? { total_amount: parsedTotalAmount } : {}),
      });
      toast.success(reviewForm.approve ? 'Grain sale approved!' : 'Grain sale rejected');
      setReviewTarget(null);
      setSelectedSale(null);
      invalidateGrainQueries();
    } catch (err: any) {
      toast.error(err.message || 'Review failed');
    } finally {
      setActionLoading(false);
    }
  };

  const openYieldModal = (sale: any) => {
    setYieldTarget(sale);
    setYieldForm({
      good_qty: String(kgToQuintals(sale.good_material_kg || 0, 4)),
      waste_qty: String(kgToQuintals(sale.wastage_kg || 0, 4)),
    });
  };

  const handleYieldSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!yieldTarget) return;
    const goodKg = quintalsToKg(parseFloat(yieldForm.good_qty));
    const wasteKg = quintalsToKg(parseFloat(yieldForm.waste_qty || '0'));
    if (isNaN(goodKg) || isNaN(wasteKg) || goodKg < 0 || wasteKg < 0) return toast.error('Quantities cannot be negative');
    if (yieldTarget.raw_material_kg > 0 && goodKg + wasteKg > yieldTarget.raw_material_kg + 1) {
      return toast.error(`Good + Wastage cannot exceed raw material (${kgToQuintals(yieldTarget.raw_material_kg, 4)} Qtl)`);
    }

    setActionLoading(true);
    try {
      await managerService.editYield(yieldTarget.id, goodKg, wasteKg);
      toast.success(t('yield_updated_success', 'Yield updated successfully!'));
      setYieldTarget(null);
      setSelectedSale(null);
      invalidateGrainQueries();
    } catch (err: any) {
      toast.error(err.message || t('failed_to_update_yield', 'Failed to update yield'));
    } finally {
      setActionLoading(false);
    }
  };

  const openPayModal = (sale: any) => {
    setPayTarget(sale);
    setPayRef('');
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    if (Number(payTarget.total_amount || 0) <= 0) {
      toast.error('Total payout must be greater than ₹0 before marking as paid.');
      return;
    }
    setActionLoading(true);
    try {
      await managerService.payGrainSale(payTarget.id, payRef.trim() || undefined, user?.id);
      toast.success(t('farmer_paid_successfully', 'Farmer paid successfully!'));
      setPayTarget(null);
      setSelectedSale(null);
      invalidateGrainQueries();
    } catch (err: any) {
      toast.error(err.message || t('payment_failed', 'Payment failed'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleLogCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.farmer_id || !form.grain_type.trim() || !form.raw_material_kg || !form.good_material_kg) {
      return toast.error('Please fill all required fields');
    }
    
    const rawQty = parseFloat(form.raw_material_kg);
    const goodQty = parseFloat(form.good_material_kg);
    const wastageQty = parseFloat(form.wastage_kg || '0');

    if (isNaN(rawQty) || rawQty <= 0) {
      return toast.error('Raw material quantity must be greater than 0');
    }
    if (isNaN(goodQty) || goodQty < 0 || isNaN(wastageQty) || wastageQty < 0) {
      return toast.error('Good quantity and wastage cannot be negative');
    }

    if (Math.abs((goodQty + wastageQty) - rawQty) > 0.01) {
      return toast.error('Good Quantity + Wastage must equal Total Raw Material');
    }

    setSaving(true);
    try {
      await managerService.procureCrop({
        farmer_id: form.farmer_id,
        grain_type: form.grain_type,
        grade: form.grade,
        raw_material_kg: quintalsToKg(rawQty),
        good_material_kg: quintalsToKg(goodQty),
        wastage_kg: quintalsToKg(wastageQty)
      }, user?.id);
      toast.success('Crop procurement logged successfully!');
      setShowLogModal(false);
      setForm({ farmer_id: '', grain_type: '', grade: 'A', raw_material_kg: '', good_material_kg: '', wastage_kg: '' });
      queryClient.invalidateQueries({ queryKey: ['admin-grain-sales'] });
    } catch (err: any) {
      toast.error(err.message || 'Failed to log crop');
    } finally {
      setSaving(false);
    }
  };

  const filtered = sales;

  const statusBadge = (s: string) => (
    {
      pending: 'badge-yellow',
      received: 'badge-purple',
      approved: 'badge-green',
      paid: 'badge-blue',
      rejected: 'badge-red',
    }[s] || 'badge-gray'
  );

  const statusTabs = ['all', 'pending', 'received', 'approved', 'paid', 'rejected'];
  const statusCounts: Record<string, number> = {
    all: sales.length,
    pending: sales.filter((s: any) => s.status === 'pending').length,
    received: sales.filter((s: any) => s.status === 'received').length,
    approved: sales.filter((s: any) => s.status === 'approved').length,
    paid: sales.filter((s: any) => s.status === 'paid').length,
    rejected: sales.filter((s: any) => s.status === 'rejected').length,
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">{t('grain_sales', 'Grain Sales & Procurement')}</h1>
          <p className="page-subtitle">Review farmer grain offers, log procurement, edit yield, and issue payouts.</p>
        </div>
        <button onClick={() => setShowLogModal(true)} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> {t('log_received_crop', 'Log Received Crop')}
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => { setSearch(e.target.value); resetPage(); }} placeholder={t("search_farmer_grain")} className="input-field pl-10" />
        </div>
        <div className="tab-nav scroll-snap-x mb-0 flex-shrink-0 overflow-x-auto">
          {statusTabs.map(s => (
            <button key={s} className={`tab-btn scroll-snap-item capitalize ${filter === s ? 'active' : ''}`} onClick={() => { setFilter(s); resetPage(); }}>
              {translateStatus(t, s)}
              {statusCounts[s] > 0 && (
                <span className={`ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${filter === s ? 'bg-white/30 text-white' : 'bg-gray-200 text-gray-600'}`}>
                  {statusCounts[s]}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        {/* Mobile cards */}
        <div className="sm:hidden divide-y divide-gray-100">
          {loading ? (
            <ListSkeleton rows={4} />
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 text-gray-400 space-y-2">
              <p>No procurements found.</p>
              {(search || filter !== 'all') && (
                <button type="button" onClick={() => { setSearch(''); setFilter('all'); resetPage(); }} className="text-xs font-semibold text-primary-600 hover:underline">
                  Clear filters
                </button>
              )}
            </div>
          ) : filtered.map((s: any) => (
            <div key={s.id} onClick={() => setSelectedSale(s)} className="w-full text-left px-4 py-3 hover:bg-gray-50 cursor-pointer space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold text-gray-800 text-sm">{s.farmer_name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{s.grain_type} · Grade {s.grade} {s.farmer_phone ? `· ${s.farmer_phone}` : ''}</p>
                </div>
                <span className={`badge ${statusBadge(s.status)}`}>{translateStatus(t, s.status)}</span>
              </div>
              <div className="flex justify-between text-xs text-gray-500">
                <span>{kgToQuintals(s.good_material_kg || s.raw_material_kg, 4)} Quintals {s.good_material_kg > 0 ? 'good' : 'offered'}</span>
                <span className="font-semibold text-gray-700">₹{(s.total_amount || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex gap-2 flex-wrap pt-1" onClick={e => e.stopPropagation()}>
                {canManageGrainSales && (s.status === 'pending' || s.status === 'received') && (
                  <button onClick={() => openReviewModal(s, true)} className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-primary-50 text-primary-700 hover:bg-primary-100 flex items-center gap-1">
                    <ClipboardCheck size={12} /> {t('review', 'Review')}
                  </button>
                )}
                {(s.status === 'received' || s.status === 'approved') && (
                  <button onClick={() => openYieldModal(s)} className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 flex items-center gap-1">
                    <Edit2 size={12} /> {t('edit_yield', 'Edit Yield')}
                  </button>
                )}
                {canManageGrainSales && s.status === 'approved' && (
                  <button onClick={() => openPayModal(s)} className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-green-600 text-white hover:bg-green-700 flex items-center gap-1">
                    <IndianRupee size={12} /> {t('pay_farmer', 'Pay Farmer')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        {/* Desktop table */}
        <div className="hidden sm:block table-container">
          <table className="data-table">
            <thead><tr>
              <th>{t("farmer")}</th>
              <SortableTh label={t("grain_grade")} column="grain_type" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <SortableTh label={t("good_qty_quintals", "Good Qty (Quintals)")} column="good_material_kg" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <SortableTh label={t("est_amount")} column="total_amount" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <SortableTh label={t("status")} column="status" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <SortableTh label={t("date")} column="created_at" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <th>{t("action")}</th>
            </tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={7} className="p-0"><TableSkeleton rows={5} /></td></tr>
                : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-10 text-gray-400">
                      <p>No procurements found.</p>
                      {(search || filter !== 'all') && (
                        <button type="button" onClick={() => { setSearch(''); setFilter('all'); resetPage(); }} className="mt-2 text-xs font-semibold text-primary-600 hover:underline">
                          Clear filters
                        </button>
                      )}
                    </td>
                  </tr>
                )
                  : filtered.map((s: any) => (
                    <tr key={s.id} onClick={() => setSelectedSale(s)} className="cursor-pointer hover:bg-gray-50 transition-colors">
                      <td>
                        <div>
                          <p className="font-semibold text-gray-800">{s.farmer_name}</p>
                          {s.farmer_phone && <p className="text-xs text-gray-400">{s.farmer_phone}</p>}
                        </div>
                      </td>
                      <td>
                        <span className="font-semibold">{s.grain_type}</span>
                        <span className="ml-2 badge bg-gray-100 text-gray-600">{t('grade')} {s.grade}</span>
                      </td>
                      <td className="text-green-600 font-semibold">
                        {kgToQuintals(s.good_material_kg || s.raw_material_kg, 4)}
                        {s.good_material_kg === 0 && s.raw_material_kg > 0 && <span className="ml-1 text-[10px] text-gray-400">(offered)</span>}
                      </td>
                      <td className="font-bold">₹{(s.total_amount || 0).toLocaleString('en-IN')}</td>
                      <td><span className={`badge ${statusBadge(s.status)}`}>{translateStatus(t, s.status)}</span></td>
                      <td className="text-xs">{formatLocalizedDate(s.created_at, i18n.language)}</td>
                      <td onClick={e => e.stopPropagation()}>
                        <div className="flex gap-1.5 items-center flex-wrap">
                          {canManageGrainSales && (s.status === 'pending' || s.status === 'received') && (
                            <button onClick={() => openReviewModal(s, true)} className="text-xs bg-primary-50 text-primary-700 hover:bg-primary-100 font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1">
                              <ClipboardCheck size={12} /> {t('review', 'Review')}
                            </button>
                          )}
                          {(s.status === 'received' || s.status === 'approved') && (
                            <button onClick={() => openYieldModal(s)} className="text-xs bg-amber-50 text-amber-700 hover:bg-amber-100 font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1">
                              <Edit2 size={12} /> {t('edit_yield', 'Edit Yield')}
                            </button>
                          )}
                          {canManageGrainSales && s.status === 'approved' && (
                            <button onClick={() => openPayModal(s)} className="text-xs bg-green-600 text-white hover:bg-green-700 font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1">
                              <IndianRupee size={12} /> {t('pay_farmer', 'Pay')}
                            </button>
                          )}
                          {s.status === 'paid' && (
                            <span className="text-xs text-blue-600 font-semibold bg-blue-50 px-2 py-1 rounded flex items-center gap-1">
                              <CheckCircle size={12} /> {translateStatus(t, 'paid')}
                            </span>
                          )}
                          {s.status === 'rejected' && (
                            <span className="text-xs text-red-600 font-semibold bg-red-50 px-2 py-1 rounded">{translateStatus(t, 'rejected')}</span>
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

      {showLogModal && (
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...logOverlayProps}>
          <div className="modal-content w-full mx-3 max-h-[90vh] overflow-y-auto" {...logContentProps}>
            <div className="modal-header">
              <div className="flex items-center gap-3"><div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center"><Wheat size={20} className="text-amber-600" /></div><div><h3 className="font-bold text-gray-800">{t('log_received_crop')}</h3></div></div>
              <button type="button" onClick={() => setShowLogModal(false)} aria-label="Close log crop modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form id="log-crop-form" onSubmit={handleLogCrop} noValidate className="modal-body space-y-4">
              
              <div>
                <label className="label">Farmer *</label>
                <SearchableSelect
                  ariaLabel="Select Farmer"
                  value={form.farmer_id}
                  placeholder={farmersLoading ? 'Loading farmers...' : '-- Select Farmer --'}
                  emptyOptionLabel="-- Select Farmer --"
                  searchPlaceholder="Search farmer by name or phone..."
                  options={farmers.filter((f: any) => f.status === 'active').map((f: any) => ({
                    value: String(f.id),
                    label: `${f.name} (${f.phone})`,
                  }))}
                  onChange={(val) => setForm(f => ({ ...f, farmer_id: val }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Crop Type *</label>
                  <SearchableSelect
                    ariaLabel="Select Crop Type"
                    value={form.grain_type}
                    placeholder="-- Select or type crop --"
                    emptyOptionLabel="-- Empty / Clear --"
                    searchPlaceholder="Search crop type..."
                    allowCustom
                    customPlaceholder="Type custom crop & press Enter..."
                    options={allCropOptions.map((g) => ({ value: g, label: g }))}
                    onChange={(val) => setForm(f => ({ ...f, grain_type: val }))}
                  />
                </div>
                <div>
                  <label className="label">Grade *</label>
                  <select value={form.grade} onChange={e => setForm(f => ({ ...f, grade: e.target.value }))} className="input-field" required>
                    {['A', 'B', 'C'].map(g => <option key={g} value={g}>Grade {g}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div className="flex flex-col">
                  <label className="label leading-tight mb-1.5">{t('total_raw_qty_qtl')} *</label>
                  <input type="number" step="0.1" min="0.1" value={form.raw_material_kg} onChange={e => {
                    const raw = e.target.value;
                    setForm(f => {
                      const good = parseFloat(f.good_material_kg) || 0;
                      const r = parseFloat(raw) || 0;
                      return { ...f, raw_material_kg: raw, wastage_kg: (r - good) > 0 ? (r - good).toFixed(2) : '0' };
                    });
                  }} className="input-field min-h-[42px]" placeholder="e.g. 10" required />
                </div>
                <div className="flex flex-col">
                  <label className="label leading-tight mb-1.5">{t('good_qty_qtl')} *</label>
                  <input type="number" step="0.1" min="0" value={form.good_material_kg} onChange={e => {
                    const good = e.target.value;
                    setForm(f => {
                      const raw = parseFloat(f.raw_material_kg) || 0;
                      const g = parseFloat(good) || 0;
                      return { ...f, good_material_kg: good, wastage_kg: (raw - g) > 0 ? (raw - g).toFixed(2) : '0' };
                    });
                  }} className="input-field min-h-[42px]" placeholder="e.g. 9.5" required />
                </div>
                <div className="flex flex-col">
                  <label className="label leading-tight mb-1.5">{t('wastage_qtl')}</label>
                  <input type="number" step="0.1" min="0" value={form.wastage_kg} onChange={e => setForm(f => ({ ...f, wastage_kg: e.target.value }))} className="input-field min-h-[42px]" placeholder="e.g. 0.5" />
                </div>
              </div>

            </form>
            <div className="modal-footer">
              <button type="button" onClick={() => setShowLogModal(false)} className="btn-ghost">{t("cancel")}</button>
              <button type="submit" form="log-crop-form" disabled={saving || !form.raw_material_kg || !form.good_material_kg} className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle size={16} />}{saving ? t('processing') : 'Log Crop'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Modal isOpen={!!selectedSale} onClose={() => setSelectedSale(null)} title="Procurement Details" maxWidth="md">
        {selectedSale && (
          <div className="space-y-4">
            <WorkflowStepper
              currentKey={selectedSale.status}
              steps={[
                { key: 'pending', label: 'Submitted' },
                { key: 'received', label: 'Received' },
                { key: 'approved', label: 'Approved' },
                { key: 'paid', label: 'Paid' },
              ]}
            />
            {[
              ['Farmer', selectedSale.farmer_name],
              ['Farmer Phone', selectedSale.farmer_phone || '-'],
              ['Farmer Address', selectedSale.farmer_address || '-'],
              ['Crop Type', selectedSale.grain_type],
              ['Grade', `Grade ${selectedSale.grade}`],
              ['Raw Material', `${kgToQuintals(selectedSale.raw_material_kg, 4)} Quintals`],
              ['Good Qty', `${kgToQuintals(selectedSale.good_material_kg, 4)} Quintals`],
              ['Wastage', `${kgToQuintals(selectedSale.wastage_kg || 0, 4)} Quintals`],
              ...(selectedSale.offered_price_per_kg ? [['Offered Rate', `₹${selectedSale.offered_price_per_kg}/kg`]] : []),
              ...(selectedSale.price_per_kg ? [['Approved Rate', `₹${selectedSale.price_per_kg}/kg`]] : []),
              ['Est. Amount', `₹${(selectedSale.total_amount || 0).toLocaleString('en-IN')}`],
              ...(selectedSale.notes ? [['Notes', selectedSale.notes]] : []),
              ['Date', new Date(selectedSale.created_at).toLocaleDateString('en-IN')],
            ].map(([label, value]) => value && (
              <div key={label} className="flex justify-between text-sm py-1 border-b border-gray-50">
                <span className="text-gray-500">{label}</span>
                <span className="font-medium text-gray-800 text-right">{value}</span>
              </div>
            ))}
            <div className="flex justify-between text-sm items-center pt-1">
              <span className="text-gray-500">Status</span>
              <span className={`badge ${statusBadge(selectedSale.status)}`}>{selectedSale.status}</span>
            </div>
            <div className="flex gap-2 pt-2">
              {canManageGrainSales && (selectedSale.status === 'pending' || selectedSale.status === 'received') && (
                <button onClick={() => openReviewModal(selectedSale, true)} className="btn-primary flex-1 text-sm py-2">
                  {t('review', 'Review & Approve/Reject')}
                </button>
              )}
              {(selectedSale.status === 'received' || selectedSale.status === 'approved') && (
                <button onClick={() => openYieldModal(selectedSale)} className="btn-ghost flex-1 text-sm py-2 border border-amber-200 text-amber-700">
                  {t('edit_yield', 'Edit Yield')}
                </button>
              )}
              {canManageGrainSales && selectedSale.status === 'approved' && (
                <button onClick={() => openPayModal(selectedSale)} className="flex-1 text-sm py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold">
                  {t('pay_farmer', 'Pay Farmer')}
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {reviewTarget && (
        <div className="modal-overlay" {...reviewOverlayProps}>
          <div className="modal-content max-w-md w-full mx-3" {...reviewContentProps}>
            <div className="modal-header">
              <div>
                <h3 className="font-bold text-gray-800">{t('review', 'Review Grain Sale')}</h3>
                <p className="text-xs text-gray-500">{reviewTarget.farmer_name} · {reviewTarget.grain_type} (Grade {reviewTarget.grade})</p>
              </div>
              <button type="button" onClick={() => setReviewTarget(null)} aria-label="Close review modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form onSubmit={handleReviewSubmit} noValidate className="modal-body space-y-4">
              <div className="flex gap-2">
                <button type="button" onClick={() => setReviewForm(f => ({ ...f, approve: true }))}
                  className={`flex-1 py-2 rounded-xl text-sm font-semibold border ${reviewForm.approve ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-600 border-gray-200'}`}>
                  Approve
                </button>
                <button type="button" onClick={() => setReviewForm(f => ({ ...f, approve: false }))}
                  className={`flex-1 py-2 rounded-xl text-sm font-semibold border ${!reviewForm.approve ? 'bg-red-600 text-white border-red-600' : 'bg-white text-gray-600 border-gray-200'}`}>
                  Reject
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Good Quantity (Qtl)</label>
                  <input type="number" step="0.01" min="0" value={reviewForm.good_qty}
                    onChange={e => {
                      const nextGood = e.target.value;
                      const rate = Number(reviewTarget?.price_per_kg || reviewTarget?.offered_price_per_kg || 0);
                      setReviewForm(f => ({
                        ...f,
                        good_qty: nextGood,
                        ...( !f.amountEdited && rate > 0
                          ? { total_amount: String(Math.round(quintalsToKg(parseFloat(nextGood) || 0) * rate)) }
                          : {} ),
                      }));
                    }} className="input-field" required />
                </div>
                <div>
                  <label className="label">Wastage / Bad (Qtl)</label>
                  <input type="number" step="0.01" min="0" value={reviewForm.bad_qty}
                    onChange={e => setReviewForm(f => ({ ...f, bad_qty: e.target.value }))} className="input-field" required />
                </div>
              </div>
              {reviewForm.approve && (
                <div className="rounded-xl bg-primary-50/70 border border-primary-200/70 p-3 text-xs space-y-2.5 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Entered Split Total</span>
                    <span className="font-semibold text-gray-800">
                      {parseFloat(((parseFloat(reviewForm.good_qty) || 0) + (parseFloat(reviewForm.bad_qty) || 0)).toFixed(4))} / {kgToQuintals(reviewTarget.raw_material_kg || 0, 4)} Qtl
                    </span>
                  </div>
                  {(reviewTarget.price_per_kg || reviewTarget.offered_price_per_kg) && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Estimated Payout</span>
                      <span className="font-bold text-green-700">
                        ₹{Math.round(quintalsToKg(parseFloat(reviewForm.good_qty) || 0) * Number(reviewTarget.price_per_kg || reviewTarget.offered_price_per_kg || 0)).toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                  <div className="pt-1 border-t border-primary-200/60">
                    <label className="label text-xs mb-1">{t('payout_amount_editable')}</label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      placeholder="Enter final payout amount in ₹"
                      value={reviewForm.total_amount}
                      onChange={e => setReviewForm(f => ({ ...f, total_amount: e.target.value, amountEdited: true }))}
                      className="input-field min-h-[38px] py-1.5 text-sm font-semibold text-green-800 bg-white"
                    />
                  </div>
                </div>
              )}
              {(!reviewForm.approve || parseFloat(reviewForm.bad_qty) > 0) && (
                <div>
                  <label className="label">{reviewForm.approve ? 'Rejection / Deduction Note' : 'Rejection Reason *'}</label>
                  <input value={reviewForm.rejection_reason} onChange={e => setReviewForm(f => ({ ...f, rejection_reason: e.target.value }))}
                    className="input-field" placeholder="e.g. High moisture / foreign matter" required={!reviewForm.approve} />
                </div>
              )}
              <div className="modal-footer px-0 pb-0">
                <button type="button" onClick={() => setReviewTarget(null)} className="btn-ghost">{t('cancel')}</button>
                <button type="submit" disabled={actionLoading} className={reviewForm.approve ? 'btn-primary' : 'px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold'}>
                  {actionLoading ? t('processing') : (reviewForm.approve ? 'Approve Sale' : 'Reject Sale')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {yieldTarget && (
        <div className="modal-overlay" {...yieldOverlayProps}>
          <div className="modal-content max-w-md w-full mx-3" {...yieldContentProps}>
            <div className="modal-header">
              <div>
                <h3 className="font-bold text-gray-800">{t('edit_yield', 'Edit Yield')}</h3>
                <p className="text-xs text-gray-500">{yieldTarget.farmer_name} · {yieldTarget.grain_type}</p>
              </div>
              <button type="button" onClick={() => setYieldTarget(null)} aria-label="Close yield modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form onSubmit={handleYieldSubmit} noValidate className="modal-body space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Good Seed (Qtl)</label>
                  <input type="number" step="0.01" min="0" value={yieldForm.good_qty}
                    onChange={e => setYieldForm(f => ({ ...f, good_qty: e.target.value }))} className="input-field" required />
                </div>
                <div>
                  <label className="label">Wastage (Qtl)</label>
                  <input type="number" step="0.01" min="0" value={yieldForm.waste_qty}
                    onChange={e => setYieldForm(f => ({ ...f, waste_qty: e.target.value }))} className="input-field" required />
                </div>
              </div>
              <div className="modal-footer px-0 pb-0">
                <button type="button" onClick={() => setYieldTarget(null)} className="btn-ghost">{t('cancel')}</button>
                <button type="submit" disabled={actionLoading} className="btn-primary">
                  {actionLoading ? t('updating', 'Updating...') : t('update', 'Update')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payTarget && (
        <div className="modal-overlay" {...payOverlayProps}>
          <div className="modal-content max-w-md w-full mx-3" {...payContentProps}>
            <div className="modal-header">
              <div>
                <h3 className="font-bold text-gray-800">{t('pay_farmer', 'Pay Farmer')}</h3>
                <p className="text-xs text-gray-500">{payTarget.farmer_name} · ₹{(payTarget.total_amount || 0).toLocaleString('en-IN')}</p>
              </div>
              <button type="button" onClick={() => setPayTarget(null)} aria-label="Close payment modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form onSubmit={handlePaySubmit} noValidate className="modal-body space-y-4">
              <div className="rounded-xl bg-green-50 border border-green-200/80 p-3.5 text-xs space-y-1.5 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-gray-600">Farmer</span>
                  <span className="font-semibold text-gray-800">{payTarget.farmer_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Approved Quantity</span>
                  <span className="font-semibold text-gray-800">{kgToQuintals(payTarget.good_material_kg || payTarget.raw_material_kg, 2)} Quintals ({payTarget.grain_type})</span>
                </div>
                <div className="flex justify-between border-t border-green-200/70 pt-1.5">
                  <span className="font-semibold text-green-800">Total Payout</span>
                  <span className="font-bold text-sm text-green-700">₹{(payTarget.total_amount || 0).toLocaleString('en-IN')}</span>
                </div>
              </div>
              <div>
                <label className="label">Payment / UPI Reference (Optional)</label>
                <input value={payRef} onChange={e => setPayRef(e.target.value)} className="input-field" placeholder="e.g. UTR-98234123 or Cash voucher" />
              </div>
              <div className="modal-footer px-0 pb-0">
                <button type="button" onClick={() => setPayTarget(null)} className="btn-ghost">{t('cancel')}</button>
                <button type="submit" disabled={actionLoading} className="px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white font-semibold">
                  {actionLoading ? t('processing') : t('pay_farmer', 'Confirm Payment')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
