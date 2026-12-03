'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import managerService from '@/services/managerService';
import { useAuth } from '@/context/AuthContext';
import { Search, X, Eye, Check, Truck, ClipboardCheck, CheckCircle, CalendarClock } from 'lucide-react';
import toast from 'react-hot-toast';
import { kgToQuintals, quintalsToKg } from '@/utils/units';
import { ListSkeleton, Modal, PaginationBar, SortableTh, TableSkeleton, WorkflowStepper, useModalDialog } from '@/components/ui';
import { usePagination } from '@/hooks/usePagination';

const STATUS_META: Record<string, { key: string; badge: string }> = {
  pending:   { key: 'pending',   badge: 'bg-yellow-100 text-yellow-700 border border-yellow-200' },
  confirmed: { key: 'confirmed', badge: 'bg-green-100 text-green-700 border border-green-200' },
  approved:  { key: 'approved',  badge: 'bg-green-100 text-green-700 border border-green-200' },
  delivered: { key: 'delivered', badge: 'bg-blue-100 text-blue-700 border border-blue-200' },
  inspected: { key: 'inspected', badge: 'bg-indigo-100 text-indigo-700 border border-indigo-200' },
  completed: { key: 'completed', badge: 'bg-purple-100 text-purple-700 border border-purple-200' },
  rejected:  { key: 'rejected',  badge: 'bg-red-100 text-red-600 border border-red-200' },
  cancelled: { key: 'cancelled', badge: 'bg-gray-100 text-gray-600 border border-gray-200' },
};

function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation();
  const meta = STATUS_META[status] || { key: status, badge: 'bg-gray-100 text-gray-600' };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${meta.badge}`}>
      {t(meta.key, status.charAt(0).toUpperCase() + status.slice(1))}
    </span>
  );
}

export default function BookingSlotsView() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [search, setSearch]               = useState('');
  const [filter, setFilter]               = useState('all');
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');
  const [selectedSlot, setSelectedSlot]   = useState<any>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<any>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleNotes, setRescheduleNotes] = useState('');
  const [rescheduleSaving, setRescheduleSaving] = useState(false);
  const [inspectTarget, setInspectTarget] = useState<any>(null);
  const [inspectForm, setInspectForm] = useState({
    good_qty: '',
    bad_qty: '0',
    grade: 'A',
    rejection_reason: '',
    notes: '',
  });
  const [inspectSaving, setInspectSaving] = useState(false);
  const { overlayProps: inspectOverlayProps, contentProps: inspectContentProps } = useModalDialog(
    !!inspectTarget,
    () => !inspectSaving && setInspectTarget(null),
    inspectSaving
  );

  const openInspectModal = (slot: any) => {
    setInspectTarget(slot);
    setInspectForm({
      good_qty: String(kgToQuintals(slot.quantity_kg || 0, 2)),
      bad_qty: '0',
      grade: slot.grain_sale?.grade || 'A',
      rejection_reason: '',
      notes: '',
    });
  };

  const handleInspectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectTarget) return;
    const bookedKg = parseFloat(inspectTarget.quantity_kg || 0);
    const goodKg = quintalsToKg(parseFloat(inspectForm.good_qty) || 0);
    const badKg = quintalsToKg(parseFloat(inspectForm.bad_qty) || 0);
    if (goodKg < 0 || badKg < 0) return toast.error(t('quantities_cannot_be_negative', 'Quantities cannot be negative'));
    if (Math.abs(goodKg + badKg - bookedKg) > 0.01) {
      return toast.error(`Good + Bad must equal booked ${kgToQuintals(bookedKg, 2)} Qtl (${bookedKg} kg)`);
    }
    if (badKg > 0 && !inspectForm.rejection_reason.trim()) {
      return toast.error(t('select_rejection_reason', 'Please provide a rejection reason for rejected produce'));
    }

    setInspectSaving(true);
    try {
      if (inspectTarget.grain_sale_id) {
        await managerService.inspectCrop(
          inspectTarget.id,
          goodKg,
          badKg,
          inspectForm.rejection_reason.trim() || null,
          inspectForm.notes.trim() || null,
          user?.id,
          user?.name
        );
      } else {
        await managerService.procureGrainBooking(
          {
            slot_id: inspectTarget.id,
            warehouse_id: inspectTarget.warehouse_id,
            farmer_id: inspectTarget.farmer_id,
            grain_type: inspectTarget.grain_type,
            grade: inspectForm.grade,
            raw_material_kg: bookedKg,
            good_material_kg: goodKg,
            wastage_kg: badKg,
            quality: badKg > goodKg ? 'Bad' : badKg > 0 ? 'Average' : 'Good',
            procurement_status: goodKg > 0 ? 'Received' : 'Rejected',
            remarks: inspectForm.notes.trim() || inspectForm.rejection_reason.trim() || 'Inspected at warehouse',
          },
          user?.id,
          user?.name
        );
      }
      toast.success(t('inspection_saved', 'Crop inspection saved!'));
      setInspectTarget(null);
      setSelectedSlot(null);
      queryClient.invalidateQueries({ queryKey: ['admin-booking-slots'] });
      queryClient.invalidateQueries({ queryKey: ['admin-grain-sales'] });
      queryClient.invalidateQueries({ queryKey: ['admin-warehouses'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast.error(err.message || t('inspection_failed', 'Inspection failed'));
    } finally {
      setInspectSaving(false);
    }
  };

  const { data: slotsResult, isLoading: loading, isFetching } = useQuery<any>({
    queryKey: ['admin-booking-slots', page, pageSize, filter, search, sort, order],
    queryFn: () => managerService.getBookingSlotsPaginated({ page, page_size: pageSize, status: filter, search, sort, order }),
    placeholderData: keepPreviousData,
  });
  const filtered = slotsResult?.items || [];
  const pagination = slotsResult?.pagination || { page, page_size: pageSize, total: filtered.length, total_pages: 1 };

  const handleAction = async (id: string, status: string) => {
    setActionLoading(id + status);
    try {
      await managerService.updateBookingStatus(id, status, null, user?.name, user?.id);
      toast.success(`Booking marked as ${status}`);
      queryClient.invalidateQueries({ queryKey: ['admin-booking-slots'] });
    } catch (err: any) { 
      toast.error(err.message || t('action_failed')); 
    } finally { 
      setActionLoading(null); 
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleDate) return;
    setRescheduleSaving(true);
    try {
      await managerService.rescheduleBooking(rescheduleTarget.id, {
        booking_date: rescheduleDate,
        warehouse_slot_id: rescheduleTarget.warehouse_slot_id || null,
        notes: rescheduleNotes.trim() || null,
      });
      toast.success(`Booking rescheduled to ${rescheduleDate}`);
      setRescheduleTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-booking-slots'] });
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err.message || 'Failed to reschedule booking');
    } finally {
      setRescheduleSaving(false);
    }
  };

  const filterTabs = ['all', 'pending', 'confirmed', 'delivered', 'inspected', 'completed', 'cancelled'];

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('booking_slot', 'Booking Slots')}</h1>
          <p className="page-subtitle">Approve or reject farmer delivery slot requests</p>
        </div>
      </div>

      {/* Search + Filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); resetPage(); }}
            placeholder="Search by farmer or grain…" className="input-field pl-10" />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {filterTabs.map((s) => (
            <button key={s} onClick={() => { setFilter(s); resetPage(); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                filter === s ? 'bg-primary-600 text-white border-primary-600 shadow' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}>
              {s === 'all' ? t('all') : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Cards + Table */}
      <div className="glass-card overflow-hidden">
        {/* Mobile cards */}
        <div className="sm:hidden divide-y divide-gray-100">
          {loading
            ? <ListSkeleton rows={4} />
            : filtered.length === 0
              ? <p className="text-center py-10 text-gray-400 text-sm">{t('no_booking_slots_found', 'No booking slots found')}</p>
              : filtered.map((s: any) => (
                <div key={s.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-gray-800">{s.farmer_name}</p>
                      <p className="text-xs text-gray-500">{s.phone}</p>
                    </div>
                    <StatusBadge status={s.status} />
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
                    <span><span className="font-medium">Date:</span> {s.booking_date}</span>
                    <span><span className="font-medium">Grain:</span> {s.grain_type}</span>
                    <span className="text-green-600 font-semibold">{kgToQuintals(s.quantity_kg, 1)} Qtl</span>
                  </div>
                  {s.start_time && (
                    <p className="text-xs text-primary-700 bg-primary-50 px-2 py-1 rounded inline-block font-medium">
                      Slot: {s.start_time} - {s.end_time}
                    </p>
                  )}
                  <p className="text-xs text-gray-500"><span className="font-medium">Warehouse:</span> {s.warehouse_name}</p>
                  
                  <div className="flex gap-1.5 flex-wrap pt-1">
                    <button onClick={() => setSelectedSlot(s)} className="p-1.5 rounded-lg bg-gray-100 text-gray-500 hover:text-primary-600 hover:bg-primary-50" title={t('view_details')}><Eye size={14} /></button>
                    {s.status === 'pending' && (<>
                      <button onClick={() => handleAction(s.id, 'confirmed')} disabled={actionLoading === s.id + 'confirmed'} className="p-1.5 rounded-lg bg-green-100 text-green-600 hover:bg-green-200 disabled:opacity-50" title="Confirm"><Check size={14} /></button>
                      <button onClick={() => handleAction(s.id, 'cancelled')} disabled={actionLoading === s.id + 'cancelled'} className="p-1.5 rounded-lg bg-red-100 text-red-500 hover:bg-red-200 disabled:opacity-50" title="Cancel"><X size={14} /></button>
                    </>)}
                    {s.status === 'confirmed' && (<>
                      <button onClick={() => handleAction(s.id, 'delivered')} disabled={actionLoading === s.id + 'delivered'} className="px-2 py-1 rounded-lg bg-blue-100 text-blue-700 hover:bg-blue-200 text-xs font-semibold flex items-center gap-1 disabled:opacity-50" title="Mark Delivered"><Truck size={13} /> Delivered</button>
                      <button onClick={() => handleAction(s.id, 'cancelled')} disabled={actionLoading === s.id + 'cancelled'} className="p-1.5 rounded-lg bg-red-100 text-red-500 hover:bg-red-200 disabled:opacity-50" title="Cancel"><X size={14} /></button>
                    </>)}
                    {s.status === 'delivered' && (<>
                      <button onClick={() => openInspectModal(s)} className="px-2 py-1 rounded-lg bg-indigo-100 text-indigo-700 hover:bg-indigo-200 text-xs font-semibold flex items-center gap-1" title="Inspect Crop"><ClipboardCheck size={13} /> {t('inspect', 'Inspect')}</button>
                      <button onClick={() => handleAction(s.id, 'cancelled')} disabled={actionLoading === s.id + 'cancelled'} className="p-1.5 rounded-lg bg-red-100 text-red-500 hover:bg-red-200 disabled:opacity-50" title="Cancel"><X size={14} /></button>
                    </>)}
                    {s.status === 'inspected' && (
                      <button onClick={() => handleAction(s.id, 'completed')} disabled={actionLoading === s.id + 'completed'} className="px-2 py-1 rounded-lg bg-purple-100 text-purple-700 hover:bg-purple-200 text-xs font-semibold flex items-center gap-1 disabled:opacity-50" title="Mark Completed"><CheckCircle size={13} /> Complete</button>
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
              <SortableTh label={t('date')} column="booking_date" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <th>{t('farmer')}</th>
              <SortableTh label={t('grain_qty')} column="grain_type" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <th>Time Slot</th><th>{t('warehouse')}</th>
              <SortableTh label={t('status')} column="status" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <th>{t('actions')}</th>
            </tr></thead>
            <tbody>
              {loading
                ? <tr><td colSpan={7} className="p-0"><TableSkeleton rows={5} /></td></tr>
                : filtered.length === 0
                  ? <tr><td colSpan={7} className="text-center py-10 text-gray-400">{t('no_booking_slots_found', 'No booking slots found')}</td></tr>
                  : filtered.map((s: any) => (
                    <tr key={s.id}>
                      <td className="font-semibold text-gray-800">{s.booking_date}</td>
                      <td>
                        <p className="font-semibold text-gray-800">{s.farmer_name}</p>
                        <p className="text-xs text-gray-500">{s.phone}</p>
                      </td>
                      <td>
                        <p className="font-medium">{s.grain_type}</p>
                        <p className="text-xs text-green-600 font-bold">{kgToQuintals(s.quantity_kg, 1)} Qtl</p>
                      </td>
                      <td className="font-medium text-primary-700">
                        {s.start_time ? `${s.start_time} - ${s.end_time}` : '-'}
                      </td>
                      <td><p className="text-sm font-medium">{s.warehouse_name}</p></td>
                      <td><StatusBadge status={s.status} /></td>
                      <td>
                        <div className="flex gap-1 flex-wrap">
                          <button onClick={() => setSelectedSlot(s)}
                            className="p-1.5 rounded-lg bg-gray-100 text-gray-500 hover:text-primary-600 hover:bg-primary-50" title={t('view_details')}>
                            <Eye size={14} />
                          </button>

                          {(s.status === 'pending' || s.status === 'confirmed') && (
                            <button
                              onClick={() => {
                                setRescheduleTarget(s);
                                setRescheduleDate(s.booking_date || '');
                                setRescheduleNotes('');
                              }}
                              className="p-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100"
                              title="Reschedule Booking"
                            >
                              <CalendarClock size={14} />
                            </button>
                          )}

                          {s.status === 'pending' && (<>
                            <button onClick={() => handleAction(s.id, 'confirmed')} disabled={actionLoading === s.id + 'confirmed'}
                              className="p-1.5 rounded-lg bg-green-100 text-green-600 hover:bg-green-200 disabled:opacity-50" title="Confirm">
                              <Check size={14} />
                            </button>
                            <button onClick={() => handleAction(s.id, 'cancelled')} disabled={actionLoading === s.id + 'cancelled'}
                              className="p-1.5 rounded-lg bg-red-100 text-red-500 hover:bg-red-200 disabled:opacity-50" title="Cancel">
                              <X size={14} />
                            </button>
                          </>)}
                          {s.status === 'confirmed' && (<>
                            <button onClick={() => handleAction(s.id, 'delivered')} disabled={actionLoading === s.id + 'delivered'}
                              className="px-2 py-1 rounded-lg bg-blue-100 text-blue-700 hover:bg-blue-200 text-xs font-semibold flex items-center gap-1 disabled:opacity-50" title="Mark Delivered">
                              <Truck size={13} /> Delivered
                            </button>
                            <button onClick={() => handleAction(s.id, 'cancelled')} disabled={actionLoading === s.id + 'cancelled'}
                              className="p-1.5 rounded-lg bg-red-100 text-red-500 hover:bg-red-200 disabled:opacity-50" title="Cancel">
                              <X size={14} />
                            </button>
                          </>)}
                          {s.status === 'delivered' && (<>
                            <button onClick={() => openInspectModal(s)}
                              className="px-2 py-1 rounded-lg bg-indigo-100 text-indigo-700 hover:bg-indigo-200 text-xs font-semibold flex items-center gap-1" title="Inspect Crop">
                              <ClipboardCheck size={13} /> {t('inspect', 'Inspect')}
                            </button>
                            <button onClick={() => handleAction(s.id, 'cancelled')} disabled={actionLoading === s.id + 'cancelled'}
                              className="p-1.5 rounded-lg bg-red-100 text-red-500 hover:bg-red-200 disabled:opacity-50" title="Cancel">
                              <X size={14} />
                            </button>
                          </>)}
                          {s.status === 'inspected' && (
                            <button onClick={() => handleAction(s.id, 'completed')} disabled={actionLoading === s.id + 'completed'}
                              className="px-2 py-1 rounded-lg bg-purple-100 text-purple-700 hover:bg-purple-200 text-xs font-semibold flex items-center gap-1 disabled:opacity-50" title="Mark Completed">
                              <CheckCircle size={13} /> Complete
                            </button>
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

      {/* Slot Details Modal */}
      <Modal isOpen={!!selectedSlot} onClose={() => setSelectedSlot(null)} title={t('booking_details')} maxWidth="lg">
        {selectedSlot && (
          <div className="space-y-4">
              <WorkflowStepper
                currentKey={selectedSlot.status}
                steps={[
                  { key: 'pending', label: 'Requested' },
                  { key: 'confirmed', label: 'Confirmed' },
                  { key: 'delivered', label: 'Delivered' },
                  { key: 'inspected', label: 'Inspected' },
                  { key: 'completed', label: 'Completed' },
                ]}
              />
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-500 uppercase">Booking ID</p><p className="font-medium">#{selectedSlot.id}</p></div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Booked On</p>
                  <p className="font-medium">
                    {selectedSlot.created_at && !Number.isNaN(new Date(selectedSlot.created_at).getTime())
                      ? new Date(selectedSlot.created_at).toLocaleString()
                      : (selectedSlot.booking_date || '—')}
                  </p>
                </div>
                <div><p className="text-xs text-gray-500 uppercase">Delivery Date</p><p className="font-medium">{selectedSlot.booking_date}</p></div>
                {selectedSlot.start_time && <div><p className="text-xs text-gray-500 uppercase">Selected Slot</p><p className="font-medium text-primary-700">{selectedSlot.start_time} - {selectedSlot.end_time}</p></div>}
                <div><p className="text-xs text-gray-500 uppercase">Farmer</p><p className="font-medium">{selectedSlot.farmer_name}</p></div>
                <div><p className="text-xs text-gray-500 uppercase">Phone</p><p className="font-medium">{selectedSlot.phone}</p></div>
                <div><p className="text-xs text-gray-500 uppercase">Grain Type</p><p className="font-medium">{selectedSlot.grain_type}</p></div>
                <div><p className="text-xs text-gray-500 uppercase">Total Quantity</p><p className="font-medium text-green-600">{kgToQuintals(selectedSlot.quantity_kg, 1)} Qtl</p></div>
                <div><p className="text-xs text-gray-500 uppercase">Warehouse</p><p className="font-medium">{selectedSlot.warehouse_name}</p></div>
                <div><p className="text-xs text-gray-500 uppercase">Status</p><StatusBadge status={selectedSlot.status} /></div>
                <div className="col-span-2"><p className="text-xs text-gray-500 uppercase">Delivery Address</p><p className="font-medium text-sm">{selectedSlot.delivery_address || '-'}</p></div>
                {selectedSlot.notes && (
                  <div className="col-span-2"><p className="text-xs text-gray-500 uppercase">Notes</p><p className="font-medium text-sm">{selectedSlot.notes}</p></div>
                )}

                {selectedSlot.grain_sale ? (
                  <div className="col-span-2 p-3 bg-primary-50 rounded-xl border border-primary-200 mt-2 space-y-2">
                    <h4 className="font-bold text-sm text-primary-900">Linked Grain Sale / Procurement</h4>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div><span className="text-gray-500 block">Good Qty</span><span className="font-semibold text-gray-800">{kgToQuintals(selectedSlot.grain_sale.good_material_kg || 0, 2)} Qtl</span></div>
                      <div><span className="text-gray-500 block">Wastage</span><span className="font-semibold text-gray-800">{kgToQuintals(selectedSlot.grain_sale.wastage_kg || 0, 2)} Qtl</span></div>
                      <div><span className="text-gray-500 block">Grade</span><span className="font-semibold text-gray-800">Grade {selectedSlot.grain_sale.grade}</span></div>
                      <div><span className="text-gray-500 block">Total Amount</span><span className="font-semibold text-gray-800">₹{Number(selectedSlot.grain_sale.total_amount || 0).toLocaleString('en-IN')}</span></div>
                    </div>
                  </div>
                ) : (selectedSlot.procurement_status && selectedSlot.procurement_status !== 'pending_procurement' && (
                  <div className="col-span-2 p-3 bg-primary-50 rounded-xl border border-primary-200 mt-2 space-y-2">
                    <h4 className="font-bold text-sm text-primary-900">Procurement Record</h4>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div><span className="text-gray-500 block">Received Weight</span><span className="font-semibold text-gray-800">{kgToQuintals(selectedSlot.received_quantity_kg || 0, 2)} Qtl</span></div>
                      <div><span className="text-gray-500 block">Grain Quality</span><span className="font-semibold text-gray-800">{selectedSlot.grain_quality}</span></div>
                      <div><span className="text-gray-500 block">Moisture %</span><span className="font-semibold text-gray-800">{selectedSlot.moisture_pct ? `${selectedSlot.moisture_pct}%` : 'N/A'}</span></div>
                      <div><span className="text-gray-500 block">Procurement Status</span><span className="font-semibold text-gray-800">{selectedSlot.procurement_status}</span></div>
                      <div className="col-span-2"><span className="text-gray-500 block">Remarks</span><span className="font-semibold text-gray-800">{selectedSlot.procurement_remarks || 'None'}</span></div>
                    </div>
                  </div>
                ))}
              </div>
          </div>
        )}
      </Modal>

      {rescheduleTarget && (
        <Modal isOpen={!!rescheduleTarget} onClose={() => !rescheduleSaving && setRescheduleTarget(null)} title="Reschedule Harvest / Delivery Slot" maxWidth="md">
          <form onSubmit={handleRescheduleSubmit} className="space-y-4">
            <div className="text-xs text-gray-600 bg-gray-50 p-3 rounded-xl border border-gray-200">
              <p><strong>Farmer:</strong> {rescheduleTarget.farmer_name} ({rescheduleTarget.grain_type})</p>
              <p><strong>Current Date:</strong> {rescheduleTarget.booking_date} · {kgToQuintals(rescheduleTarget.quantity_kg, 1)} Qtl</p>
            </div>
            <div>
              <label className="label">New Collection Date *</label>
              <input
                type="date"
                min={new Date().toISOString().split('T')[0]}
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="label">Reason / Notes (Optional)</label>
              <textarea
                rows={2}
                value={rescheduleNotes}
                onChange={(e) => setRescheduleNotes(e.target.value)}
                className="input-field resize-none"
                placeholder="e.g. Rescheduled due to warehouse intake window..."
              />
            </div>
            <div className="modal-footer px-0 pb-0">
              <button type="button" onClick={() => setRescheduleTarget(null)} className="btn-ghost">{t('cancel')}</button>
              <button type="submit" disabled={rescheduleSaving} className="btn-primary flex items-center gap-2">
                {rescheduleSaving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CalendarClock size={16} />}
                {rescheduleSaving ? 'Saving...' : 'Confirm Reschedule'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {inspectTarget && (
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...inspectOverlayProps}>
          <div {...inspectContentProps} className="modal-content max-w-md w-full mx-3 focus:outline-none">
            <div className="modal-header">
              <div>
                <h3 className="font-bold text-gray-800 text-lg">{t('crop_inspection', 'Crop Inspection')}</h3>
                <p className="text-xs text-gray-500">{inspectTarget.farmer_name} · {inspectTarget.grain_type} ({kgToQuintals(inspectTarget.quantity_kg, 2)} Qtl booked)</p>
              </div>
              <button type="button" onClick={() => !inspectSaving && setInspectTarget(null)} aria-label="Close inspection modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form onSubmit={handleInspectSubmit} noValidate className="modal-body space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">{t('good_quality_qty', 'Good Quality (Qtl)')}</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={inspectForm.good_qty}
                    onChange={(e) => {
                      const val = e.target.value;
                      const bookedQ = kgToQuintals(inspectTarget.quantity_kg || 0, 2);
                      const goodQ = parseFloat(val) || 0;
                      const rem = Math.max(0, Number((bookedQ - goodQ).toFixed(2)));
                      setInspectForm(f => ({ ...f, good_qty: val, bad_qty: String(rem) }));
                    }}
                    className="input-field"
                    required
                  />
                </div>
                <div>
                  <label className="label">{t('rejected_bad_quality_qty', 'Rejected / Bad (Qtl)')}</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={inspectForm.bad_qty}
                    onChange={(e) => setInspectForm(f => ({ ...f, bad_qty: e.target.value }))}
                    className="input-field"
                    required
                  />
                </div>
              </div>
              {!inspectTarget.grain_sale_id && (
                <div>
                  <label className="label">Grain Grade</label>
                  <select value={inspectForm.grade} onChange={(e) => setInspectForm(f => ({ ...f, grade: e.target.value }))} className="input-field">
                    {['A', 'B', 'C'].map(g => <option key={g} value={g}>Grade {g}</option>)}
                  </select>
                </div>
              )}
              {(parseFloat(inspectForm.bad_qty) || 0) > 0 && (
                <div>
                  <label className="label">{t('reason_for_rejection', 'Reason for Rejection *')}</label>
                  <input
                    value={inspectForm.rejection_reason}
                    onChange={(e) => setInspectForm(f => ({ ...f, rejection_reason: e.target.value }))}
                    className="input-field"
                    placeholder="e.g. Excess moisture / damaged grain"
                    required
                  />
                </div>
              )}
              <div>
                <label className="label">{t('inspection_notes_optional', 'Inspection Notes (Optional)')}</label>
                <textarea
                  rows={2}
                  value={inspectForm.notes}
                  onChange={(e) => setInspectForm(f => ({ ...f, notes: e.target.value }))}
                  className="input-field resize-none"
                  placeholder={t('additional_observations', 'Any additional observations...')}
                />
              </div>
              <div className="modal-footer px-0 pb-0">
                <button type="button" onClick={() => setInspectTarget(null)} className="btn-ghost">{t('cancel')}</button>
                <button type="submit" disabled={inspectSaving} className="btn-primary flex items-center gap-2">
                  {inspectSaving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <ClipboardCheck size={16} />}
                  {inspectSaving ? t('saving', 'Saving...') : t('save_inspection', 'Save Inspection')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
