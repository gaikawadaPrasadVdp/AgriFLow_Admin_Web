'use client';

import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import managerService from '@/services/managerService';
import { useAuth } from '@/context/AuthContext';
import { Search, Check, X, Landmark, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import { TableSkeleton, PaginationBar, SortableTh, Tooltip, useModalDialog } from '@/components/ui';
import { formatLocalizedDate, translateStatus } from '@/lib/i18nLabels';
import { usePagination } from '@/hooks/usePagination';
import { useNotificationFocus } from '@/hooks/useNotificationFocus';

export default function BankRequestsView() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'requested_at', 'desc');
  const { focusId, clearFocus } = useNotificationFocus();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [reviewTarget, setReviewTarget] = useState<{ item: any; approve: boolean } | null>(null);
  const [revealedDetails, setRevealedDetails] = useState<{ farmerName: string; data: any } | null>(null);
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const isSuperAdmin = user?.role === 'super_admin';

  const { overlayProps: reviewOverlayProps, contentProps: reviewContentProps } = useModalDialog(
    !!reviewTarget,
    () => !saving && setReviewTarget(null),
    saving
  );
  const { overlayProps: revealOverlayProps, contentProps: revealContentProps } = useModalDialog(
    !!revealedDetails,
    () => setRevealedDetails(null)
  );

  const { data, isLoading: loading, isFetching, isError, refetch } = useQuery<any>({
    queryKey: ['bank-change-requests', page, pageSize, statusFilter, search, sort, order],
    queryFn: () => managerService.getBankRequestsPaginated({ page, page_size: pageSize, status: statusFilter, search, sort, order }),
    enabled: isSuperAdmin,
    placeholderData: keepPreviousData,
  });
  const rawRequests = useMemo(() => data?.items || [], [data]);
  const requests = useMemo(() => {
    if (!focusId) return rawRequests;
    const exact = rawRequests.filter((r: any) => String(r.id) === String(focusId));
    return exact.length > 0 ? exact : rawRequests;
  }, [rawRequests, focusId]);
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

  const filtered = requests;

  const badge = (s: string) =>
    ({ pending: 'badge-yellow', approved: 'badge-green', rejected: 'badge-red' }[s] || 'badge-gray');

  if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600 space-y-3">
        <p className="font-semibold">Failed to load bank change requests.</p>
        <button type="button" onClick={() => refetch()} className="btn-primary text-sm">Retry</button>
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
            placeholder={t('search_bank_requests_placeholder', 'Search by farmer, bank name, or IFSC...')}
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
              {translateStatus(t, s)}
            </button>
          ))}
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('farmer', 'Farmer')}</th>
                <SortableTh label={t('new_bank', 'New Bank')} column="bank_name" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>{t('account_number', 'Account Number')}</th>
                <th>{t('ifsc_upi', 'IFSC / UPI')}</th>
                <SortableTh label={t('status', 'Status')} column="status" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <SortableTh label={t('requested_on', 'Requested On')} column="requested_at" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>{t('actions', 'Actions')}</th>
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
                    <p>No bank change requests found.</p>
                    {(search || statusFilter !== 'all') && (
                      <button type="button" onClick={() => { setSearch(''); setStatusFilter('all'); resetPage(); }} className="mt-2 text-xs font-semibold text-primary-600 hover:underline">
                        Clear filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filtered.map((r: any) => (
                  <tr key={r.id}>
                    <td>
                      <p className="font-semibold text-gray-800">{r.farmer_name || 'Farmer'}</p>
                      <p className="text-xs text-gray-400">{r.farmer_phone || ''}</p>
                    </td>
                    <td className="font-medium text-gray-800">{r.bank_name || r.new_bank_name || '-'}</td>
                    <td className="font-mono text-xs">
                      <div className="flex items-center gap-2">
                        <span>{r.account_number || r.new_account_number || '-'}</span>
                        {isSuperAdmin && r.farmer_id && (
                          <Tooltip content="Reveal current verified bank details (audited)" position="top">
                            <button
                              type="button"
                              disabled={revealingId === r.id}
                              onClick={async () => {
                                setRevealingId(r.id);
                                try {
                                  const details = await managerService.revealFarmerBankDetails(r.farmer_id);
                                  setRevealedDetails({ farmerName: r.farmer_name || 'Farmer', data: details });
                                } catch (err: any) {
                                  toast.error(err?.message || 'Failed to reveal bank details');
                                } finally {
                                  setRevealingId(null);
                                }
                              }}
                              aria-label={`Reveal bank details for ${r.farmer_name || 'farmer'}`}
                              className="p-1 rounded bg-gray-100 text-gray-600 hover:bg-primary-50 hover:text-primary-700 disabled:opacity-50"
                            >
                              <Eye size={13} />
                            </button>
                          </Tooltip>
                        )}
                      </div>
                    </td>
                    <td className="text-xs">
                      <p className="font-semibold text-gray-700">{r.ifsc_code || r.new_ifsc_code || '-'}</p>
                      {(r.upi_id || r.new_upi_id) && <p className="text-gray-400">{r.upi_id || r.new_upi_id}</p>}
                    </td>
                    <td>
                      <span className={`badge ${badge(r.status)}`}>{translateStatus(t, r.status)}</span>
                    </td>
                    <td className="text-xs text-gray-500">
                      {(r.requested_at || r.created_at)
                        ? formatLocalizedDate(r.requested_at || r.created_at, i18n.language)
                        : '-'}
                    </td>
                    <td>
                      {r.status === 'pending' ? (
                        <div className="flex gap-1.5">
                          <Tooltip content="Approve bank update" position="top">
                            <button
                              type="button"
                              onClick={() => {
                                setAdminNotes('');
                                setReviewTarget({ item: r, approve: true });
                              }}
                              aria-label={`Approve ${r.farmer_name || 'farmer'} bank update`}
                              className="p-1.5 rounded-lg bg-green-100 text-green-700 hover:bg-green-200 transition-colors"
                            >
                              <Check size={15} />
                            </button>
                          </Tooltip>
                          <Tooltip content="Reject bank update" position="top">
                            <button
                              type="button"
                              onClick={() => {
                                setAdminNotes('');
                                setReviewTarget({ item: r, approve: false });
                              }}
                              aria-label={`Reject ${r.farmer_name || 'farmer'} bank update`}
                              className="p-1.5 rounded-lg bg-red-100 text-red-600 hover:bg-red-200 transition-colors"
                            >
                              <X size={15} />
                            </button>
                          </Tooltip>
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
        <div className="modal-overlay" {...reviewOverlayProps}>
          <div {...reviewContentProps} className="modal-content max-w-md focus:outline-none">
            <div className="modal-header">
              <h3 className="modal-title">
                {reviewTarget.approve ? 'Approve Bank Change' : 'Reject Bank Change'}
              </h3>
              <button type="button" onClick={() => setReviewTarget(null)} aria-label="Close review modal" className="btn-icon">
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
                    <span className="text-gray-500">Bank:</span> {reviewTarget.item.bank_name || reviewTarget.item.new_bank_name || '-'} (
                    {reviewTarget.item.ifsc_code || reviewTarget.item.new_ifsc_code || '-'})
                  </p>
                  <p>
                    <span className="text-gray-500">Account:</span> {reviewTarget.item.account_number || reviewTarget.item.new_account_number || '-'}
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

      {revealedDetails && (
        <div className="modal-overlay" {...revealOverlayProps}>
          <div {...revealContentProps} className="modal-content max-w-md focus:outline-none">
            <div className="modal-header">
              <h3 className="modal-title">Verified Bank Details (Audited)</h3>
              <button type="button" onClick={() => setRevealedDetails(null)} aria-label="Close bank details" className="btn-icon">
                <X size={18} />
              </button>
            </div>
            <div className="modal-body space-y-2 text-sm">
              <p><span className="text-gray-500">Farmer:</span> <strong>{revealedDetails.farmerName}</strong></p>
              <p><span className="text-gray-500">Bank Name:</span> {revealedDetails.data?.bank_name || '-'}</p>
              <p><span className="text-gray-500">Account Number:</span> <span className="font-mono font-semibold">{revealedDetails.data?.account_number || '-'}</span></p>
              <p><span className="text-gray-500">IFSC Code:</span> <span className="font-mono">{revealedDetails.data?.ifsc_code || '-'}</span></p>
              <p><span className="text-gray-500">UPI ID:</span> {revealedDetails.data?.upi_id || '-'}</p>
              <p className="text-xs text-amber-700 bg-amber-50 p-2 rounded-lg mt-2">
                This reveal action has been recorded in the security audit log.
              </p>
            </div>
            <div className="modal-footer">
              <button type="button" onClick={() => setRevealedDetails(null)} className="btn-primary">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
