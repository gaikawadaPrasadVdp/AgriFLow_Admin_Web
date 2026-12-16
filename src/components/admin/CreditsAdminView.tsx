'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import ledgerService from '@/services/ledgerService';
import adminService from '@/services/adminService';
import { useAuth } from '@/context/AuthContext';
import { Search, IndianRupee, CheckCircle, Shield, Plus, X, Eye, Download, Printer, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import FieldError from '@/components/shared/FieldError';
import { BRAND_NAME, BRAND_LOGO_DATA_URI } from '@/utils/brandLogo';
import { ListSkeleton, PaginationBar, SortableTh, TableSkeleton, ConfirmDialog, useModalDialog } from '@/components/ui';
import { SettlePaymentModal, type SettlePaymentPayload } from '@/components/shared/SettlePaymentModal';
import { formatLocalizedDate, localizeName, translateStatus } from '@/lib/i18nLabels';
import { usePagination } from '@/hooks/usePagination';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatCategory(refType?: string): string {
  if (!refType) return 'Other';
  return refType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function getInvoiceNumber(tx: any): string {
  return tx?.invoice_number || `INV-${String(tx?.id || '').slice(0, 8).toUpperCase()}`;
}

function buildInvoiceHtml(tx: any): string {
  const totalRowColor = tx?.direction === 'credit' ? '#15803d' : '#b91c1c';
  const customerName = tx?.farmer_name || tx?.description?.split(' - ')?.[1] || 'Farmer';
  const invoiceNumber = getInvoiceNumber(tx);
  const dateTimeStr = tx?.created_at
    ? new Date(tx.created_at).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Invoice - ${escapeHtml(invoiceNumber)}</title>
    <style>
      body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 40px; color: #333; max-width: 800px; margin: auto; background: #fff; }
      .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #16a34a; padding-bottom: 20px; margin-bottom: 30px; }
      .logo { font-size: 24px; font-weight: bold; color: #16a34a; display: flex; align-items: center; gap: 12px; }
      .logo img { width: 56px; height: 56px; border-radius: 50%; object-fit: cover; object-position: center; }
      .invoice-title { font-size: 26px; font-weight: bold; color: #1f2937; text-align: right; }
      .status-pill { display: inline-block; margin-top: 6px; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; background: ${tx?.status === 'completed' ? '#dcfce7' : '#fef9c3'}; color: ${tx?.status === 'completed' ? '#166534' : '#854d0e'}; }
      .details-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px; }
      .detail-box { background: #f8fafc; padding: 15px; border-radius: 8px; border: 1px solid #f1f5f9; }
      .label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; }
      .value { font-size: 14px; font-weight: 600; color: #0f172a; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
      th { text-align: left; padding: 12px; background: #f1f5f9; color: #475569; font-size: 11px; text-transform: uppercase; }
      td { padding: 12px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
      .total-row { text-align: right; font-size: 18px; font-weight: bold; color: ${totalRowColor}; padding-top: 16px; }
      .footer { text-align: center; color: #64748b; font-size: 12px; margin-top: 44px; border-top: 1px solid #e2e8f0; padding-top: 20px; }
    </style>
  </head>
  <body>
    <div class="header">
      <div class="logo"><img src="${BRAND_LOGO_DATA_URI}" alt="${escapeHtml(BRAND_NAME)}" />${escapeHtml(BRAND_NAME)}</div>
      <div>
        <div class="invoice-title">BILL / RECEIPT</div>
        <div style="text-align:right;"><span class="status-pill">${escapeHtml(tx?.status || 'pending')}</span></div>
      </div>
    </div>

    <div class="details-grid">
      <div class="detail-box">
        <div class="label">Invoice Number</div>
        <div class="value">${escapeHtml(invoiceNumber)}</div>
        <div class="label" style="margin-top: 10px;">Date &amp; Time</div>
        <div class="value">${escapeHtml(dateTimeStr)}</div>
        <div class="label" style="margin-top: 10px;">Category</div>
        <div class="value">${escapeHtml(formatCategory(tx?.reference_type))}</div>
      </div>
      <div class="detail-box">
        <div class="label">Farmer / Account</div>
        <div class="value">${escapeHtml(customerName)}</div>
        <div class="label" style="margin-top: 10px;">Phone</div>
        <div class="value">${escapeHtml(tx?.phone || 'N/A')}</div>
        <div class="label" style="margin-top: 10px;">Direction</div>
        <div class="value">${tx?.direction === 'credit' ? 'Credit' : 'Debit'}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th>Payment Type</th>
          <th style="text-align: right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>${escapeHtml(tx?.description || formatCategory(tx?.reference_type))}</strong></td>
          <td>${tx?.direction === 'credit' ? 'Credit' : 'Debit'}</td>
          <td style="text-align: right; font-weight: 600;">₹${parseFloat(tx?.amount || 0).toLocaleString('en-IN')}</td>
        </tr>
      </tbody>
    </table>

    <div class="total-row">
      Total Payment: ₹${parseFloat(tx?.amount || 0).toLocaleString('en-IN')}
    </div>

    <div class="footer">
      Thank you for choosing ${escapeHtml(BRAND_NAME)}!<br>
      <small>This is a system-generated electronic invoice receipt.</small>
    </div>
  </body>
</html>`;
}

export default function CreditsAdminView() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [payingId, setPayingId] = useState<string | null>(null);
  const [confirmPayTx, setConfirmPayTx] = useState<any>(null);
  const [receiptTx, setReceiptTx] = useState<any>(null);
  const [previewInvoiceTx, setPreviewInvoiceTx] = useState<any>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createSaving, setCreateSaving] = useState(false);
  const [creditForm, setCreditForm] = useState({
    farmer_id: '',
    amount: '',
    direction: 'credit',
    reference_type: 'other',
    status: 'pending',
    description: '',
  });
  const [creditErrors, setCreditErrors] = useState<Record<string, string | null>>({});
  const { overlayProps: createOverlayProps, contentProps: createContentProps } = useModalDialog(
    showCreateModal,
    () => !createSaving && setShowCreateModal(false),
    createSaving
  );
  const { overlayProps: receiptOverlayProps, contentProps: receiptContentProps } = useModalDialog(
    !!receiptTx,
    () => setReceiptTx(null)
  );
  const { overlayProps: previewOverlayProps, contentProps: previewContentProps } = useModalDialog(
    !!previewInvoiceTx,
    () => setPreviewInvoiceTx(null)
  );
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');

  const { data: farmers = [] } = useQuery<any[]>({
    queryKey: ['admin-farmers-select'],
    queryFn: async () => {
      const res: any = await adminService.getFarmers();
      return Array.isArray(res) ? res : (res?.farmers || []);
    },
    enabled: isSuperAdmin,
  });

  const validateCreditForm = (form = creditForm) => {
    const errors: Record<string, string | null> = {};
    if (!form.farmer_id) errors.farmer_id = 'Please select a farmer';
    const amt = parseFloat(form.amount);
    if (!form.amount || isNaN(amt) || amt <= 0) {
      errors.amount = 'Amount must be greater than 0';
    }
    if (form.description && form.description.trim().length > 1000) {
      errors.description = 'Description must be 1000 characters or fewer';
    }
    setCreditErrors(errors);
    return Object.values(errors).every((v) => !v);
  };

  const handleCreateCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createSaving) return;
    if (!validateCreditForm()) return;

    setCreateSaving(true);
    try {
      await ledgerService.createTransaction({
        farmer_id: creditForm.farmer_id,
        amount: parseFloat(creditForm.amount),
        direction: creditForm.direction,
        reference_type: creditForm.reference_type,
        status: creditForm.status,
        description: creditForm.description.trim() || undefined,
      });
      toast.success('Credit entry created successfully!');
      setShowCreateModal(false);
      setCreditForm({
        farmer_id: '',
        amount: '',
        direction: 'credit',
        reference_type: 'other',
        status: 'pending',
        description: '',
      });
      setCreditErrors({});
      queryClient.invalidateQueries({ queryKey: ['admin-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-billing-tx'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create credit entry');
    } finally {
      setCreateSaving(false);
    }
  };

  const { data: txResult, isLoading, isFetching, isError, refetch } = useQuery<any>({
    queryKey: ['admin-transactions', page, pageSize, filter, search, sort, order],
    queryFn: () => ledgerService.getTransactionsPaginated({ page, page_size: pageSize, direction: filter, search, sort, order }),
    enabled: isSuperAdmin,
    placeholderData: keepPreviousData,
  });
  const transactions = txResult?.items || [];
  const pagination = txResult?.pagination || { page, page_size: pageSize, total: transactions.length, total_pages: 1 };

  const handleMarkPaid = async (payload: SettlePaymentPayload) => {
    if (!confirmPayTx) return;
    setPayingId(confirmPayTx.id);
    try {
      await ledgerService.processPayment(confirmPayTx.id, payload);
      toast.success(t('payment_processed_successfully') || 'Payment marked completed');
      setConfirmPayTx(null);
      queryClient.invalidateQueries({ queryKey: ['admin-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-billing-tx'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast.error(err.message || t('payment_failed') || 'Payment update failed');
    } finally {
      setPayingId(null);
    }
  };

  const handleDownloadReceipt = (tx: any) => {
    try {
      const invoiceNumber = getInvoiceNumber(tx);
      const doc = new jsPDF();
      const customerName = tx?.farmer_name || 'Farmer';
      const dateTimeStr = tx?.created_at
        ? new Date(tx.created_at).toLocaleString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
          })
        : '-';
      const directionLabel = tx?.direction === 'credit' ? 'Credit' : 'Debit';
      const amountVal = `Rs. ${parseFloat(tx?.amount || 0).toLocaleString('en-IN')}`;

      doc.setFillColor(22, 101, 52);
      doc.rect(0, 0, 210, 28, 'F');
      if (BRAND_LOGO_DATA_URI) {
        try {
          doc.addImage(BRAND_LOGO_DATA_URI, 'JPEG', 14, 5, 18, 18);
        } catch {}
      }
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text(BRAND_NAME, 36, 14);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text('Payment & Credit Receipt', 36, 20);

      doc.setTextColor(17, 24, 39);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(`Invoice: ${invoiceNumber}`, 14, 38);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text(`Date & Time: ${dateTimeStr}`, 14, 45);
      doc.text(`Category: ${formatCategory(tx?.reference_type)}`, 14, 51);
      doc.text(`Farmer / Account: ${customerName}`, 115, 38);
      doc.text(`Phone: ${tx?.phone || 'N/A'}`, 115, 45);
      doc.text(`Status: ${String(tx?.status || 'pending').toUpperCase()}`, 115, 51);

      autoTable(doc, {
        startY: 60,
        head: [['Description', 'Type', 'Amount']],
        body: [[
          String(tx?.description || formatCategory(tx?.reference_type)),
          directionLabel,
          amountVal,
        ]],
        styles: { fontSize: 10, cellPadding: 5 },
        headStyles: { fillColor: [22, 163, 74], textColor: [255, 255, 255] },
      });

      const finalY = (doc as any).lastAutoTable?.finalY || 95;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(22, 101, 52);
      doc.text(`Total Payment: ${amountVal}`, 196, finalY + 12, { align: 'right' });

      doc.save(`${invoiceNumber}.pdf`);
      toast.success(`Downloaded ${invoiceNumber}.pdf`);
    } catch {
      toast.error('Failed to download PDF receipt');
    }
  };

  const handlePrintReceipt = (tx: any) => {
    const html = buildInvoiceHtml(tx);
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Please allow popups to print the invoice');
      return;
    }
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  const filtered = transactions;

  if (user && !isSuperAdmin) {
    return (
      <div className="glass-card p-10 text-center space-y-2 text-gray-500">
        <Shield size={32} className="mx-auto text-gray-300" />
        <p className="font-semibold text-gray-700">Restricted to Super Admins</p>
        <p className="text-xs text-gray-400">Credits &amp; ledger administration requires a Super Admin account.</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600 space-y-3">
        <p className="font-semibold">Failed to load credits and transactions.</p>
        <button type="button" onClick={() => refetch()} className="btn-primary text-sm">Retry</button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="page-header flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="page-title">{t('credits') || 'Credits & Transactions'}</h1>
          <p className="page-subtitle">View and record financial transactions across Seed Purchases, Grain Sales, and manual credits.</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => {
                setCreditForm({
                  farmer_id: farmers[0]?.id || '',
                  amount: '',
                  direction: 'credit',
                  reference_type: 'other',
                  status: 'pending',
                  description: '',
                });
                setCreditErrors({});
                setShowCreateModal(true);
              }}
              className="btn-primary flex items-center gap-2"
            >
              <Plus size={16} /> Create Credit
            </button>
          )}
          <div className="w-11 h-11 bg-green-100 rounded-2xl flex items-center justify-center">
            <IndianRupee size={22} className="text-green-600" />
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); resetPage(); }}
            placeholder={t('search_credits_placeholder', 'Search by farmer, phone, invoice, or reason...')}
            className="input-field pl-10"
          />
        </div>
        <div className="tab-nav mb-0 flex-shrink-0">
          {['all', 'credit', 'debit'].map(s => (
            <button
              key={s}
              className={`tab-btn ${filter === s ? 'active' : ''}`}
              onClick={() => { setFilter(s); resetPage(); }}
            >
              {t(s)}
            </button>
          ))}
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        {/* Mobile cards */}
        <div className="sm:hidden divide-y divide-gray-100">
          {isLoading ? (
            <ListSkeleton rows={4} />
          ) : filtered.length === 0 ? (
            <p className="text-center py-10 text-gray-400 text-sm">No transactions found.</p>
          ) : (
            filtered.map((tx: any) => (
              <div
                key={tx.id}
                onClick={() => setReceiptTx(tx)}
                className="p-4 flex flex-col gap-2 cursor-pointer hover:bg-gray-50 transition-colors"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-semibold text-gray-800">{tx.farmer_name}</div>
                    <div className="text-xs text-gray-500">{tx.phone}</div>
                  </div>
                  <div className={`font-bold ${tx.direction === 'credit' ? 'text-green-600' : 'text-red-500'}`}>
                    ₹{(Number(tx.amount) || 0).toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="text-sm text-gray-700">
                  {tx.description || '-'}
                </div>
                <div className="flex justify-between items-center mt-1">
                  <div className="flex gap-2">
                    <span className={`px-2 py-1 text-[10px] font-semibold rounded ${tx.direction === 'credit' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                      {tx.direction === 'credit' ? 'Credit' : 'Debit'}
                    </span>
                    <span className={`px-2 py-1 text-[10px] font-semibold rounded ${tx.status === 'completed' ? 'bg-blue-50 text-blue-700' : tx.status === 'failed' ? 'bg-red-50 text-red-700' : 'bg-yellow-50 text-yellow-700'}`}>
                      {tx.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <span className="text-xs text-gray-400">{new Date(tx.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                    <button
                      type="button"
                      onClick={() => setPreviewInvoiceTx(tx)}
                      aria-label={`Preview invoice ${getInvoiceNumber(tx)}`}
                      className="p-1.5 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-700"
                    >
                      <Eye size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadReceipt(tx)}
                      aria-label={`Download PDF ${getInvoiceNumber(tx)}`}
                      className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700"
                    >
                      <Download size={13} />
                    </button>
                    {tx.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => setConfirmPayTx(tx)}
                        disabled={payingId === tx.id}
                        className="px-2.5 py-1 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700 disabled:opacity-50 flex items-center gap-1"
                      >
                        <CheckCircle size={12} /> {payingId === tx.id ? '...' : 'Mark Paid'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        {/* Desktop table */}
        <div className="hidden sm:block table-container">
          <table className="data-table">
            <thead>
              <tr>
                <SortableTh label={t('date', 'Date')} column="created_at" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>{t('farmer', 'Farmer')}</th>
                <SortableTh label={t('amount', 'Amount')} column="amount" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <SortableTh label={t('type_label', 'Type')} column="direction" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <SortableTh label={t('status', 'Status')} column="status" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>{t('reason_description', 'Reason / Description')}</th>
                <th>{t('actions_label', 'Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="p-0">
                    <TableSkeleton rows={5} />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-400">
                    <p>No transactions found.</p>
                    {(search || filter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => { setSearch(''); setFilter('all'); resetPage(); }}
                        className="mt-2 text-xs font-semibold text-primary-600 hover:underline"
                      >
                        Clear filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filtered.map((tx: any) => (
                  <tr
                    key={tx.id}
                    onClick={() => setReceiptTx(tx)}
                    className="cursor-pointer hover:bg-gray-50 transition-colors"
                  >
                    <td className="text-sm">{formatLocalizedDate(tx.created_at, i18n.language)}</td>
                    <td>
                      <div className="font-semibold text-gray-800">{localizeName(tx.farmer_name, i18n.language)}</div>
                      <div className="text-xs text-gray-500">{tx.phone}</div>
                    </td>
                    <td className={`font-bold ${tx.direction === 'credit' ? 'text-green-600' : 'text-red-500'}`}>
                      ₹{(Number(tx.amount) || 0).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span className={`px-2 py-1 text-xs font-semibold rounded ${tx.direction === 'credit' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                        {translateStatus(t, tx.direction)}
                      </span>
                    </td>
                    <td>
                      <span className={`px-2 py-1 text-xs font-semibold rounded ${tx.status === 'completed' ? 'bg-blue-50 text-blue-700' : tx.status === 'failed' ? 'bg-red-50 text-red-700' : 'bg-yellow-50 text-yellow-700'}`}>
                        {translateStatus(t, tx.status)}
                      </span>
                    </td>
                    <td className="text-sm max-w-xs truncate text-gray-700" title={tx.description}>
                      {tx.description || '-'}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewInvoiceTx(tx)}
                          title={t('preview_label', 'Preview')}
                          aria-label={`Preview invoice ${getInvoiceNumber(tx)}`}
                          className="p-1.5 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-700 transition-colors"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadReceipt(tx)}
                          title={t('download_pdf', 'Download PDF')}
                          aria-label={`Download PDF ${getInvoiceNumber(tx)}`}
                          className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors"
                        >
                          <Download size={13} />
                        </button>
                        {tx.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => setConfirmPayTx(tx)}
                            disabled={payingId === tx.id}
                            className="px-2.5 py-1 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700 disabled:opacity-50 flex items-center gap-1"
                          >
                            <CheckCircle size={12} /> {payingId === tx.id ? 'Saving...' : 'Mark Paid'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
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

      <SettlePaymentModal
        isOpen={!!confirmPayTx}
        transaction={confirmPayTx}
        title="Confirm Ledger Payment"
        isSubmitting={!!payingId}
        onConfirm={handleMarkPaid}
        onCancel={() => setConfirmPayTx(null)}
      />

      {showCreateModal && (
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...createOverlayProps}>
          <div {...createContentProps} className="modal-content max-w-md w-full mx-3 max-h-[90vh] overflow-y-auto focus:outline-none">
            <div className="modal-header">
              <h3 className="modal-title flex items-center gap-2">
                <IndianRupee size={18} className="text-primary-600" />
                Create Credit Entry
              </h3>
              <button type="button" onClick={() => !createSaving && setShowCreateModal(false)} aria-label="Close create credit modal" className="btn-icon">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateCredit} noValidate>
              <div className="modal-body space-y-4">
                <div>
                  <label className="label">Farmer *</label>
                  <select
                    value={creditForm.farmer_id}
                    onChange={(e) => {
                      const next = { ...creditForm, farmer_id: e.target.value };
                      setCreditForm(next);
                      if (creditErrors.farmer_id) validateCreditForm(next);
                    }}
                    className={`input-field ${creditErrors.farmer_id ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    required
                  >
                    <option value="">Select farmer...</option>
                    {farmers.map((f: any) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.phone})
                      </option>
                    ))}
                  </select>
                  <FieldError error={creditErrors.farmer_id} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Direction *</label>
                    <select
                      value={creditForm.direction}
                      onChange={(e) => setCreditForm({ ...creditForm, direction: e.target.value })}
                      className="input-field"
                    >
                      <option value="credit">Credit</option>
                      <option value="debit">Debit</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Amount (₹) *</label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={creditForm.amount}
                      onChange={(e) => {
                        const next = { ...creditForm, amount: e.target.value };
                        setCreditForm(next);
                        if (creditErrors.amount) validateCreditForm(next);
                      }}
                      className={`input-field ${creditErrors.amount ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                      placeholder="e.g. 2500"
                      required
                    />
                    <FieldError error={creditErrors.amount} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Category</label>
                    <select
                      value={creditForm.reference_type}
                      onChange={(e) => setCreditForm({ ...creditForm, reference_type: e.target.value })}
                      className="input-field"
                    >
                      <option value="other">Manual Credit / Other</option>
                      <option value="billing">Billing</option>
                      <option value="grain_sale">Grain Sale</option>
                      <option value="seed_purchase">Seed Purchase</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Status</label>
                    <select
                      value={creditForm.status}
                      onChange={(e) => setCreditForm({ ...creditForm, status: e.target.value })}
                      className="input-field"
                    >
                      <option value="pending">Pending</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="label">Description / Reason</label>
                  <textarea
                    rows={2}
                    value={creditForm.description}
                    onChange={(e) => {
                      const next = { ...creditForm, description: e.target.value };
                      setCreditForm(next);
                      if (creditErrors.description) validateCreditForm(next);
                    }}
                    className={`input-field resize-none ${creditErrors.description ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    placeholder="e.g. Advance credit or adjustment note"
                  />
                  <FieldError error={creditErrors.description} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => !createSaving && setShowCreateModal(false)} disabled={createSaving} className="btn-ghost">
                  Cancel
                </button>
                <button type="submit" disabled={createSaving} className="btn-primary">
                  {createSaving ? 'Creating...' : 'Create Credit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {receiptTx && (
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...receiptOverlayProps}>
          <div {...receiptContentProps} className="modal-content max-w-lg w-full mx-3 max-h-[90vh] overflow-y-auto focus:outline-none">
            <div className="modal-header">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
                  <FileText size={20} className="text-primary-600" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">{t('invoice_receipt')}</h3>
                  <p className="text-xs text-gray-500">{getInvoiceNumber(receiptTx)}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceiptTx(null)}
                aria-label="Close invoice receipt modal"
                className="btn-icon"
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body space-y-4">
              <div className="rounded-xl bg-gray-50 border border-gray-200/80 p-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-gray-500">Payment</span>
                  <div className="flex items-center gap-2">
                    <span className={`font-bold text-base ${receiptTx.direction === 'credit' ? 'text-green-600' : 'text-red-600'}`}>
                      ₹{(Number(receiptTx.amount) || 0).toLocaleString('en-IN')}
                    </span>
                    <span className={`px-2 py-0.5 text-[11px] font-semibold rounded ${receiptTx.direction === 'credit' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {receiptTx.direction === 'credit' ? 'Credit' : 'Debit'}
                    </span>
                    <span className={`px-2 py-0.5 text-[11px] font-semibold rounded capitalize ${receiptTx.status === 'completed' ? 'bg-blue-100 text-blue-700' : receiptTx.status === 'failed' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                      {receiptTx.status}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-gray-200/60">
                  <span className="text-gray-500">Invoice</span>
                  <span className="font-semibold text-gray-900">{getInvoiceNumber(receiptTx)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-gray-500">Date &amp; Time</span>
                  <span className="text-gray-800">
                    {receiptTx.created_at
                      ? new Date(receiptTx.created_at).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '-'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-gray-500">Category</span>
                  <span className="font-medium text-gray-800">{formatCategory(receiptTx.reference_type)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-gray-500">Farmer / Account</span>
                  <span className="font-semibold text-gray-900">{receiptTx.farmer_name || 'Farmer'}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-gray-500">Phone</span>
                  <span className="text-gray-800 tabular-nums">{receiptTx.phone || 'N/A'}</span>
                </div>
                <div className="pt-2 border-t border-gray-200/60">
                  <span className="text-gray-500 block text-xs mb-1">Description</span>
                  <p className="text-gray-800 text-sm whitespace-pre-wrap">{receiptTx.description || '-'}</p>
                </div>
              </div>
            </div>
            <div className="modal-footer flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPreviewInvoiceTx(receiptTx)}
                className="px-3.5 py-2 rounded-xl border border-primary-200 bg-primary-50 text-primary-700 hover:bg-primary-100 text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Eye size={15} /> {t('preview')}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadReceipt(receiptTx)}
                  className="btn-primary text-sm inline-flex items-center gap-1.5"
                >
                  <Download size={15} /> {t('download_receipt')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {previewInvoiceTx && (
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0 z-[60]" {...previewOverlayProps}>
          <div {...previewContentProps} className="modal-content max-w-2xl w-full mx-3 max-h-[92vh] overflow-y-auto focus:outline-none">
            <div className="modal-header">
              <h3 className="font-bold text-gray-900">Invoice Preview — {getInvoiceNumber(previewInvoiceTx)}</h3>
              <button
                type="button"
                onClick={() => setPreviewInvoiceTx(null)}
                aria-label="Close invoice preview"
                className="btn-icon"
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="border border-gray-200 rounded-xl p-6 bg-white space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-green-600 pb-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={BRAND_LOGO_DATA_URI}
                      alt={BRAND_NAME}
                      className="w-14 h-14 rounded-full object-cover object-center border border-green-100"
                    />
                    <span className="text-xl font-bold text-green-700">{BRAND_NAME}</span>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-bold text-gray-800">BILL / RECEIPT</div>
                    <span className={`inline-block mt-1 px-2.5 py-0.5 text-[11px] font-bold uppercase rounded-full ${previewInvoiceTx.status === 'completed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                      {previewInvoiceTx.status}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="bg-gray-50 p-3.5 rounded-lg border border-gray-100 space-y-2">
                    <div>
                      <p className="text-[11px] uppercase text-gray-500">Invoice Number</p>
                      <p className="font-semibold text-gray-900">{getInvoiceNumber(previewInvoiceTx)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase text-gray-500">Date &amp; Time</p>
                      <p className="font-semibold text-gray-900">
                        {previewInvoiceTx.created_at
                          ? new Date(previewInvoiceTx.created_at).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase text-gray-500">Category</p>
                      <p className="font-semibold text-gray-900">{formatCategory(previewInvoiceTx.reference_type)}</p>
                    </div>
                  </div>
                  <div className="bg-gray-50 p-3.5 rounded-lg border border-gray-100 space-y-2">
                    <div>
                      <p className="text-[11px] uppercase text-gray-500">Farmer / Account</p>
                      <p className="font-semibold text-gray-900">{previewInvoiceTx.farmer_name || 'Farmer'}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase text-gray-500">Phone</p>
                      <p className="font-semibold text-gray-900 tabular-nums">{previewInvoiceTx.phone || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase text-gray-500">Direction</p>
                      <p className="font-semibold text-gray-900">{previewInvoiceTx.direction === 'credit' ? 'Credit' : 'Debit'}</p>
                    </div>
                  </div>
                </div>

                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-100 text-gray-600 text-xs uppercase">
                      <tr>
                        <th className="text-left p-3">Description</th>
                        <th className="text-left p-3">Type</th>
                        <th className="text-right p-3">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-t border-gray-200">
                        <td className="p-3 font-medium text-gray-800">{previewInvoiceTx.description || formatCategory(previewInvoiceTx.reference_type)}</td>
                        <td className="p-3 text-gray-700">{previewInvoiceTx.direction === 'credit' ? 'Credit' : 'Debit'}</td>
                        <td className="p-3 text-right font-semibold text-gray-900">₹{(Number(previewInvoiceTx.amount) || 0).toLocaleString('en-IN')}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className={`text-right text-lg font-bold ${previewInvoiceTx.direction === 'credit' ? 'text-green-700' : 'text-red-700'}`}>
                  Total Payment: ₹{(Number(previewInvoiceTx.amount) || 0).toLocaleString('en-IN')}
                </div>

                <div className="text-center text-xs text-gray-500 border-t border-gray-200 pt-4">
                  Thank you for choosing {BRAND_NAME}!<br />
                  This is a system-generated electronic invoice receipt.
                </div>
              </div>
            </div>
            <div className="modal-footer flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setPreviewInvoiceTx(null)} className="btn-ghost">Close</button>
              <button type="button" onClick={() => handlePrintReceipt(previewInvoiceTx)} className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold inline-flex items-center gap-1.5">
                <Printer size={15} /> Print
              </button>
              <button type="button" onClick={() => handleDownloadReceipt(previewInvoiceTx)} className="btn-primary text-sm inline-flex items-center gap-1.5">
                <Download size={15} /> Download Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
