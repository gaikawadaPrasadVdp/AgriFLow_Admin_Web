'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import ledgerService from '@/services/ledgerService';
import { useAuth } from '@/context/AuthContext';
import { Search, IndianRupee, CheckCircle, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import { ListSkeleton, PaginationBar, SortableTh, TableSkeleton, ConfirmDialog } from '@/components/ui';
import { usePagination } from '@/hooks/usePagination';

export default function CreditsAdminView() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin' || user?.role === 'admin';
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [payingId, setPayingId] = useState<string | null>(null);
  const [confirmPayTx, setConfirmPayTx] = useState<any>(null);
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');

  const { data: txResult, isLoading, isFetching, isError, refetch } = useQuery<any>({
    queryKey: ['admin-transactions', page, pageSize, filter, search, sort, order],
    queryFn: () => ledgerService.getTransactionsPaginated({ page, page_size: pageSize, direction: filter, search, sort, order }),
    enabled: isSuperAdmin,
    placeholderData: keepPreviousData,
  });
  const transactions = txResult?.items || [];
  const pagination = txResult?.pagination || { page, page_size: pageSize, total: transactions.length, total_pages: 1 };

  const handleMarkPaid = async () => {
    if (!confirmPayTx) return;
    setPayingId(confirmPayTx.id);
    try {
      await ledgerService.processPayment(confirmPayTx.id, user?.id);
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
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">{t('credits') || 'Credits & Transactions'}</h1>
          <p className="page-subtitle">View all financial transactions recorded via Seed Purchases &amp; Grain Sale payouts.</p>
        </div>
        <div className="w-12 h-12 bg-green-100 rounded-2xl flex items-center justify-center">
          <IndianRupee size={24} className="text-green-600" />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); resetPage(); }}
            placeholder="Search by farmer, phone, invoice, or reason..."
            className="input-field pl-10"
          />
        </div>
        <div className="tab-nav mb-0 flex-shrink-0">
          {['all', 'credit', 'debit'].map(s => (
            <button
              key={s}
              className={`tab-btn capitalize ${filter === s ? 'active' : ''}`}
              onClick={() => { setFilter(s); resetPage(); }}
            >
              {s}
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
              <div key={tx.id} className="p-4 flex flex-col gap-2">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-semibold text-gray-800">{tx.farmer_name}</div>
                    <div className="text-xs text-gray-500">{tx.phone}</div>
                  </div>
                  <div className={`font-bold ${tx.direction === 'credit' ? 'text-green-600' : 'text-red-500'}`}>
                    {tx.direction === 'credit' ? '+' : '-'}₹{(Number(tx.amount) || 0).toLocaleString('en-IN')}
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
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-400">{new Date(tx.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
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
                <SortableTh label="Date" column="created_at" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>Farmer</th>
                <SortableTh label="Amount" column="amount" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <SortableTh label="Type" column="direction" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <SortableTh label="Status" column="status" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>Reason / Description</th>
                <th></th>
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
                  <tr key={tx.id}>
                    <td className="text-sm">{new Date(tx.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                    <td>
                      <div className="font-semibold text-gray-800">{tx.farmer_name}</div>
                      <div className="text-xs text-gray-500">{tx.phone}</div>
                    </td>
                    <td className={`font-bold ${tx.direction === 'credit' ? 'text-green-600' : 'text-red-500'}`}>
                      {tx.direction === 'credit' ? '+' : '-'}₹{(Number(tx.amount) || 0).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span className={`px-2 py-1 text-xs font-semibold rounded ${tx.direction === 'credit' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                        {tx.direction === 'credit' ? 'Credit' : 'Debit'}
                      </span>
                    </td>
                    <td>
                      <span className={`px-2 py-1 text-xs font-semibold rounded ${tx.status === 'completed' ? 'bg-blue-50 text-blue-700' : tx.status === 'failed' ? 'bg-red-50 text-red-700' : 'bg-yellow-50 text-yellow-700'}`}>
                        {tx.status}
                      </span>
                    </td>
                    <td className="text-sm max-w-xs truncate text-gray-700" title={tx.description}>
                      {tx.description || '-'}
                    </td>
                    <td>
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

      <ConfirmDialog
        isOpen={!!confirmPayTx}
        title="Confirm Ledger Payment"
        description="Mark this pending ledger entry as completed? Ensure disbursement has succeeded."
        confirmLabel={`Mark Paid (₹${(Number(confirmPayTx?.amount) || 0).toLocaleString('en-IN')})`}
        variant="primary"
        isLoading={!!payingId}
        previewItems={
          confirmPayTx
            ? [
                { label: 'Farmer', value: confirmPayTx.farmer_name || '-' },
                { label: 'Type', value: confirmPayTx.direction === 'credit' ? 'Credit' : 'Debit' },
                { label: 'Amount', value: `₹${(Number(confirmPayTx.amount) || 0).toLocaleString('en-IN')}` },
              ]
            : undefined
        }
        onConfirm={handleMarkPaid}
        onCancel={() => setConfirmPayTx(null)}
      />
    </div>
  );
}
