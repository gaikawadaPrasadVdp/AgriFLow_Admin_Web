'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import managerService from '@/services/managerService';
import { useAuth } from '@/context/AuthContext';
import { Search, Check, X, Landmark } from 'lucide-react';
import toast from 'react-hot-toast';
import { TableSkeleton, PaginationBar, SortableTh } from '@/components/ui';
import { usePagination } from '@/hooks/usePagination';

export default function BankRequestsView() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'requested_at', 'desc');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [reviewTarget, setReviewTarget] = useState<{ item: any; approve: boolean } | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const isSuperAdmin = user?.role === 'super_admin';

  const { data, isLoading: loading, isFetching, isError } = useQuery<any>({
    queryKey: ['bank-change-requests', page, pageSize, statusFilter, search, sort, order],
    queryFn: () => managerService.getBankRequestsPaginated({ page, page_size: pageSize, status: statusFilter, search, sort, order }),
    enabled: isSuperAdmin,
    placeholderData: keepPreviousData,
  });
  const requests = data?.items || [];
  const pagination = data?.pagination || { page, page_size: pageSize, total: requests.length, total_pages: 1 };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    if (!reviewTarget.approve && !adminNotes.trim()) {
      return toast.error('Please enter a reason for rejecting this request');
    }
    setSaving(true);
    try {
      await managerService.reviewBankRequest(
        reviewTarget.item.id,
        reviewTarget.approve ? 'approved' : 'rejected',
        adminNotes.trim() || null,
        user?.id
      );
      toast.success(
        reviewTarget.approve
          ? 'Bank change request approved and farmer profile updated!'
          : 'Bank change request rejected.'
      );
      setReviewTarget(null);
      setAdminNotes('');
      queryClient.invalidateQueries({ queryKey: ['bank-change-requests'] });
      queryClient.invalidateQueries({ queryKey: ['admin-farmers'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch (err: any) {
      toast.error(err?.message || t('action_failed'));
    } finally {
      setSaving(false);
    }
  };

  const filtered = requests.filter((r: any) => {
    const matchStatus = statusFilter === 'all' || r.status === statusFilter;
    const q = search.toLowerCase();
    const matchSearch =
      !search ||
      r.farmer_name?.toLowerCase().includes(q) ||
      r.farmer_phone?.includes(search) ||
      r.new_bank_name?.toLowerCase().includes(q) ||
      r.new_ifsc_code?.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const badge = (s: string) =>
    ({ pending: 'badge-yellow', approved: 'badge-green', rejected: 'badge-red' }[s] || 'badge-gray');

  if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600">
        <p className="font-semibold">Failed to load bank change requests.</p>
      </div>
    );
  }

  if (user && !isSuperAdmin) {
    return (
      <div className="animate-fade-in">
        <div className="page-header">
          <h1 className="page-title">{t('bank_requests') || 'Bank Change Requests'}</h1>
        </div>
        <div className="card p-8 text-center text-sm text-gray-500">
          Bank change request review is restricted to Super Admins.
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Landmark className="text-primary-600" size={24} />
            {t('bank_requests', 'Bank Change Requests')}
          </h1>
          <p className="page-subtitle">Review and approve farmer bank account and UPI update requests</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); resetPage(); }}
            placeholder="Search by farmer, bank name, or IFSC..."
            className="input-field pl-10"
          />
        </div>
        <div className="tab-nav mb-0 flex-shrink-0">
          {['all', 'pending', 'approved', 'rejected'].map((s) => (
            <button
              key={s}
              className={`tab-btn capitalize ${statusFilter === s ? 'active' : ''}`}
              onClick={() => { setStatusFilter(s); resetPage(); }}
            >
              {t(s, s)}
            </button>
          ))}
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Farmer</th>
                <SortableTh label="New Bank" column="bank_name" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>Account Number</th>
                <th>IFSC / UPI</th>
                <SortableTh label="Status" column="status" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <SortableTh label="Requested On" column="requested_at" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-0">
                    <TableSkeleton rows={5} />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-400">
                    No bank change requests found.
                  </td>
                </tr>
              ) : (
                filtered.map((r: any) => (
                  <tr key={r.id}>
                    <td>
                      <p className="font-semibold text-gray-800">{r.farmer_name || 'Farmer'}</p>
                      <p className="text-xs text-gray-400">{r.farmer_phone || ''}</p>
                    </td>
                    <td className="font-medium text-gray-800">{r.new_bank_name || '-'}</td>
                    <td className="font-mono text-xs">{r.new_account_number || '-'}</td>
                    <td className="text-xs">
                      <p className="font-semibold text-gray-700">{r.new_ifsc_code || '-'}</p>
                      {r.new_upi_id && <p className="text-gray-400">{r.new_upi_id}</p>}
                    </td>
                    <td>
                      <span className={`badge ${badge(r.status)}`}>{r.status}</span>
                    </td>
                    <td className="text-xs text-gray-500">
                      {r.created_at ? new Date(r.created_at).toLocaleDateString('en-IN') : '-'}
                    </td>
                    <td>
                      {r.status === 'pending' ? (
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => {
                              setAdminNotes('');
                              setReviewTarget({ item: r, approve: true });
                            }}
                            className="p-1.5 rounded-lg bg-green-100 text-green-700 hover:bg-green-200 transition-colors"
                            title="Approve"
                          >
                            <Check size={15} />
                          </button>
                          <button
                            onClick={() => {
                              setAdminNotes('');
                              setReviewTarget({ item: r, approve: false });
                            }}
                            className="p-1.5 rounded-lg bg-red-100 text-red-600 hover:bg-red-200 transition-colors"
                            title="Reject"
                          >
                            <X size={15} />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">{r.admin_notes || 'Reviewed'}</span>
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

      {reviewTarget && (
        <div className="modal-overlay" onClick={() => setReviewTarget(null)}>
          <div className="modal-content max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {reviewTarget.approve ? 'Approve Bank Change' : 'Reject Bank Change'}
              </h3>
              <button onClick={() => setReviewTarget(null)} className="btn-icon">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleReviewSubmit} noValidate>
              <div className="modal-body space-y-4">
                <div className="bg-gray-50 rounded-xl p-3 text-xs space-y-1">
                  <p>
                    <span className="text-gray-500">Farmer:</span>{' '}
                    <strong>{reviewTarget.item.farmer_name}</strong>
                  </p>
                  <p>
                    <span className="text-gray-500">Bank:</span> {reviewTarget.item.new_bank_name} (
                    {reviewTarget.item.new_ifsc_code})
                  </p>
                  <p>
                    <span className="text-gray-500">Account:</span> {reviewTarget.item.new_account_number}
                  </p>
                </div>
                <div>
                  <label className="label">Admin Notes (optional)</label>
                  <textarea
                    rows={3}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder={
                      reviewTarget.approve ? 'Verified passbook / IFSC' : 'Reason for rejection'
                    }
                    className="input-field"
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setReviewTarget(null)} className="btn-ghost">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={reviewTarget.approve ? 'btn-primary' : 'btn-danger'}
                >
                  {saving ? 'Saving...' : reviewTarget.approve ? 'Confirm Approval' : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
