'use client';

import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import ledgerService from '@/services/ledgerService';
import adminService from '@/services/adminService';
import { useAuth } from '@/context/AuthContext';
import { FileText, Search, Printer, CheckCircle, IndianRupee, Plus, X, Shield, Eye, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import validators from '@/utils/validators';
import FieldError from '@/components/shared/FieldError';
import { BRAND_NAME, BRAND_LOGO_DATA_URI } from '@/utils/brandLogo';
import { PaginationBar, SortableTh, TableSkeleton, Tooltip, ListSkeleton, useModalDialog } from '@/components/ui';
import { SettlePaymentModal, type SettlePaymentPayload } from '@/components/shared/SettlePaymentModal';
import { formatLocalizedDate, localizeApiValue, localizeName, translateStatus } from '@/lib/i18nLabels';
import { usePagination } from '@/hooks/usePagination';

function extractBillingBreakdown(tx: any) {
  const amount = parseFloat(tx?.amount || 0);
  const desc = String(tx?.description || tx?.reference_type || 'Transaction');
  // Parse e.g. "Seed purchase: abhi-s (1.0 kg)" or "Seed purchase: Cotton, 10 kg @ ₹70/kg"
  const seedMatch = desc.match(/Seed\s+purchase:\s*([^(,@]+?)(?:\s*\(([\d.]+)\s*(kg|qtl)\))?(?:\s*@\s*₹?([\d.]+))?$/i);
  const qtyKg = tx?.quantity_kg != null
    ? parseFloat(tx.quantity_kg)
    : seedMatch?.[2]
      ? (seedMatch[3]?.toLowerCase() === 'qtl' ? parseFloat(seedMatch[2]) * 100 : parseFloat(seedMatch[2]))
      : null;
  const itemName = tx?.seed_name || tx?.grain_type || seedMatch?.[1]?.trim() || desc;
  const ratePerKg = tx?.price_per_kg != null
    ? parseFloat(tx.price_per_kg)
    : seedMatch?.[4]
      ? parseFloat(seedMatch[4])
      : (qtyKg && qtyKg > 0 && amount > 0 ? Number((amount / qtyKg).toFixed(2)) : null);
  const qtyQtl = qtyKg != null ? Number((qtyKg / 100).toFixed(2)) : null;
  const calcLine = qtyKg != null && ratePerKg != null
    ? `${qtyKg} kg × ₹${ratePerKg.toLocaleString('en-IN')}/kg = ₹${amount.toLocaleString('en-IN')}`
    : null;
  return { itemName, desc, qtyKg, qtyQtl, ratePerKg, amount, calcLine };
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function BillingView() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const intlLocale = i18n.language === 'te' ? 'te-IN' : i18n.language === 'hi' ? 'hi-IN' : 'en-IN';
  const isSuperAdmin = user?.role === 'super_admin';
  const canCreateTx = user?.role === 'super_admin' || user?.role === 'manager';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'completed' | 'seed_purchase' | 'grain_sale'>('all');
  const [refFilter, setRefFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [payingId, setPayingId] = useState<string | null>(null);
  const [confirmPayTx, setConfirmPayTx] = useState<any>(null);
  const [previewTx, setPreviewTx] = useState<any>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingTx, setCreatingTx] = useState(false);
  const [txForm, setTxForm] = useState({
    farmer_id: '',
    amount: '',
    direction: 'credit',
    reference_type: 'billing',
    status: 'pending',
    description: '',
  });
  const [txErrors, setTxErrors] = useState<Record<string, string | null>>({});
  const { overlayProps: createOverlayProps, contentProps: createContentProps } = useModalDialog(
    showCreateModal,
    () => { if (!creatingTx) { setShowCreateModal(false); setTxErrors({}); } },
    creatingTx
  );
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');

  const { data: farmersData = [] } = useQuery<any[]>({
    queryKey: ['billing-farmers-select'],
    queryFn: async () => {
      const res: any = await adminService.getFarmers();
      return Array.isArray(res) ? res : (res?.farmers || res?.data || []);
    },
    enabled: isSuperAdmin,
  });

  const { data: txResult, isLoading: txLoading, isFetching, isError, refetch } = useQuery<any>({
    queryKey: ['admin-billing-tx', page, pageSize, activeTab, search, sort, order],
    queryFn: () =>
      ledgerService.getTransactionsPaginated({
        page,
        page_size: pageSize,
        reference_type: activeTab === 'seed_purchase' || activeTab === 'grain_sale' ? activeTab : undefined,
        status: activeTab === 'pending' || activeTab === 'completed' ? activeTab : undefined,
        search,
        sort,
        order,
      }),
    enabled: isSuperAdmin,
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
  });
  const { data: summaryTxResult } = useQuery<any>({
    queryKey: ['admin-billing-summary'],
    queryFn: () => ledgerService.getTransactionsPaginated({ page: 1, page_size: 100, sort: 'created_at', order: 'desc' }),
    enabled: isSuperAdmin,
    refetchOnMount: 'always',
  });
  const transactions = useMemo<any[]>(() => txResult?.items || [], [txResult]);
  const summaryTransactions = useMemo<any[]>(
    () => summaryTxResult?.items || transactions,
    [summaryTxResult, transactions]
  );
  const pagination = txResult?.pagination || { page, page_size: pageSize, total: transactions.length, total_pages: 1 };

  const summary = useMemo(() => {
    const collected = summaryTransactions
      .filter((t) => t.direction === 'debit' && t.status === 'completed')
      .reduce((s, t) => s + (parseFloat(t.amount) || 0), 0);
    const paidOut = summaryTransactions
      .filter((t) => t.direction === 'credit' && t.status === 'completed')
      .reduce((s, t) => s + (parseFloat(t.amount) || 0), 0);
    const pendingCount = summaryTransactions.filter((t) => t.status === 'pending').length;
    return { collected, paidOut, pendingCount };
  }, [summaryTransactions]);

  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const farmerErr = !txForm.farmer_id ? 'Please select a farmer' : null;
    const amountErr = validators.positiveNumber(txForm.amount, null, 'Amount');
    const descErr = txForm.description.length > 1000 ? 'Description must be under 1000 characters' : null;
    setTxErrors({ farmer_id: farmerErr, amount: amountErr, description: descErr });
    if (farmerErr || amountErr || descErr) {
      toast.error(farmerErr || amountErr || descErr || 'Please fix form errors');
      return;
    }
    setCreatingTx(true);
    try {
      await ledgerService.createTransaction({
        farmer_id: txForm.farmer_id,
        amount: parseFloat(txForm.amount),
        direction: txForm.direction,
        reference_type: txForm.reference_type,
        status: txForm.status,
        description: txForm.description.trim() || undefined,
      });
      toast.success(t('transaction_created', 'Transaction logged successfully'));
      setShowCreateModal(false);
      setTxForm({ farmer_id: '', amount: '', direction: 'credit', reference_type: 'billing', status: 'pending', description: '' });
      setTxErrors({});
      queryClient.invalidateQueries({ queryKey: ['admin-billing-tx'] });
      queryClient.invalidateQueries({ queryKey: ['admin-billing-summary'] });
      queryClient.invalidateQueries({ queryKey: ['admin-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast.error(err.message || 'Failed to log transaction');
    } finally {
      setCreatingTx(false);
    }
  };

  const handleMarkPaid = async (payload: SettlePaymentPayload) => {
    if (!confirmPayTx) return;
    setPayingId(confirmPayTx.id);
    try {
      await ledgerService.processPayment(confirmPayTx.id, payload);
      toast.success(t('billing_payment_completed'));
      setConfirmPayTx(null);
      queryClient.invalidateQueries({ queryKey: ['admin-billing-tx'] });
      queryClient.invalidateQueries({ queryKey: ['admin-billing-summary'] });
      queryClient.invalidateQueries({ queryKey: ['admin-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast.error(err.message || t('billing_payment_failed'));
    } finally {
      setPayingId(null);
    }
  };

  const handleDownloadPdf = (tx: any) => {
    try {
      const customerName = tx.farmer_name || tx.description?.split(' - ')?.[1] || 'Farmer';
      const invoiceNumber = String(tx.invoice_number || `INV-${String(tx.id || '').slice(0, 8)}`);
      const b = extractBillingBreakdown(tx);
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
      doc.text('Official Bill / Receipt', 36, 20);

      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text('BILL / RECEIPT', 196, 13, { align: 'right' });
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(invoiceNumber, 196, 20, { align: 'right' });

      doc.setTextColor(31, 41, 55);
      doc.setFontSize(10);
      let y = 38;
      doc.text(`Bill Number: ${invoiceNumber}`, 14, y);
      doc.text(`Customer / Farmer: ${customerName}`, 115, y);
      y += 6;
      doc.text(`Date / Time: ${new Date(tx.created_at || Date.now()).toLocaleString('en-IN')}`, 14, y);
      doc.text(`Status: ${String(tx.status || 'pending').toUpperCase()}`, 115, y);
      y += 6;
      doc.text(`Category: ${(tx.reference_type || 'billing').replace('_', ' ').toUpperCase()}`, 14, y);
      if (tx.farmer_phone) {
        doc.text(`Phone: ${tx.farmer_phone}`, 115, y);
      }

      autoTable(doc, {
        startY: y + 10,
        head: [['Item / Description', 'Qty', 'Rate / kg (INR)', 'Calculation', 'Amount (INR)']],
        body: [[
          b.itemName,
          b.qtyKg != null ? `${b.qtyKg} kg (${b.qtyQtl} Qtl)` : '-',
          b.ratePerKg != null ? `Rs. ${b.ratePerKg.toLocaleString('en-IN')}` : '-',
          b.calcLine || (tx.direction === 'credit' ? 'Payout' : 'Charge'),
          `Rs. ${b.amount.toLocaleString('en-IN')}`,
        ]],
        headStyles: { fillColor: [22, 101, 52], textColor: 255 },
        styles: { fontSize: 9 },
      });

      const finalY = (doc as any).lastAutoTable?.finalY || y + 36;
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(22, 101, 52);
      doc.text(
        `${tx.direction === 'credit' ? 'Total Paid Out' : 'Total Amount'}: Rs. ${b.amount.toLocaleString('en-IN')}`,
        196,
        finalY + 12,
        { align: 'right' }
      );

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(107, 114, 128);
      doc.text(`Thank you for choosing ${BRAND_NAME}! System-generated electronic billing statement.`, 105, finalY + 26, { align: 'center' });

      doc.save(`receipt_${invoiceNumber}.pdf`);
      toast.success('PDF receipt downloaded!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to download PDF');
    }
  };

  const handlePrintInvoice = (tx: any) => {
    const totalRowColor = tx.direction === 'credit' ? '#15803d' : '#b91c1c';
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const customerName = tx.farmer_name || tx.description?.split(' - ')?.[1] || 'Farmer';
    const invoiceNumber = tx.invoice_number || `INV-${String(tx.id || '').slice(0, 8)}`;
    const b = extractBillingBreakdown(tx);

    printWindow.document.write(`
      <html>
        <head>
          <title>Invoice - ${escapeHtml(invoiceNumber)}</title>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 40px; color: #333; max-width: 800px; margin: auto; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #16a34a; padding-bottom: 20px; margin-bottom: 30px; }
            .logo { font-size: 24px; font-weight: bold; color: #16a34a; display: flex; align-items: center; gap: 10px; }
            .logo img { width: 56px; height: 56px; border-radius: 50%; object-fit: cover; object-position: center; }
            .invoice-title { font-size: 28px; font-weight: bold; color: #1f2937; }
            .details-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 40px; }
            .detail-box { background: #f8fafc; padding: 15px; border-radius: 8px; border: 1px solid #f1f5f9; }
            .label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 5px; }
            .value { font-size: 14px; font-weight: 600; color: #0f172a; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            th { text-align: left; padding: 12px; background: #f1f5f9; color: #475569; font-size: 11px; text-transform: uppercase; }
            td { padding: 12px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
            .total-row { text-align: right; font-size: 18px; font-weight: bold; color: ${totalRowColor}; padding-top: 20px; }
            .footer { text-align: center; color: #64748b; font-size: 12px; margin-top: 50px; border-top: 1px solid #e2e8f0; padding-top: 20px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="logo"><img src="${BRAND_LOGO_DATA_URI}" alt="${escapeHtml(BRAND_NAME)}" />${escapeHtml(BRAND_NAME)}</div>
            <div class="invoice-title">BILL / RECEIPT</div>
          </div>

          <div class="details-grid">
            <div class="detail-box">
              <div class="label">Bill Number</div>
              <div class="value">${escapeHtml(invoiceNumber)}</div>
              <div class="label" style="margin-top: 10px;">Date / Time</div>
              <div class="value">${escapeHtml(new Date(tx.created_at || Date.now()).toLocaleString('en-IN'))}</div>
            </div>
            <div class="detail-box">
              <div class="label">Customer / Farmer</div>
              <div class="value">${escapeHtml(customerName)}</div>
              <div className="label" style="margin-top: 10px;">Status</div>
              <div class="value">${escapeHtml((tx.status || 'pending').toUpperCase())}</div>
              ${tx.transaction_id ? `<div class="label" style="margin-top: 10px;">Payment Reference</div><div class="value">${escapeHtml(tx.transaction_id)}</div>` : ''}
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Item / Description</th>
                <th>Qty</th>
                <th>Rate / kg</th>
                <th>Calculation</th>
                <th style="text-align: right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>${escapeHtml(b.itemName)}</strong><br><small style="color:#64748b">${escapeHtml(b.desc)}</small></td>
                <td>${b.qtyKg != null ? `${b.qtyKg} kg (${b.qtyQtl} Qtl)` : '-'}</td>
                <td>${b.ratePerKg != null ? `₹${b.ratePerKg.toLocaleString('en-IN')}` : '-'}</td>
                <td>${escapeHtml(b.calcLine || (tx.direction === 'credit' ? 'Payout' : 'Charge'))}</td>
                <td style="text-align: right; font-weight: 600;">₹${b.amount.toLocaleString('en-IN')}</td>
              </tr>
            </tbody>
          </table>

          <div class="total-row">
            ${tx.direction === 'credit' ? 'Total Paid Out' : 'Total Amount'}: ₹${b.amount.toLocaleString('en-IN')}
          </div>

          <div class="footer">
            Thank you for choosing ${escapeHtml(BRAND_NAME)}!<br>
            <small>This is a system-generated electronic billing statement.</small>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  const filteredTx = transactions.filter((t: any) => {
    const matchType =
      activeTab === 'all' ||
      ((activeTab === 'pending' || activeTab === 'completed')
        ? t.status === activeTab
        : t.reference_type === activeTab);
    const name = t.farmer_name || t.description || '';
    const q = search.toLowerCase();
    const matchSearch =
      !search ||
      name.toLowerCase().includes(q) ||
      t.phone?.includes(search) ||
      t.description?.toLowerCase().includes(q) ||
      t.transaction_id?.toLowerCase().includes(q) ||
      t.invoice_number?.toLowerCase().includes(q);
    return matchType && matchSearch;
  });

  if (user && !isSuperAdmin) {
    return (
      <div className="glass-card p-10 text-center space-y-2 text-gray-500">
        <Shield size={32} className="mx-auto text-gray-300" />
        <p className="font-semibold text-gray-700">Restricted to Super Admins</p>
        <p className="text-xs text-gray-400">Billing &amp; invoice administration requires a Super Admin account.</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600 space-y-3">
        <p className="font-semibold">Failed to load billing records and invoices.</p>
        <button type="button" onClick={() => refetch()} className="btn-primary text-sm">Retry</button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('billing_invoices')}</h1>
          <p className="page-subtitle">{t('billing_subtitle')}</p>
        </div>
        {canCreateTx && (
          <button
            type="button"
            onClick={() => { setTxErrors({}); setShowCreateModal(true); }}
            className="btn-primary flex items-center gap-2"
          >
            <Plus size={16} /> {t('log_transaction', 'Log Transaction')}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="glass-card p-5 flex items-center justify-between border-l-4 border-l-blue-500">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase">{t('seed_receipts')}</p>
            <p className="text-2xl font-bold text-gray-800 mt-1 tabular-nums">₹{summary.collected.toLocaleString('en-IN')}</p>
          </div>
          <IndianRupee size={22} className="text-blue-500" />
        </div>
        <div className="glass-card p-5 flex items-center justify-between border-l-4 border-l-green-500">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase">{t('farmer_payouts')}</p>
            <p className="text-2xl font-bold text-gray-800 mt-1 tabular-nums">₹{summary.paidOut.toLocaleString('en-IN')}</p>
          </div>
          <FileText size={22} className="text-green-500" />
        </div>
        <div className="glass-card p-5 flex items-center justify-between border-l-4 border-l-amber-500">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase">{t('pending_settlement')}</p>
            <p className="text-2xl font-bold text-gray-800 mt-1 tabular-nums">{summary.pendingCount}</p>
          </div>
          <CheckCircle size={22} className="text-amber-500" />
        </div>
      </div>

      <div className="glass-card p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
          <div className="tab-nav mb-0 flex-shrink-0 overflow-x-auto max-w-full whitespace-nowrap">
            {[
              { id: 'all', label: t('all') },
              { id: 'pending', label: t('pending') },
              { id: 'completed', label: t('completed') },
              { id: 'seed_purchase', label: t('seed_purchases') },
              { id: 'grain_sale', label: t('grain_sales') },
            ].map(tab => (
              <button
                type="button"
                key={tab.id}
                onClick={() => { setActiveTab(tab.id as any); resetPage(); }}
                className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs">
              <label htmlFor="billing-from-date" className="text-gray-500 font-medium">From</label>
              <input
                id="billing-from-date"
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(e) => { setFromDate(e.target.value); resetPage(); }}
                className="input-field py-1.5 px-2 text-xs w-auto"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <label htmlFor="billing-to-date" className="text-gray-500 font-medium">To</label>
              <input
                id="billing-to-date"
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => { setToDate(e.target.value); resetPage(); }}
                className="input-field py-1.5 px-2 text-xs w-auto"
              />
            </div>
            {(fromDate || toDate || refFilter !== 'all' || search) && (
              <button
                type="button"
                onClick={() => { setFromDate(''); setToDate(''); setRefFilter('all'); setSearch(''); resetPage(); }}
                className="text-xs font-semibold text-primary-600 hover:underline px-1.5"
              >
                Reset
              </button>
            )}
            <div className="relative w-full sm:w-56">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={e => { setSearch(e.target.value); resetPage(); }}
                placeholder={t('search_billing_placeholder', 'Search by farmer or invoice...')}
                className="input-field pl-8 py-1.5 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Mobile cards */}
        <div className="sm:hidden divide-y divide-gray-100">
          {txLoading ? (
            <ListSkeleton rows={4} />
          ) : filteredTx.length === 0 ? (
            <div className="text-center py-8 text-gray-400 text-sm space-y-2">
              <p>{t('no_billing_transactions', 'No billing transactions found.')}</p>
              {(search || activeTab !== 'all') && (
                <button
                  type="button"
                  onClick={() => { setSearch(''); setActiveTab('all'); resetPage(); }}
                  className="text-xs font-semibold text-primary-600 hover:underline"
                >
                  {t('clear_filters', 'Clear filters')}
                </button>
              )}
            </div>
          ) : (
            filteredTx.map((tx: any) => {
              const custName = tx.farmer_name || tx.description?.split(' - ')?.[1]?.split(' (')?.[0] || 'Farmer';
              const inv = tx.invoice_number || `INV-${String(tx.id || '').slice(0, 8)}`;
              return (
                <div key={tx.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-gray-800 text-xs font-mono">{inv}</p>
                      <p className="font-medium text-gray-700 text-sm">{custName}</p>
                    </div>
                    <span className={`badge ${tx.status === 'completed' ? 'badge-green' : tx.status === 'failed' ? 'badge-red' : 'badge-yellow'}`}>
                      {translateStatus(t, tx.status)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span className="capitalize">{(tx.reference_type || 'ledger').replace('_', ' ')} · {new Date(tx.created_at).toLocaleDateString(intlLocale)}</span>
                    <span className={`font-bold text-sm tabular-nums ${tx.direction === 'credit' ? 'text-green-600' : 'text-red-500'}`}>
                      {tx.direction === 'credit' ? '+' : '-'} ₹{parseFloat(tx.amount || 0).toLocaleString(intlLocale)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPreviewTx(tx)}
                      className="px-3 py-1.5 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-700 text-xs font-medium flex items-center gap-1.5"
                    >
                      <Eye size={13} /> Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(tx)}
                      className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-medium flex items-center gap-1.5"
                    >
                      <Download size={13} /> Download
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrintInvoice(tx)}
                      className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-primary-50 text-gray-700 text-xs font-medium flex items-center gap-1.5"
                    >
                      <Printer size={13} /> {t('billing_print_invoice')}
                    </button>
                    {isSuperAdmin && tx.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => setConfirmPayTx(tx)}
                        disabled={payingId === tx.id}
                        className="px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700 disabled:opacity-50"
                      >
                        {t('billing_mark_paid')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden sm:block table-container max-h-[550px] overflow-y-auto">
          <table className="data-table text-xs">
            <thead>
              <tr>
                <SortableTh label={t('invoice', 'Invoice #')} column="created_at" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>{t('farmer_label', 'Farmer')}</th>
                <SortableTh label={t('type_label', 'Type')} column="reference_type" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <SortableTh label={t('amount_label', 'Amount')} column="amount" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <SortableTh label={t('status_label', 'Status')} column="status" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>{t('actions_label', 'Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {txLoading ? (
                <tr>
                  <td colSpan={6} className="p-0">
                    <TableSkeleton rows={5} />
                  </td>
                </tr>
              ) : filteredTx.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-400">
                    <p>No billing transactions found.</p>
                    {(search || activeTab !== 'all') && (
                      <button
                        type="button"
                        onClick={() => { setSearch(''); setActiveTab('all'); resetPage(); }}
                        className="mt-2 text-xs font-semibold text-primary-600 hover:underline"
                      >
                        Clear filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredTx.map((tx: any) => {
                  const custName = tx.farmer_name || tx.description?.split(' - ')?.[1]?.split(' (')?.[0] || 'Farmer';
                  const inv = tx.invoice_number || `INV-${String(tx.id || '').slice(0, 8)}`;
                  return (
                    <tr key={tx.id}>
                      <td className="font-bold text-gray-800">{inv}</td>
                      <td>
                        <p className="font-medium text-gray-700">{localizeName(custName, i18n.language)}</p>
                        <p className="text-[10px] text-gray-400">{formatLocalizedDate(tx.created_at, i18n.language)}</p>
                      </td>
                      <td className="capitalize text-gray-600">{localizeApiValue(t, (tx.reference_type || 'ledger').replace('_', ' '), i18n.language)}</td>
                      <td className={`font-semibold tabular-nums ${tx.direction === 'credit' ? 'text-green-600' : 'text-red-500'}`}>
                        {tx.direction === 'credit' ? '+' : '-'} ₹{parseFloat(tx.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td>
                        <span className={`badge ${tx.status === 'completed' ? 'badge-green' : tx.status === 'failed' ? 'badge-red' : 'badge-yellow'}`}>
                          {translateStatus(t, tx.status)}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <Tooltip content="Preview bill">
                            <button
                              type="button"
                              onClick={() => setPreviewTx(tx)}
                              aria-label={`Preview invoice ${inv}`}
                              className="p-1.5 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-700 transition-all"
                            >
                              <Eye size={13} />
                            </button>
                          </Tooltip>
                          <Tooltip content="Download PDF receipt">
                            <button
                              type="button"
                              onClick={() => handleDownloadPdf(tx)}
                              aria-label={`Download PDF ${inv}`}
                              className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 transition-all"
                            >
                              <Download size={13} />
                            </button>
                          </Tooltip>
                          <Tooltip content="Print invoice">
                            <button
                              type="button"
                              onClick={() => handlePrintInvoice(tx)}
                              aria-label={`Print invoice ${inv}`}
                              className="p-1.5 rounded-lg bg-gray-100 hover:bg-primary-50 text-gray-500 hover:text-primary-600 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                            >
                              <Printer size={13} />
                            </button>
                          </Tooltip>
                          {isSuperAdmin && tx.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => setConfirmPayTx(tx)}
                              disabled={payingId === tx.id}
                              className="px-2 py-1 rounded-lg bg-green-600 text-white text-[11px] font-semibold hover:bg-green-700 disabled:opacity-50"
                            >
                              {payingId === tx.id ? '...' : 'Mark Paid'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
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

      {showCreateModal && (
        <div className="modal-overlay" {...createOverlayProps}>
          <div {...createContentProps} className="modal-content focus:outline-none">
            <div className="modal-header">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center"><IndianRupee size={20} className="text-primary-600" /></div>
                <div>
                  <h3 className="font-bold text-gray-800">Log Transaction</h3>
                  <p className="text-xs text-gray-500">Record a direct billing receipt or farmer payout</p>
                </div>
              </div>
              <button type="button" onClick={() => { setShowCreateModal(false); setTxErrors({}); }} aria-label="Close log transaction modal" className="btn-icon"><X size={18} /></button>
            </div>
            <form id="log-tx-form" onSubmit={handleCreateTransaction} noValidate className="modal-body space-y-4">
              <div>
                <label className="label">Farmer *</label>
                <select
                  value={txForm.farmer_id}
                  onChange={e => { setTxForm(f => ({ ...f, farmer_id: e.target.value })); setTxErrors(prev => ({ ...prev, farmer_id: null })); }}
                  className={`input-field ${txErrors.farmer_id ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                  required
                >
                  <option value="">Select a farmer...</option>
                  {farmersData.map((f: any) => (
                    <option key={f.id} value={f.id}>{f.name} ({f.phone})</option>
                  ))}
                </select>
                <FieldError error={txErrors.farmer_id} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Direction *</label>
                  <select
                    value={txForm.direction}
                    onChange={e => setTxForm(f => ({ ...f, direction: e.target.value }))}
                    className="input-field"
                  >
                    <option value="credit">Credit (Payout to Farmer)</option>
                    <option value="debit">Debit (Receipt from Farmer)</option>
                  </select>
                </div>
                <div>
                  <label className="label">Reference Type *</label>
                  <select
                    value={txForm.reference_type}
                    onChange={e => setTxForm(f => ({ ...f, reference_type: e.target.value }))}
                    className="input-field"
                  >
                    <option value="billing">Billing</option>
                    <option value="seed_purchase">Seed Purchase</option>
                    <option value="grain_sale">Grain Sale</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Amount (₹) *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={txForm.amount}
                    onChange={e => { setTxForm(f => ({ ...f, amount: e.target.value })); setTxErrors(prev => ({ ...prev, amount: null })); }}
                    onBlur={() => setTxErrors(prev => ({ ...prev, amount: validators.positiveNumber(txForm.amount, null, 'Amount') }))}
                    className={`input-field ${txErrors.amount ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    placeholder="e.g. 2500"
                    required
                  />
                  <FieldError error={txErrors.amount} />
                </div>
                <div>
                  <label className="label">Status</label>
                  <select
                    value={txForm.status}
                    onChange={e => setTxForm(f => ({ ...f, status: e.target.value }))}
                    className="input-field"
                  >
                    <option value="pending">Pending</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Description (Optional)</label>
                <textarea
                  rows={2}
                  value={txForm.description}
                  onChange={e => { setTxForm(f => ({ ...f, description: e.target.value })); setTxErrors(prev => ({ ...prev, description: null })); }}
                  className={`input-field ${txErrors.description ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                  placeholder="Optional invoice or payment note..."
                />
                <FieldError error={txErrors.description} />
              </div>
            </form>
            <div className="modal-footer">
              <button type="button" onClick={() => { setShowCreateModal(false); setTxErrors({}); }} className="btn-ghost">Cancel</button>
              <button type="submit" form="log-tx-form" disabled={creatingTx} className="btn-primary flex items-center gap-2">
                {creatingTx ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle size={16} />}
                {creatingTx ? 'Saving...' : 'Log Transaction'}
              </button>
            </div>
          </div>
        </div>
      )}

      {previewTx && (() => {
        const inv = previewTx.invoice_number || `INV-${String(previewTx.id || '').slice(0, 8)}`;
        const custName = previewTx.farmer_name || previewTx.description?.split(' - ')?.[1] || 'Farmer';
        const b = extractBillingBreakdown(previewTx);
        return (
          <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" onClick={() => setPreviewTx(null)}>
            <div className="modal-content max-w-xl w-full mx-3 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <div className="flex items-center gap-3">
                  <img src={BRAND_LOGO_DATA_URI} alt={BRAND_NAME} className="w-9 h-9 rounded-full object-cover" />
                  <div>
                    <h3 className="modal-title">Bill / Receipt Preview</h3>
                    <p className="text-xs text-gray-500">{inv}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setPreviewTx(null)} aria-label="Close bill preview" className="btn-icon">
                  <X size={18} />
                </button>
              </div>
              <div className="modal-body space-y-4">
                <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3.5 rounded-xl text-xs">
                  <div>
                    <p className="text-gray-400 uppercase font-bold">Bill Number</p>
                    <p className="font-semibold text-gray-800 mt-0.5">{inv}</p>
                  </div>
                  <div>
                    <p className="text-gray-400 uppercase font-bold">Customer / Farmer</p>
                    <p className="font-semibold text-gray-800 mt-0.5">{custName}</p>
                  </div>
                  <div>
                    <p className="text-gray-400 uppercase font-bold">Date / Time</p>
                    <p className="font-semibold text-gray-800 mt-0.5">{new Date(previewTx.created_at || Date.now()).toLocaleString(intlLocale)}</p>
                  </div>
                  <div>
                    <p className="text-gray-400 uppercase font-bold">Status</p>
                    <p className="font-semibold text-gray-800 uppercase mt-0.5">{previewTx.status || 'pending'}</p>
                  </div>
                </div>

                <div className="border border-gray-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 text-gray-500 uppercase">
                      <tr>
                        <th className="p-3">Item / Description</th>
                        <th className="p-3">Qty</th>
                        <th className="p-3">Rate / kg</th>
                        <th className="p-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      <tr>
                        <td className="p-3">
                          <p className="font-semibold text-gray-800">{b.itemName}</p>
                          <p className="text-[11px] text-gray-400">{b.desc}</p>
                        </td>
                        <td className="p-3">{b.qtyKg != null ? `${b.qtyKg} kg (${b.qtyQtl} Qtl)` : '-'}</td>
                        <td className="p-3">{b.ratePerKg != null ? `₹${b.ratePerKg.toLocaleString('en-IN')}` : '-'}</td>
                        <td className="p-3 text-right font-bold text-gray-900">₹{b.amount.toLocaleString('en-IN')}</td>
                      </tr>
                    </tbody>
                  </table>
                  {b.calcLine && (
                    <div className="px-3 py-2 bg-emerald-50/70 border-t border-emerald-100 text-xs text-emerald-800 font-medium">
                      Calculation: {b.calcLine}
                    </div>
                  )}
                </div>

                <div className="text-right text-lg font-bold text-primary-700">
                  {previewTx.direction === 'credit' ? 'Total Paid Out' : 'Total Amount'}: ₹{b.amount.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setPreviewTx(null)} className="btn-ghost">Close</button>
                <button type="button" onClick={() => handlePrintInvoice(previewTx)} className="btn-secondary flex items-center gap-1.5">
                  <Printer size={14} /> Print
                </button>
                <button type="button" onClick={() => handleDownloadPdf(previewTx)} className="btn-primary flex items-center gap-1.5">
                  <Download size={14} /> Download PDF
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <SettlePaymentModal
        isOpen={!!confirmPayTx}
        transaction={confirmPayTx}
        title="Settle Payment"
        isSubmitting={!!payingId}
        onConfirm={handleMarkPaid}
        onCancel={() => setConfirmPayTx(null)}
      />
    </div>
  );
}
