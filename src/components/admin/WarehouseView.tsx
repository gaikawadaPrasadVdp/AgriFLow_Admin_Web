'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import warehouseService from '@/services/warehouseService';
import { CACHE_TIMES } from '@/lib/queryConfig';
import { Warehouse, Plus, X, CheckCircle, PackageSearch, Edit3, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import validators from '@/utils/validators';
import FieldError from '@/components/shared/FieldError';
import { useAuth } from '@/context/AuthContext';
import { quintalsToKg, kgToQuintals } from '@/utils/units';
import { CardSkeleton, ConfirmDialog, PaginationBar, Skeleton, useModalDialog } from '@/components/ui';
import { localizeAddress, translateStatus } from '@/lib/i18nLabels';
import { usePagination, paginateArray, sortArray } from '@/hooks/usePagination';

export default function WarehouseView() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { page, pageSize, sort, order, setPage, setPageSize, setSortOrder } = usePagination(10, 'created_at', 'desc');
  const [showModal, setShowModal] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', address: '', total_capacity_kg: '', is_active: true });
  const [deleteWhTarget, setDeleteWhTarget] = useState<any>(null);
  const [deleteWhReason, setDeleteWhReason] = useState('');
  const [deleteWhReasonError, setDeleteWhReasonError] = useState<string | null>(null);
  const [deletingWh, setDeletingWh] = useState(false);
  const [deleteSlotTarget, setDeleteSlotTarget] = useState<any>(null);
  const [deletingSlot, setDeletingSlot] = useState(false);
  const [selectedInventory, setSelectedInventory] = useState<any>(null);
  const [showInvModal, setShowInvModal] = useState(false);
  const [invForm, setInvForm] = useState({ grain_type: 'Rice', custom_type: '', quantity_kg: '' });
  const [showSlotModal, setShowSlotModal] = useState(false);
  const [slotForm, setSlotForm] = useState({ slot_date: '', start_time: '', end_time: '', total_capacity_kg: '' });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string | null>>({});
  const validateField = (formType: string, field: string, value: string) => {
    let error: string | null = null;
    if (formType === 'warehouse') {
      if (field === 'name') error = validators.warehouseName(value);
      if (field === 'address') error = validators.address(value);
      if (field === 'total_capacity_kg') error = validators.positiveNumber(value, null, 'Capacity');
    } else if (formType === 'inventory') {
      if (field === 'quantity_kg') error = validators.positiveNumber(value, null, 'Quantity');
    } else if (formType === 'slot') {
      if (field === 'slot_date') error = validators.date(value);
      if (field === 'start_time') error = validators.time(value);
      if (field === 'end_time') error = validators.time(value);
      if (field === 'total_capacity_kg') error = validators.positiveNumber(value, null, 'Capacity');
    }
    setFieldErrors(prev => ({ ...prev, [`${formType}_${field}`]: error }));
  };

  const hasErrors = Object.values(fieldErrors).some(err => err !== null);

  const { data: warehouses = [], isLoading: loading, isError, refetch } = useQuery<any[]>({
    queryKey: ['admin-warehouses'],
    queryFn: () => warehouseService.getWarehouses(),
    ...CACHE_TIMES.LONG
  });

  const { overlayProps: whOverlayProps, contentProps: whContentProps } = useModalDialog(
    showModal,
    () => { if (!saving) { setFieldErrors({}); setEditingWarehouse(null); setShowModal(false); } },
    saving
  );
  const { overlayProps: invOverlayProps, contentProps: invContentProps } = useModalDialog(
    !!(showInvModal && selectedInventory),
    () => { if (!saving) { setFieldErrors({}); setShowInvModal(false); } },
    saving
  );
  const { overlayProps: slotOverlayProps, contentProps: slotContentProps } = useModalDialog(
    !!(showSlotModal && selectedInventory),
    () => { if (!saving) { setFieldErrors({}); setShowSlotModal(false); } },
    saving
  );

  const { data: slots = [], isLoading: slotsLoading } = useQuery<any[]>({
    queryKey: ['admin-warehouse-slots', selectedInventory?.id],
    queryFn: () => warehouseService.getWarehouseSlotsList(selectedInventory.id),
    enabled: !!selectedInventory,
    ...CACHE_TIMES.SHORT
  });

  const { data: warehouseInventory = [], isLoading: inventoryLoading } = useQuery<any[]>({
    queryKey: ['admin-warehouse-inventory', selectedInventory?.id],
    queryFn: () =>
      typeof warehouseService.getWarehouseInventory === 'function'
        ? warehouseService.getWarehouseInventory(selectedInventory.id)
        : Promise.resolve(selectedInventory?.inventory || []),
    enabled: !!selectedInventory?.id,
    ...CACHE_TIMES.SHORT
  });

  useEffect(() => {
    if (!warehouses.length) return;
    setSelectedInventory((prev: any) => {
      if (!prev) return prev;
      const updated = warehouses.find((w: any) => w.id === prev.id);
      return updated || prev;
    });
  }, [warehouses]);

  const canManageCatalog = user?.role === 'super_admin' || user?.role === 'admin';

  const openCreateWarehouse = () => {
    setEditingWarehouse(null);
    setForm({ name: '', address: '', total_capacity_kg: '', is_active: true });
    setFieldErrors({});
    setShowModal(true);
  };

  const openEditWarehouse = (w: any) => {
    setEditingWarehouse(w);
    setForm({
      name: w.name || '',
      address: w.address || '',
      total_capacity_kg: String(kgToQuintals(w.total_capacity_kg || 0, 2)),
      is_active: w.is_active !== false,
    });
    setFieldErrors({});
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameErr = validators.warehouseName(form.name);
    const addrErr = validators.address(form.address);
    const capErr = validators.positiveNumber(form.total_capacity_kg, null, 'Capacity');
    setFieldErrors(prev => ({
      ...prev,
      warehouse_name: nameErr,
      warehouse_address: addrErr,
      warehouse_total_capacity_kg: capErr,
    }));
    if (nameErr || addrErr || capErr) {
      toast.error(nameErr || addrErr || capErr || 'Please fix form errors');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        address: form.address.trim(),
        total_capacity_kg: quintalsToKg(form.total_capacity_kg),
        is_active: form.is_active,
      };
      if (editingWarehouse) {
        await warehouseService.updateWarehouse(editingWarehouse.id, payload);
        toast.success(t('warehouse_updated', 'Warehouse updated successfully'));
      } else {
        await warehouseService.createWarehouse(payload);
        toast.success(t('warehouse_created'));
      }
      setShowModal(false);
      setEditingWarehouse(null);
      queryClient.invalidateQueries({ queryKey: ['admin-warehouses'] });
    } catch (err: any) { toast.error(err.message || t('failed_to_create') || 'Failed to save warehouse'); }
    finally { setSaving(false); }
  };

  const handleDeleteWarehouse = async () => {
    if (!deleteWhTarget) return;
    const trimmedReason = deleteWhReason.trim();
    if (!trimmedReason) {
      setDeleteWhReasonError('A deletion reason is required');
      return;
    }
    setDeleteWhReasonError(null);
    setDeletingWh(true);
    try {
      await warehouseService.deleteWarehouse(deleteWhTarget.id, trimmedReason);
      toast.success(t('warehouse_deleted', 'Warehouse deleted successfully'));
      if (selectedInventory?.id === deleteWhTarget.id) {
        setSelectedInventory(null);
      }
      setDeleteWhTarget(null);
      setDeleteWhReason('');
      queryClient.invalidateQueries({ queryKey: ['admin-warehouses'] });
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete warehouse');
    } finally {
      setDeletingWh(false);
    }
  };

  const handleDeleteSlot = async () => {
    if (!deleteSlotTarget || !selectedInventory) return;
    setDeletingSlot(true);
    try {
      await warehouseService.deleteSlot(deleteSlotTarget.id);
      toast.success(t('slot_deleted', 'Time slot deleted'));
      setDeleteSlotTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-warehouse-slots', selectedInventory.id] });
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete time slot');
    } finally {
      setDeletingSlot(false);
    }
  };

  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invForm.quantity_kg) return toast.error('Quantity is required');
    if (hasErrors) return;
    const finalGrainType = invForm.grain_type === 'Other Seeds' ? invForm.custom_type.trim() : invForm.grain_type;
    if (!finalGrainType) {
      toast.error('Please enter the seed type');
      return;
    }
    setSaving(true);
    try {
      await warehouseService.addInventory(selectedInventory.id, {
        grain_type: finalGrainType,
        quantity_kg: quintalsToKg(invForm.quantity_kg)
      });
      toast.success('Inventory added');
      setShowInvModal(false);
      setInvForm({ grain_type: 'Rice', custom_type: '', quantity_kg: '' });
      queryClient.invalidateQueries({ queryKey: ['admin-warehouse-inventory', selectedInventory.id] });
      queryClient.invalidateQueries({ queryKey: ['admin-warehouses'] });
    } catch (err: any) { toast.error(err.message || 'Failed to add inventory'); }
    finally { setSaving(false); }
  };

  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotForm.slot_date || !slotForm.start_time || !slotForm.end_time || !slotForm.total_capacity_kg) return toast.error('All fields are required');
    if (slotForm.end_time <= slotForm.start_time) return toast.error('End time must be after start time');
    if (parseFloat(slotForm.total_capacity_kg) <= 0) return toast.error('Slot capacity must be greater than 0');
    if (hasErrors) return;
    setSaving(true);
    try {
      await warehouseService.createSlot({
        warehouse_id: selectedInventory.id,
        ...slotForm,
        capacity_kg: quintalsToKg(slotForm.total_capacity_kg),
        total_capacity_kg: quintalsToKg(slotForm.total_capacity_kg)
      });
      toast.success('Time slot created');
      setShowSlotModal(false);
      setSlotForm({ slot_date: '', start_time: '', end_time: '', total_capacity_kg: '' });
      queryClient.invalidateQueries({ queryKey: ['admin-warehouse-slots', selectedInventory.id] });
    } catch (err: any) { toast.error(err.message || 'Failed to create slot'); }
    finally { setSaving(false); }
  };

  const sortedWarehouses = sortArray(warehouses, sort, order);

  if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600 space-y-3">
        <p className="font-semibold">Failed to load warehouses. Please try again.</p>
        <button type="button" onClick={() => refetch()} className="btn-primary text-sm">Retry</button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div><h1 className="page-title">{t('warehouse')}</h1><p className="page-subtitle">{t("warehouse_desc")}</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Sort warehouses"
            value={`${sort}:${order}`}
            onChange={e => {
              const [s, o] = e.target.value.split(':');
              setSortOrder(s, o as 'asc' | 'desc');
            }}
            className="input-field w-44 py-2 text-xs"
          >
            <option value="created_at:desc">Sort: Newest First</option>
            <option value="name:asc">Sort: Name (A-Z)</option>
            <option value="name:desc">Sort: Name (Z-A)</option>
            <option value="current_load_kg:desc">Sort: Highest Load</option>
            <option value="total_capacity_kg:desc">Sort: Highest Capacity</option>
          </select>
          {canManageCatalog && (
            <button onClick={openCreateWarehouse} className="btn-primary flex items-center gap-2">
              <Plus size={16} />{t('add_warehouse')}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="space-y-4">
          {loading ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => <CardSkeleton key={i} />)}
            </div>
          )
            : sortedWarehouses.length === 0 ? <p className="text-gray-400 text-center py-10">{t("no_warehouses")}</p>
              : paginateArray(sortedWarehouses, page, pageSize).items.map((w: any) => {
                const totalCap = w.total_capacity_kg || 1;
                const currentLoad = w.current_load_kg || 0;
                const pct = (currentLoad / totalCap) * 100;
                return (
                  <div key={w.id} className={`glass-card p-5 cursor-pointer transition-all ${selectedInventory?.id === w.id ? 'ring-2 ring-primary-500' : 'hover:-translate-y-1 hover:shadow-lg'}`} onClick={() => setSelectedInventory(w)}>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-gray-800 text-lg">{w.name}</h3>
                          {w.is_active === false && <span className="badge badge-gray text-[10px]">{translateStatus(t, 'inactive')}</span>}
                        </div>
                        <p className="text-xs text-gray-500">{localizeAddress(w.address, i18n.language)}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {canManageCatalog && (
                          <>
                            <button
                              type="button"
                              aria-label={`Edit ${w.name}`}
                              onClick={(e) => { e.stopPropagation(); openEditWarehouse(w); }}
                              className="p-2 rounded-lg text-gray-500 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                            >
                              <Edit3 size={15} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${w.name}`}
                              onClick={(e) => { e.stopPropagation(); setDeleteWhTarget(w); }}
                              className="p-2 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
                        <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center"><Warehouse size={20} className="text-blue-500" /></div>
                      </div>
                    </div>
                    <div className="warehouse-bar mb-2">
                      <div className={pct > 80 ? 'warehouse-fill-red' : pct > 60 ? 'warehouse-fill-yellow' : 'warehouse-fill-green'} style={{ width: `${Math.min(pct, 100)}%` }} />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
                      <span>{t("used")}: {kgToQuintals(currentLoad, 1)} {t("qtl", "Qtl")}</span>
                      <span className="font-bold text-gray-800">{pct.toFixed(1)}% {t("full")}</span>
                      <span>{t("total")}: {kgToQuintals(totalCap, 1)} {t("qtl", "Qtl")}</span>
                    </div>
                  </div>
                );
              })
          }
          {!loading && (() => {
            const { pagination } = paginateArray(sortedWarehouses, page, pageSize);
            return (
              <div className="glass-card overflow-hidden">
                <PaginationBar
                  page={pagination.page}
                  pageSize={pagination.page_size}
                  total={pagination.total}
                  totalPages={pagination.total_pages}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                  pageSizeOptions={[5, 10, 20, 50]}
                />
              </div>
            );
          })()}
        </div>

        <div>
          {selectedInventory ? (
            <div className="glass-card p-6 sticky top-0">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-gray-800 flex items-center gap-2"><PackageSearch size={18} className="text-primary-600" />{t('inventory')}: {selectedInventory.name}</h3>
                <div className="flex gap-2">
                  <button onClick={() => setShowSlotModal(true)} className="btn-secondary btn-sm flex items-center gap-1"><Plus size={14} /> {t('add_slot', 'Add Slot')}</button>
                  <button onClick={() => setShowInvModal(true)} className="btn-secondary btn-sm flex items-center gap-1"><Plus size={14} /> {t('add_inv', 'Add Inv')}</button>
                </div>
              </div>
              {inventoryLoading ? (
                <div className="space-y-2.5">
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : warehouseInventory.length === 0 ? <p className="text-gray-400 text-sm py-4">{t("no_inventory_data")}</p> : (
                <div className="space-y-3">
                  {warehouseInventory.map((inv: any) => (
                    <div key={inv.id || inv.grain_type} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl bg-gray-50">
                      <div>
                        <p className="font-semibold text-gray-800">{inv.grain_type}</p>
                        {inv.last_updated && <p className="text-[10px] text-gray-500">{t("updated")}: {new Date(inv.last_updated).toLocaleDateString()}</p>}
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-primary-700">{kgToQuintals(inv.quantity_kg, 4).toLocaleString('en-IN')} Quintals</p>
                        <p className="text-[10px] text-gray-500">{((inv.quantity_kg / (selectedInventory.total_capacity_kg || 1)) * 100).toFixed(1)}% of total cap</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-8 border-t border-gray-100 pt-6">
                <h3 className="font-bold text-gray-800 flex items-center gap-2 mb-4">{t('time_slots', 'Time Slots')}</h3>
                {slotsLoading ? (
                  <div className="space-y-2.5">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                  </div>
                )
                  : slots.length === 0 ? <p className="text-gray-400 text-sm">{t('no_slots_created', 'No slots created yet.')}</p> 
                  : (
                  <div className="space-y-3">
                    {slots.map((slot: any) => {
                      const capacity = slot.capacity_kg ?? slot.total_capacity_kg ?? 1;
                      const booked = slot.booked_kg ?? slot.booked_capacity_kg ?? 0;
                      const pct = (booked / (capacity || 1)) * 100;
                      return (
                        <div key={slot.id} className="p-3 border border-gray-100 rounded-xl bg-gray-50 flex justify-between items-center">
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-gray-800">{slot.slot_date}</p>
                              {slot.status && (
                                <span className={`badge text-[10px] ${slot.status === 'cancelled' ? 'badge-red' : 'badge-green'}`}>
                                  {slot.status}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-500">{slot.start_time} - {slot.end_time}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <p className="font-bold text-gray-800">{kgToQuintals(booked, 1)} / {kgToQuintals(capacity, 1)} Quintals</p>
                              <p className="text-[10px] text-gray-500">{pct.toFixed(1)}% booked</p>
                            </div>
                            {canManageCatalog && (
                              <button
                                type="button"
                                aria-label={`Delete slot ${slot.slot_date} ${slot.start_time}`}
                                onClick={() => setDeleteSlotTarget(slot)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="glass-card p-10 flex flex-col items-center justify-center text-center text-gray-400 h-full min-h-[300px]">
              <PackageSearch size={48} className="mb-4 text-gray-300" />
              <p>{t("select_warehouse_desc")}</p>
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" {...whOverlayProps}>
          <div {...whContentProps} className="modal-content focus:outline-none">
            <div className="modal-header">
              <div className="flex items-center gap-3"><div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center"><Warehouse size={20} className="text-blue-600" /></div><div><h3 className="font-bold text-gray-800">{editingWarehouse ? t('edit_warehouse', 'Edit Warehouse') : t('add_warehouse')}</h3></div></div>
              <button type="button" onClick={() => { setFieldErrors({}); setEditingWarehouse(null); setShowModal(false); }} aria-label="Close warehouse modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form id="warehouse-form" onSubmit={handleSubmit} noValidate className="modal-body space-y-4">
              <div>
                <label className="label">{t("warehouse_name")} *</label>
                <input value={form.name} onChange={e => { setForm(f => ({ ...f, name: e.target.value })); setFieldErrors(prev => ({...prev, warehouse_name: null}))}} onBlur={() => validateField('warehouse', 'name', form.name)} className={`input-field ${fieldErrors.warehouse_name ? 'border-red-400 ring-1 ring-red-200' : ''}`} placeholder="Warehouse name" required />
                <FieldError error={fieldErrors.warehouse_name} />
              </div>
              <div>
                <label className="label">{t("address")} *</label>
                <input value={form.address} onChange={e => { setForm(f => ({ ...f, address: e.target.value })); setFieldErrors(prev => ({...prev, warehouse_address: null}))}} onBlur={() => validateField('warehouse', 'address', form.address)} className={`input-field ${fieldErrors.warehouse_address ? 'border-red-400 ring-1 ring-red-200' : ''}`} placeholder="Location / Address" required />
                <FieldError error={fieldErrors.warehouse_address} />
              </div>
              <div>
                <label className="label">Total Capacity (Quintals) *</label>
                <input type="number" value={form.total_capacity_kg} onChange={e => { setForm(f => ({ ...f, total_capacity_kg: e.target.value })); setFieldErrors(prev => ({...prev, warehouse_total_capacity_kg: null}))}} onBlur={() => validateField('warehouse', 'total_capacity_kg', form.total_capacity_kg)} className={`input-field ${fieldErrors.warehouse_total_capacity_kg ? 'border-red-400 ring-1 ring-red-200' : ''}`} min="1" step="0.1" placeholder="e.g. 100" required />
                <FieldError error={fieldErrors.warehouse_total_capacity_kg} />
              </div>
              {editingWarehouse && (
                <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span>Warehouse Active</span>
                </label>
              )}
            </form>
            <div className="modal-footer">
              <button type="button" onClick={() => { setForm({ name: '', address: '', total_capacity_kg: '', is_active: true }); setEditingWarehouse(null); setFieldErrors({}); setShowModal(false); }} className="btn-ghost">{t("cancel")}</button>
              <button type="submit" form="warehouse-form" disabled={saving || hasErrors} className="btn-primary flex items-center gap-2">
                {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle size={16} />}{saving ? t('saving') : t('save_warehouse')}
              </button>
            </div>
          </div>
        </div>
      )}

      {showInvModal && selectedInventory && (
        <div className="modal-overlay" {...invOverlayProps}>
          <div {...invContentProps} className="modal-content focus:outline-none">
            <div className="modal-header">
              <div className="flex items-center gap-3"><div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center"><PackageSearch size={20} className="text-green-600" /></div><div><h3 className="font-bold text-gray-800">{t('add_inventory_to', 'Add Inventory to')} {selectedInventory.name}</h3></div></div>
              <button type="button" onClick={() => { setFieldErrors({}); setShowInvModal(false); }} aria-label="Close add inventory modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form id="inventory-form" onSubmit={handleAddInventory} noValidate className="modal-body space-y-4">
              <div>
                <label className="label">{t('grain_seed_type', 'Grain/Seed Type')} *</label>
                <select value={invForm.grain_type} onChange={e => setInvForm(f => ({ ...f, grain_type: e.target.value }))} className="input-field" required>
                  <option value="Rice">Rice</option>
                  <option value="Wheat">Wheat</option>
                  <option value="Maize">Maize</option>
                  <option value="Cotton">Cotton</option>
                  <option value="Groundnut">Groundnut</option>
                  <option value="Sugarcane">Sugarcane</option>
                  <option value="Other Seeds">Other Seeds</option>
                </select>
              </div>
              {invForm.grain_type === 'Other Seeds' && (
                <div>
                  <label className="label">{t('enter_custom_seed_type', 'Enter Custom Seed Type')} *</label>
                  <input type="text" value={invForm.custom_type} onChange={e => setInvForm(f => ({ ...f, custom_type: e.target.value }))} className="input-field" placeholder="e.g. Sunflower" required />
                </div>
              )}
              <div>
                <label className="label">Quantity (Quintals) *</label>
                <input type="number" value={invForm.quantity_kg} onChange={e => { setInvForm(f => ({ ...f, quantity_kg: e.target.value })); setFieldErrors(prev => ({...prev, inventory_quantity_kg: null}))}} onBlur={() => validateField('inventory', 'quantity_kg', invForm.quantity_kg)} className={`input-field ${fieldErrors.inventory_quantity_kg ? 'border-red-400 ring-1 ring-red-200' : ''}`} min="0.1" step="0.1" placeholder="e.g. 25" required />
                <FieldError error={fieldErrors.inventory_quantity_kg} />
              </div>
            </form>
            <div className="modal-footer">
              <button type="button" onClick={() => { setInvForm({ grain_type: 'Rice', custom_type: '', quantity_kg: '' }); setFieldErrors({}); setShowInvModal(false); }} className="btn-ghost">{t('cancel')}</button>
              <button type="submit" form="inventory-form" disabled={saving || hasErrors} className="btn-primary flex items-center gap-2">
                {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle size={16} />}{saving ? t('saving') : t('add_inventory', 'Add Inventory')}
              </button>
            </div>
          </div>
        </div>
      )}

      {showSlotModal && selectedInventory && (
        <div className="modal-overlay" {...slotOverlayProps}>
          <div {...slotContentProps} className="modal-content focus:outline-none">
            <div className="modal-header">
              <div className="flex items-center gap-3"><div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center"><PackageSearch size={20} className="text-purple-600" /></div><div><h3 className="font-bold text-gray-800">{t('add_time_slot', 'Add Time Slot')}</h3><p className="text-xs text-gray-500">{selectedInventory.name}</p></div></div>
              <button type="button" onClick={() => { setFieldErrors({}); setShowSlotModal(false); }} aria-label="Close add time slot modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form id="slot-form" onSubmit={handleCreateSlot} noValidate className="modal-body space-y-4">
              <div>
                <label className="label">{t('date', 'Date')} *</label>
                <input type="date" value={slotForm.slot_date} onChange={e => { setSlotForm(f => ({ ...f, slot_date: e.target.value })); setFieldErrors(prev => ({...prev, slot_slot_date: null}))}} onBlur={() => validateField('slot', 'slot_date', slotForm.slot_date)} className={`input-field ${fieldErrors.slot_slot_date ? 'border-red-400 ring-1 ring-red-200' : ''}`} min={new Date().toISOString().split('T')[0]} required />
                <FieldError error={fieldErrors.slot_slot_date} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">{t('start_time', 'Start Time')} *</label>
                  <input type="time" value={slotForm.start_time} onChange={e => { setSlotForm(f => ({ ...f, start_time: e.target.value })); setFieldErrors(prev => ({...prev, slot_start_time: null}))}} onBlur={() => validateField('slot', 'start_time', slotForm.start_time)} className={`input-field ${fieldErrors.slot_start_time ? 'border-red-400 ring-1 ring-red-200' : ''}`} required />
                  <FieldError error={fieldErrors.slot_start_time} />
                </div>
                <div>
                  <label className="label">{t('end_time', 'End Time')} *</label>
                  <input type="time" value={slotForm.end_time} onChange={e => { setSlotForm(f => ({ ...f, end_time: e.target.value })); setFieldErrors(prev => ({...prev, slot_end_time: null}))}} onBlur={() => validateField('slot', 'end_time', slotForm.end_time)} className={`input-field ${fieldErrors.slot_end_time ? 'border-red-400 ring-1 ring-red-200' : ''}`} required />
                  <FieldError error={fieldErrors.slot_end_time} />
                </div>
              </div>
              <div>
                <label className="label">Slot Capacity (Quintals) *</label>
                <input type="number" value={slotForm.total_capacity_kg} onChange={e => { setSlotForm(f => ({ ...f, total_capacity_kg: e.target.value })); setFieldErrors(prev => ({...prev, slot_total_capacity_kg: null}))}} onBlur={() => validateField('slot', 'total_capacity_kg', slotForm.total_capacity_kg)} className={`input-field ${fieldErrors.slot_total_capacity_kg ? 'border-red-400 ring-1 ring-red-200' : ''}`} min="0.1" step="0.1" placeholder="e.g. 10" required />
                <FieldError error={fieldErrors.slot_total_capacity_kg} />
              </div>
            </form>
            <div className="modal-footer">
              <button type="button" onClick={() => { setSlotForm({ slot_date: '', start_time: '', end_time: '', total_capacity_kg: '' }); setFieldErrors({}); setShowSlotModal(false); }} className="btn-ghost">{t('cancel')}</button>
              <button type="submit" form="slot-form" disabled={saving || hasErrors} className="btn-primary flex items-center gap-2">
                {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle size={16} />}{saving ? t('saving') : t('create_slot', 'Create Slot')}
              </button>
            </div>
          </div>
        </div>
      )}
      {deleteWhTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 space-y-4">
            <h3 className="text-base font-bold text-gray-900">Delete Warehouse</h3>
            <p className="text-sm text-gray-600">
              Are you sure you want to delete &quot;{deleteWhTarget.name}&quot;? This action cannot be undone.
            </p>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Reason for deletion <span className="text-red-500">*</span>
              </label>
              <textarea
                value={deleteWhReason}
                onChange={(e) => {
                  setDeleteWhReason(e.target.value);
                  if (deleteWhReasonError) setDeleteWhReasonError(null);
                }}
                rows={3}
                placeholder="e.g., Facility closed, merged into another hub..."
                className="input-field w-full"
              />
              {deleteWhReasonError && (
                <p className="text-xs text-red-600 mt-1">{deleteWhReasonError}</p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingWh}
                onClick={() => {
                  setDeleteWhTarget(null);
                  setDeleteWhReason('');
                  setDeleteWhReasonError(null);
                }}
                className="btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingWh || !deleteWhReason.trim()}
                onClick={handleDeleteWarehouse}
                className="btn-danger px-4 py-2 text-xs disabled:opacity-50"
              >
                {deletingWh ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteSlotTarget}
        title="Delete Time Slot"
        description={`Delete time slot on ${deleteSlotTarget?.slot_date} (${deleteSlotTarget?.start_time} - ${deleteSlotTarget?.end_time})?`}
        confirmLabel="Delete"
        variant="danger"
        isLoading={deletingSlot}
        onConfirm={handleDeleteSlot}
        onCancel={() => setDeleteSlotTarget(null)}
      />
    </div>
  );
}
