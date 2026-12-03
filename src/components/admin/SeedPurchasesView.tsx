'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import { useAuth } from '@/context/AuthContext';
import { Search, Download, X, CheckCircle, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { BRAND_NAME, BRAND_LOGO_DATA_URI } from '@/utils/brandLogo';
import { kgToQuintals } from '@/utils/units';
import { ListSkeleton, PaginationBar, SortableTh, TableSkeleton, ConfirmDialog, Tooltip, useModalDialog } from '@/components/ui';
import { usePagination } from '@/hooks/usePagination';

export default function SeedPurchasesView() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedPurchase, setSelectedPurchase] = useState<any>(null);
  const [rejectTarget, setRejectTarget] = useState<any>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const { overlayProps: purchaseOverlayProps, contentProps: purchaseContentProps } = useModalDialog(
    !!selectedPurchase,
    () => setSelectedPurchase(null)
  );
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');

  const { data: purchasesResult, isLoading: loading, isFetching, isError } = useQuery<any>({
    queryKey: ['admin-seed-purchases', page, pageSize, statusFilter, search, sort, order],
    queryFn: () => adminService.getSeedPurchasesPaginated({ page, page_size: pageSize, status: statusFilter, search, sort, order }),
    placeholderData: keepPreviousData,
  });
  const filtered = purchasesResult?.items || [];
  const pagination = purchasesResult?.pagination || { page, page_size: pageSize, total: filtered.length, total_pages: 1 };

  const statusBadge = (s: string) => ({ paid: 'badge-green', pending: 'badge-yellow', failed: 'badge-red' }[s] || 'badge-gray');

  const escapeHtml = (v: unknown) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const handleApproveReject = async (id: string, status: string) => {
    setActionLoading(id + status);
    try {
      await adminService.updateSeedPurchaseStatus(id, status, user?.id);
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
    const htmlContent = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invoice - ${purchase.invoice_number || `SP-${purchase.id}`}</title>
    <style>body{font-family:sans-serif;padding:40px;color:#333;background:#f8fafc}
    .invoice{background:#fff;padding:48px;border-radius:16px;box-shadow:0 4px 6px -1px rgba(0,0,0,.1);max-width:800px;margin:auto}
    .header{display:flex;justify-content:space-between;border-bottom:3px solid #16a34a;padding-bottom:24px;margin-bottom:32px}
    .logo{font-size:22px;font-weight:900;color:#16a34a;display:flex;align-items:center;gap:12px}
    .logo img{width:40px;height:40px;border-radius:8px;object-fit:cover}
    .farmer-info{background:#f8fafc;padding:16px;border-radius:12px;margin-bottom:24px;display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:14px}
    table{width:100%;border-collapse:collapse;margin-top:16px}th{background:#f1f5f9;padding:12px;text-align:left;font-size:12px;text-transform:uppercase}
    td{padding:14px;border:1px solid #e2e8f0;font-size:14px}.text-right{text-align:right}
    .total-row{background:#f0fdf4}.total-row td{font-weight:800;font-size:16px;color:#16a34a}
    .footer{text-align:center;color:#94a3b8;font-size:12px;margin-top:40px;border-top:1px solid #e2e8f0;padding-top:20px}</style></head>
    <body><div class="invoice">
    <div class="header"><div class="logo"><img src="${BRAND_LOGO_DATA_URI}" alt="${escapeHtml(BRAND_NAME)}" />${escapeHtml(BRAND_NAME)}</div>
    <div style="text-align:right"><h2>INVOICE</h2><div>${escapeHtml(purchase.invoice_number || `SP-${String(purchase.id).slice(0,8)}`)}</div>
    <div>Date: ${purchase.created_at ? new Date(purchase.created_at).toLocaleDateString('en-IN') : '-'}</div></div></div>
    
    <div class="farmer-info">
      <div><strong>Farmer Name:</strong> ${escapeHtml(purchase.farmer_name || '-')}</div>
      <div><strong>Phone:</strong> ${escapeHtml(purchase.farmer_phone || '-')}</div>
      ${purchase.farmer_email ? `<div><strong>Email:</strong> ${escapeHtml(purchase.farmer_email)}</div>` : ''}
      ${purchase.farmer_address ? `<div><strong>Address:</strong> ${escapeHtml(purchase.farmer_address)}</div>` : ''}
      <div><strong>Order ID:</strong> ${escapeHtml(purchase.id)}</div>
      <div><strong>Payment Status:</strong> ${escapeHtml((purchase.payment_status || 'pending').toUpperCase())}</div>
    </div>

    <table><thead><tr><th>Item</th><th>Variety</th><th class="text-right">Qty (Quintals)</th><th class="text-right">Price/kg</th><th class="text-right">Total Amount</th></tr></thead>
    <tbody><tr><td>${escapeHtml(purchase.seed_name || '-')}</td><td>${escapeHtml(purchase.seed_variety || '-')}</td>
    <td class="text-right">${kgToQuintals(purchase.quantity_kg, 2)}</td><td class="text-right">₹${parseFloat(purchase.price_per_kg || 0).toFixed(2)}</td>
    <td class="text-right">₹${parseFloat(purchase.total_amount || 0).toFixed(2)}</td></tr>
    <tr class="total-row"><td colspan="4" class="text-right">Grand Total</td><td class="text-right">₹${parseFloat(purchase.total_amount || 0).toFixed(2)}</td></tr>
    </tbody></table>

    <div class="footer">${escapeHtml(BRAND_NAME)} Management System — System-generated invoice. No signature required.</div>
    </div></body></html>`;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `invoice_${purchase.invoice_number || `SP-${purchase.id}`}.html`;
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('Invoice downloaded!');
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('seed_purchases') || 'Seed Purchases'}</h1>
          <p className="page-subtitle">{t('seed_purchases_desc') || 'View all seed purchases by farmers'}</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => { setSearch(e.target.value); resetPage(); }} placeholder="Search by farmer, seed or invoice..." className="input-field pl-10" />
        </div>
        <div className="tab-nav mb-0 flex-shrink-0">
          {['all', 'paid', 'pending', 'failed'].map(s => (
            <button key={s} className={`tab-btn capitalize ${statusFilter === s ? 'active' : ''}`} onClick={() => { setStatusFilter(s); resetPage(); }}>{s}</button>
          ))}
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        {/* Mobile cards */}
        <div className="sm:hidden divide-y divide-gray-100">
          {loading ? <ListSkeleton rows={4} />
            : filtered.length === 0 ? <p className="text-center py-10 text-gray-400 text-sm">No seed purchases found</p>
            : filtered.map((p: any) => (
              <div key={p.id} className="p-4 cursor-pointer" onClick={() => setSelectedPurchase(p)}>
                <div className="flex justify-between items-start mb-1">
                  <div>
                    <p className="font-semibold text-gray-800">{p.farmer_name}</p>
                    <p className="text-xs text-gray-500">{p.seed_name} · {kgToQuintals(p.quantity_kg, 2)} Qtl</p>
                  </div>
                  <span className={`badge ${statusBadge(p.payment_status)}`}>{p.payment_status}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">{p.created_at ? new Date(p.created_at).toLocaleDateString('en-IN') : '-'}</span>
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
                    <p>No seed purchases found</p>
                    {(search || statusFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => { setSearch(''); setStatusFilter('all'); resetPage(); }}
                        className="mt-2 text-xs font-semibold text-primary-600 hover:underline"
                      >
                        Clear filters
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
                        <p className="text-sm font-semibold text-gray-800">{p.farmer_name}</p>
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
                  <td><span className={`badge ${statusBadge(p.payment_status)}`}>{p.payment_status}</span></td>
                  <td className="text-xs">{p.created_at ? new Date(p.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}</td>
                  <td>
                    <div className="flex gap-1">
                      <Tooltip content="Download Invoice">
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

      <ConfirmDialog
        isOpen={!!rejectTarget}
        title="Reject Seed Order"
        description="Rejecting this pending seed purchase releases held seed stock and marks the order as failed."
        confirmLabel="Reject Seed Order"
        variant="danger"
        isLoading={!!actionLoading}
        previewItems={
          rejectTarget
            ? [
                { label: 'Farmer', value: rejectTarget.farmer_name || '-' },
                { label: 'Seed', value: `${rejectTarget.seed_name || '-'} (${kgToQuintals(rejectTarget.quantity_kg, 2)} Qtl)` },
                { label: 'Amount', value: `₹${parseFloat(rejectTarget.total_amount || 0).toLocaleString('en-IN')}` },
              ]
            : undefined
        }
        onConfirm={async () => {
          if (!rejectTarget) return;
          const id = rejectTarget.id;
          setRejectTarget(null);
          await handleApproveReject(id, 'failed');
        }}
        onCancel={() => setRejectTarget(null)}
      />
    </div>
  );
}
