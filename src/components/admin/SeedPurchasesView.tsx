'use client';

import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import { useAuth } from '@/context/AuthContext';
import { Search, Download, X, CheckCircle, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { BRAND_NAME, BRAND_LOGO_DATA_URI } from '@/utils/brandLogo';
import { kgToQuintals } from '@/utils/units';
import { ListSkeleton, PaginationBar, SortableTh, TableSkeleton, Tooltip, useModalDialog } from '@/components/ui';
import { formatLocalizedDate, localizeName, translateStatus } from '@/lib/i18nLabels';
import { usePagination } from '@/hooks/usePagination';
import { useNotificationFocus } from '@/hooks/useNotificationFocus';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function SeedPurchasesView() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedPurchase, setSelectedPurchase] = useState<any>(null);
  const [rejectTarget, setRejectTarget] = useState<any>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const { overlayProps: purchaseOverlayProps, contentProps: purchaseContentProps } = useModalDialog(
    !!selectedPurchase,
    () => setSelectedPurchase(null)
  );
  const { overlayProps: rejectOverlayProps, contentProps: rejectContentProps } = useModalDialog(
    !!rejectTarget,
    () => { setRejectTarget(null); setRejectReason(''); setRejectError(null); }
  );
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');
  const { focusId, clearFocus } = useNotificationFocus();

  const { data: purchasesResult, isLoading: loading, isFetching, isError } = useQuery<any>({
    queryKey: ['admin-seed-purchases', page, pageSize, statusFilter, search, sort, order],
    queryFn: () => adminService.getSeedPurchasesPaginated({ page, page_size: pageSize, status: statusFilter, search, sort, order }),
    placeholderData: keepPreviousData,
  });
  const rawPurchases = useMemo(() => purchasesResult?.items || [], [purchasesResult]);
  const filtered = useMemo(() => {
    if (!focusId) return rawPurchases;
    const exact = rawPurchases.filter((p: any) => String(p.id) === String(focusId));
    return exact.length > 0 ? exact : rawPurchases;
  }, [rawPurchases, focusId]);

  useEffect(() => {
    if (!focusId) return;
    const match = rawPurchases.find((p: any) => String(p.id) === String(focusId));
    if (match) setSelectedPurchase(match);
  }, [focusId, rawPurchases]);
  const pagination = purchasesResult?.pagination || { page, page_size: pageSize, total: filtered.length, total_pages: 1 };

  const statusBadge = (s: string) => ({ paid: 'badge-green', pending: 'badge-yellow', failed: 'badge-red' }[s] || 'badge-gray');

  const escapeHtml = (v: unknown) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const handleApproveReject = async (id: string, status: string, reason?: string) => {
    setActionLoading(id + status);
    try {
      await adminService.updateSeedPurchaseStatus(id, status, user?.id, reason);
      toast.success(status === 'paid' ? 'Purchase approved and marked paid' : 'Purchase rejected');
      setSelectedPurchase(null);
      queryClient.invalidateQueries({ queryKey: ['admin-seed-purchases'] });
      queryClient.invalidateQueries({ queryKey: ['admin-seeds'] });
      queryClient.invalidateQueries({ queryKey: ['admin-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast.error(err.message || 'Action failed');
    } finally {
      setActionLoading(null);
    }
  };

  const downloadInvoice = (purchase: any) => {
    try {
      const invoiceNo = String(purchase.invoice_number || `SP-${String(purchase.id).slice(0, 8)}`);
      const doc = new jsPDF();

      doc.setFillColor(22, 101, 52);
      doc.rect(0, 0, 210, 28, 'F');
      if (BRAND_LOGO_DATA_URI) {
        try {
          doc.addImage(BRAND_LOGO_DATA_URI, 'PNG', 14, 5, 18, 18);
        } catch {}
      }
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text(BRAND_NAME, 36, 14);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text('Seed Purchase Invoice', 36, 20);

      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text('INVOICE', 196, 13, { align: 'right' });
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(invoiceNo, 196, 20, { align: 'right' });

      doc.setTextColor(31, 41, 55);
      doc.setFontSize(10);
      let y = 38;
      doc.setFont('helvetica', 'bold');
      doc.text('Billed To:', 14, y);
      doc.text('Order Info:', 120, y);
      doc.setFont('helvetica', 'normal');
      y += 6;
      doc.text(`Farmer: ${purchase.farmer_name || '-'}`, 14, y);
      doc.text(`Order ID: ${String(purchase.id).slice(0, 12)}`, 120, y);
      y += 5;
      doc.text(`Phone: ${purchase.farmer_phone || '-'}`, 14, y);
      doc.text(`Date: ${purchase.created_at ? new Date(purchase.created_at).toLocaleDateString('en-IN') : '-'}`, 120, y);
      y += 5;
      if (purchase.farmer_email) {
        doc.text(`Email: ${purchase.farmer_email}`, 14, y);
      }
      doc.text(`Status: ${String(purchase.payment_status || 'pending').toUpperCase()}`, 120, y);
      if (purchase.farmer_address) {
        y += 5;
        doc.text(`Address: ${purchase.farmer_address}`, 14, y);
      }

      const qtyKg = parseFloat(purchase.quantity_kg || 0);
      const qtyQtl = kgToQuintals(qtyKg, 2);
      const rate = parseFloat(purchase.price_per_kg || 0);
      const totalAmt = parseFloat(purchase.total_amount || 0);

      autoTable(doc, {
        startY: y + 10,
        head: [['Seed Item', 'Variety', 'Qty (kg / Qtl)', 'Rate / kg (INR)', 'Total (INR)']],
        body: [[
          purchase.seed_name || '-',
          purchase.seed_variety || '-',
          `${qtyKg} kg (${qtyQtl} Qtl)`,
          `Rs. ${rate.toLocaleString('en-IN')}`,
          `Rs. ${totalAmt.toLocaleString('en-IN')}`,
        ]],
        headStyles: { fillColor: [22, 101, 52], textColor: 255 },
        styles: { fontSize: 9.5 },
      });

      const finalY = (doc as any).lastAutoTable?.finalY || y + 36;
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(22, 101, 52);
      doc.text(`Grand Total: Rs. ${totalAmt.toLocaleString('en-IN')}`, 196, finalY + 12, { align: 'right' });

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(107, 114, 128);
      doc.text(`${BRAND_NAME} Management System — System-generated invoice. No signature required.`, 105, finalY + 26, { align: 'center' });

      doc.save(`invoice_${invoiceNo}.pdf`);
      toast.success('PDF invoice downloaded!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to generate PDF invoice');
    }
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('seed_purchases') || 'Seed Purchases'}</h1>
          <p className="page-subtitle">{t('seed_purchases_desc') || 'View all seed purchases by farmers'}</p>
        </div>
        {focusId && (
          <button type="button" onClick={clearFocus} className="btn-secondary text-xs">
            {t('show_all', 'Show all')}
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => { setSearch(e.target.value); resetPage(); }} placeholder={t('search_seed_purchases_placeholder', 'Search by farmer, seed or invoice...')} className="input-field pl-10" />
        </div>
        <div className="tab-nav mb-0 flex-shrink-0">
          {['all', 'paid', 'pending', 'failed'].map(s => (
            <button key={s} className={`tab-btn capitalize ${statusFilter === s ? 'active' : ''}`} onClick={() => { setStatusFilter(s); resetPage(); }}>{translateStatus(t, s)}</button>
          ))}
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        {/* Mobile cards */}
        <div className="sm:hidden divide-y divide-gray-100">
          {loading ? <ListSkeleton rows={4} />
            : filtered.length === 0 ? <p className="text-center py-10 text-gray-400 text-sm">{t('no_seed_purchases', 'No seed purchases found')}</p>
            : filtered.map((p: any) => (
              <div key={p.id} className="p-4 cursor-pointer" onClick={() => setSelectedPurchase(p)}>
                <div className="flex justify-between items-start mb-1">
                  <div>
                    <p className="font-semibold text-gray-800">{localizeName(p.farmer_name, i18n.language)}</p>
                    <p className="text-xs text-gray-500">{p.seed_name} · {kgToQuintals(p.quantity_kg, 2)} Qtl</p>
                  </div>
                  <span className={`badge ${statusBadge(p.payment_status)}`}>{translateStatus(t, p.payment_status)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">{p.created_at ? formatLocalizedDate(p.created_at, i18n.language) : '-'}</span>
                  <span className="font-bold text-gray-900">₹{parseFloat(p.total_amount || 0).toLocaleString()}</span>
                </div>
              </div>
            ))
          }
        </div>
        {/* Desktop table */}
        <div className="hidden sm:block table-container">
          <table className="data-table">
            <thead><tr>
              <SortableTh label={t('invoice') || 'Invoice'} column="invoice_number" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <th>{t('farmer') || 'Farmer'}</th>
              <th>{t('seed') || 'Seed'}</th>
              <SortableTh label={t('quantity') || 'Qty (Quintals)'} column="quantity_kg" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <SortableTh label={t('price_per_kg') || 'Price/kg'} column="price_per_kg" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <SortableTh label={t('total') || 'Total'} column="total_amount" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <SortableTh label={t('status') || 'Status'} column="payment_status" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <SortableTh label={t('date') || 'Date'} column="created_at" currentSort={sort} currentOrder={order} onSort={toggleSort} />
              <th>{t('actions') || 'Actions'}</th>
            </tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} className="p-0"><TableSkeleton rows={5} /></td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-10 text-gray-400">
                    <p>{t('no_seed_purchases', 'No seed purchases found')}</p>
                    {(search || statusFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => { setSearch(''); setStatusFilter('all'); resetPage(); }}
                        className="mt-2 text-xs font-semibold text-primary-600 hover:underline"
                      >
                        {t('clear_filters', 'Clear filters')}
                      </button>
                    )}
                  </td>
                </tr>
              ) : filtered.map((p: any) => (
                <tr key={p.id}>
                  <td className="font-mono text-xs font-semibold text-primary-700">{p.invoice_number || `SP-${String(p.id).padStart(5, '0')}`}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold text-xs">{p.farmer_name?.[0]}</div>
                      <div>
                        <p className="text-sm font-semibold text-gray-800">{localizeName(p.farmer_name, i18n.language)}</p>
                        <p className="text-[10px] text-gray-400">{p.farmer_phone}</p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <p className="text-sm font-medium text-gray-800">{p.seed_name}</p>
                    <p className="text-[10px] text-gray-400">{p.seed_variety || '-'}</p>
                  </td>
                  <td>{kgToQuintals(p.quantity_kg, 2)}</td>
                  <td className="font-semibold">₹{p.price_per_kg}</td>
                  <td className="font-bold text-gray-900">₹{parseFloat(p.total_amount || 0).toLocaleString()}</td>
                  <td><span className={`badge ${statusBadge(p.payment_status)}`}>{translateStatus(t, p.payment_status)}</span></td>
                  <td className="text-xs">{p.created_at ? formatLocalizedDate(p.created_at, i18n.language) : '-'}</td>
                  <td>
                    <div className="flex gap-1">
                      <Tooltip content={t('download_invoice', 'Download Invoice')}>
                        <button
                          type="button"
                          onClick={() => downloadInvoice(p)}
                          aria-label={`Download invoice for ${p.farmer_name}`}
                          className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          <Download size={14} />
                        </button>
                      </Tooltip>
                      {p.payment_status === 'pending' && (
                        <>
                          <Tooltip content="Approve & mark paid">
                            <button
                              type="button"
                              onClick={() => handleApproveReject(p.id, 'paid')}
                              disabled={actionLoading === p.id + 'paid'}
                              aria-label={`Approve purchase for ${p.farmer_name}`}
                              className="p-1.5 rounded-lg bg-green-100 text-green-600 hover:bg-green-200 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500"
                            >
                              <CheckCircle size={14} />
                            </button>
                          </Tooltip>
                          <Tooltip content="Reject seed order">
                            <button
                              type="button"
                              onClick={() => setRejectTarget(p)}
                              disabled={actionLoading === p.id + 'failed'}
                              aria-label={`Reject purchase for ${p.farmer_name}`}
                              className="p-1.5 rounded-lg bg-red-100 text-red-500 hover:bg-red-200 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                            >
                              <XCircle size={14} />
                            </button>
                          </Tooltip>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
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

      {/* Mobile detail modal */}
      {selectedPurchase && (
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...purchaseOverlayProps}>
          <div className="modal-content max-w-sm w-full mx-3 max-h-[90vh] overflow-y-auto" {...purchaseContentProps}>
            <div className="modal-header">
              <h3 className="font-bold text-gray-800">Purchase Details</h3>
              <button type="button" onClick={() => setSelectedPurchase(null)} aria-label="Close purchase details modal" className="btn-icon"><X size={18} /></button>
            </div>
            <div className="modal-body space-y-3">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><p className="text-xs text-gray-500">Invoice</p><p className="font-mono font-semibold text-primary-700">{selectedPurchase.invoice_number || `SP-${selectedPurchase.id}`}</p></div>
                <div><p className="text-xs text-gray-500">Status</p><span className={`badge ${statusBadge(selectedPurchase.payment_status)}`}>{selectedPurchase.payment_status}</span></div>
                <div><p className="text-xs text-gray-500">Farmer</p><p className="font-semibold">{selectedPurchase.farmer_name}</p></div>
                <div><p className="text-xs text-gray-500">Phone</p><p>{selectedPurchase.farmer_phone}</p></div>
                <div><p className="text-xs text-gray-500">Seed</p><p className="font-semibold">{selectedPurchase.seed_name}</p></div>
                <div><p className="text-xs text-gray-500">Variety</p><p>{selectedPurchase.seed_variety || '-'}</p></div>
                <div><p className="text-xs text-gray-500">Quantity</p><p>{kgToQuintals(selectedPurchase.quantity_kg, 2)} Qtl</p></div>
                <div><p className="text-xs text-gray-500">Price/kg</p><p>₹{selectedPurchase.price_per_kg}</p></div>
                <div className="col-span-2"><p className="text-xs text-gray-500">Total Amount</p><p className="font-bold text-lg text-gray-900">₹{parseFloat(selectedPurchase.total_amount || 0).toLocaleString()}</p></div>
                <div className="col-span-2"><p className="text-xs text-gray-500">Date</p><p>{selectedPurchase.created_at ? new Date(selectedPurchase.created_at).toLocaleDateString('en-IN') : '-'}</p></div>
              </div>
            </div>
            <div className="modal-footer flex-wrap gap-2">
              {selectedPurchase.payment_status === 'pending' && (
                <>
                  <button
                    onClick={() => handleApproveReject(selectedPurchase.id, 'paid')}
                    disabled={!!actionLoading}
                    className="btn-primary text-sm py-2 px-3 bg-green-600 hover:bg-green-700"
                  >
                    Approve (Paid)
                  </button>
                  <button
                    onClick={() => setRejectTarget(selectedPurchase)}
                    disabled={!!actionLoading}
                    className="btn-danger text-sm py-2 px-3"
                  >
                    Reject
                  </button>
                </>
              )}
              <button type="button" onClick={() => setSelectedPurchase(null)} className="btn-ghost">Close</button>
              <button type="button" onClick={() => { downloadInvoice(selectedPurchase); setSelectedPurchase(null); }} className="btn-primary flex items-center gap-2">
                <Download size={14} /> Download Invoice
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectTarget && (
        <div className="modal-overlay" {...rejectOverlayProps}>
          <div className="modal-content max-w-md w-full mx-3" {...rejectContentProps}>
            <div className="modal-header">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <XCircle size={18} />
                </div>
                <h3 className="modal-title">Reject Seed Order</h3>
              </div>
              <button
                type="button"
                onClick={() => { setRejectTarget(null); setRejectReason(''); setRejectError(null); }}
                aria-label="Close reject modal"
                className="btn-icon"
              >
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const trimmed = rejectReason.trim();
                if (!trimmed) {
                  setRejectError('Please enter a rejection reason/note before rejecting.');
                  return;
                }
                const id = rejectTarget.id;
                setRejectTarget(null);
                setRejectReason('');
                setRejectError(null);
                await handleApproveReject(id, 'failed', trimmed);
              }}
              noValidate
            >
              <div className="modal-body space-y-4">
                <p className="text-xs text-gray-500">
                  Rejecting this pending seed purchase releases held seed stock and marks the order as failed.
                </p>
                <div className="bg-gray-50 rounded-xl p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-gray-500">{t('farmer_label', 'Farmer')}</span>
                    <span className="font-semibold text-gray-800">{rejectTarget.farmer_name || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">{t('seed_label', 'Seed')}</span>
                    <span className="font-semibold text-gray-800">{rejectTarget.seed_name || '-'} ({kgToQuintals(rejectTarget.quantity_kg, 2)} Qtl)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">{t('amount_label', 'Amount')}</span>
                    <span className="font-semibold text-gray-800">₹{parseFloat(rejectTarget.total_amount || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="seed-reject-reason">Rejection Reason / Note *</label>
                  <textarea
                    id="seed-reject-reason"
                    rows={3}
                    value={rejectReason}
                    onChange={(e) => {
                      setRejectReason(e.target.value);
                      if (e.target.value.trim()) setRejectError(null);
                    }}
                    placeholder="Enter reason for rejecting this seed order..."
                    className={`input-field ${rejectError ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    required
                  />
                  {rejectError && <p className="text-xs text-red-600 mt-1 font-medium">{rejectError}</p>}
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  onClick={() => { setRejectTarget(null); setRejectReason(''); setRejectError(null); }}
                  className="btn-ghost"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!!actionLoading || !rejectReason.trim()}
                  className="btn-danger disabled:opacity-50"
                >
                  {actionLoading ? 'Rejecting...' : 'Reject Seed Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
