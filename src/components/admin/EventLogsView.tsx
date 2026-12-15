'use client';

import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import { useAuth } from '@/context/AuthContext';
import { Search, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { BRAND_NAME, BRAND_LOGO_DATA_URI } from '@/utils/brandLogo';
import { ListSkeleton, PaginationBar, SortableTh, TableSkeleton } from '@/components/ui';
import { formatLocalizedDateTime, localizeName, translateRole } from '@/lib/i18nLabels';
import { usePagination } from '@/hooks/usePagination';

export default function EventLogsView() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';
  const [search, setSearch] = useState('');
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');

  const { data: logsResult, isLoading: loading, isFetching, isError, refetch } = useQuery<any>({
    queryKey: ['admin-event-logs', page, pageSize, search, sort, order],
    enabled: isSuperAdmin,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await adminService.getAuditLogsPaginated({ page, page_size: pageSize, search, sort, order });
      return {
        items: (res.items || []).map((log: any) => ({
          id: log.id,
          action: log.action,
          entity: log.entity_type ? `${log.entity_type}#${log.entity_id}` : '-',
          timestamp: new Date(log.created_at).getTime() / 1000,
          details: log.details || '-',
          manager: log.actor_name || log.name || 'System',
          role: log.actor_role || log.role || '-',
        })),
        pagination: res.pagination,
      };
    }
  });
  const filtered = logsResult?.items || [];
  const pagination = logsResult?.pagination || { page, page_size: pageSize, total: filtered.length, total_pages: 1 };

  const downloadReport = () => {
    if (filtered.length === 0) {
      toast.error(t('no_logs_found') || 'No event logs to download');
      return;
    }

    const escapeHtml = (v: unknown) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const title = 'System Event Logs';
    const tableHeaders = ['Timestamp', 'Manager', 'Action', 'Entity Affected', 'Details'];
    
    const tableRows = filtered.map((l: any) => {
      const date = new Date(l.timestamp * 1000).toLocaleString('en-IN');
      return `<tr>
        <td>${escapeHtml(date)}</td>
        <td>${escapeHtml(l.manager)}</td>
        <td>${escapeHtml(l.action)}</td>
        <td>${escapeHtml(l.entity)}</td>
        <td>${escapeHtml(l.details)}</td>
      </tr>`;
    }).join('');

    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>${title}</title>
    <style>
        body { font-family: 'Inter', sans-serif; padding: 40px; color: #333; background: #f8fafc; }
        .report-container { background: #fff; padding: 40px; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); max-width: 1000px; margin: auto; }
        .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #16a34a; padding-bottom: 20px; margin-bottom: 30px; }
        .logo { font-size: 20px; font-weight: bold; color: #16a34a; display: flex; align-items: center; gap: 10px; }
        .logo img { width: 36px; height: 36px; border-radius: 8px; object-fit: cover; }
        .report-title { font-size: 24px; font-weight: bold; color: #1f2937; text-transform: uppercase; letter-spacing: 1px; }
        .meta { font-size: 14px; color: #64748b; margin-bottom: 30px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
        th { text-align: left; padding: 12px; background: #f1f5f9; color: #475569; font-size: 13px; text-transform: uppercase; border-radius: 4px; border: 1px solid #e2e8f0; }
        td { padding: 12px; border: 1px solid #e2e8f0; font-size: 14px; color: #1e293b; }
        tr:nth-child(even) { background-color: #f8fafc; }
        .footer { text-align: center; color: #64748b; font-size: 13px; margin-top: 50px; border-top: 1px solid #e2e8f0; padding-top: 20px; }
    </style>
</head>
<body>
    <div class="report-container">
        <div class="header">
            <div class="logo"><img src="${BRAND_LOGO_DATA_URI}" alt="${BRAND_NAME}" />${BRAND_NAME}</div>
            <div class="report-title">${title}</div>
        </div>
        <div class="meta">
            <strong>Generated On:</strong> ${new Date().toLocaleString('en-IN')}<br>
            <strong>Status:</strong> Official Log Export
        </div>
        <table>
            <thead>
                <tr>
                    ${tableHeaders.map(h => `<th>${h}</th>`).join('')}
                </tr>
            </thead>
            <tbody>
                ${tableRows}
            </tbody>
        </table>
        <div class="footer">
            ${BRAND_NAME} Management System &copy; ${new Date().getFullYear()}<br>
            <small>This log export is system generated.</small>
        </div>
    </div>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `EventLogs_${new Date().toISOString().split('T')[0]}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success(t('logs_downloaded') || 'Logs downloaded successfully');
  };

  if (user && !isSuperAdmin) {
    if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600 space-y-3">
        <p className="font-semibold">Failed to load system event logs. Please try again.</p>
        <button type="button" onClick={() => refetch()} className="btn-primary text-sm">Retry</button>
      </div>
    );
  }

  return (
      <div className="animate-fade-in">
        <div className="page-header">
          <h1 className="text-3xl font-bold text-gray-900">{t("event_logs") || "Event Logs"}</h1>
        </div>
        <div className="card p-8 text-center text-sm text-gray-500">
          Audit logs are restricted to Super Admins.
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600 space-y-3">
        <p className="font-semibold">Failed to load system event logs. Please try again.</p>
        <button type="button" onClick={() => refetch()} className="btn-primary text-sm">Retry</button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="flex justify-between items-end mb-8">
        <div><h1 className="text-3xl font-bold text-gray-900">{t("event_logs") || "Event Logs"}</h1><p className="text-gray-500 mt-1">{t("event_logs_desc") || "View all actions and work done by managers"}</p></div>
        <button onClick={downloadReport} className="px-4 py-2 bg-white hover:bg-gray-50 text-gray-700 font-medium rounded-xl flex items-center gap-2 transition-colors border border-gray-200 shadow-sm"><Download size={16} />{t("export_report", "Export Report")}</button>
      </div>

      <div className="flex gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => { setSearch(e.target.value); resetPage(); }} placeholder={t("search_logs_placeholder") || "Search by action or farmer..."} className="input-field pl-11 py-3" />
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        {/* Mobile cards */}
        <div className="sm:hidden divide-y divide-gray-100">
          {loading
            ? <ListSkeleton rows={4} />
            : filtered.length === 0
              ? (
                <div className="text-center py-10 text-gray-400 text-sm space-y-2">
                  <p>{t('no_logs_found') || 'No event logs found'}</p>
                  {search && (
                    <button type="button" onClick={() => { setSearch(''); resetPage(); }} className="text-xs font-semibold text-primary-600 hover:underline">
                      Clear search
                    </button>
                  )}
                </div>
              )
              : filtered.map((l: any) => (
                <div key={l.id} className="p-4 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-gray-800 text-sm">{l.action}</p>
                    <span className="text-xs text-gray-400 whitespace-nowrap">{new Date(l.timestamp * 1000).toLocaleDateString('en-IN')}</span>
                  </div>
                  <p className="text-xs text-primary-600 font-medium">{l.manager} <span className="text-gray-400">· {l.role}</span></p>
                  <p className="text-xs text-gray-500 font-medium">{l.entity}</p>
                  <p className="text-xs text-gray-500 line-clamp-2">{l.details}</p>
                </div>
              ))
          }
        </div>
        {/* Desktop table */}
        <div className="hidden sm:block table-container">
          <table className="data-table">
            <thead>
              <tr>
                <SortableTh label={t("timestamp") || "Timestamp"} column="created_at" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>{t("manager") || "Manager"}</th>
                <SortableTh label={t("action") || "Action"} column="action" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <SortableTh label={t("entity_affected") || "Farmer / Entity"} column="entity_type" currentSort={sort} currentOrder={order} onSort={toggleSort} />
                <th>{t("details") || "Details"}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={5} className="p-0"><TableSkeleton rows={5} /></td></tr>
                : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-10 text-gray-400">
                      <p>{t("no_logs_found") || "No event logs found"}</p>
                      {search && (
                        <button type="button" onClick={() => { setSearch(''); resetPage(); }} className="mt-2 text-xs font-semibold text-primary-600 hover:underline">
                          Clear search
                        </button>
                      )}
                    </td>
                  </tr>
                )
                  : filtered.map((l: any) => (
                    <tr key={l.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="p-4 text-gray-600 text-sm">{formatLocalizedDateTime(l.timestamp * 1000, i18n.language)}</td>
                      <td className="p-4">
                        <p className="font-semibold text-gray-800">{localizeName(l.manager, i18n.language)}</p>
                        {l.role && l.role !== '-' && <p className="text-[11px] uppercase text-gray-400">{translateRole(t, l.role)}</p>}
                      </td>
                      <td className="p-4 font-semibold text-gray-800">{l.action}</td>
                      <td className="p-4 text-gray-600 font-medium">{l.entity}</td>
                      <td className="p-4 text-gray-500 text-sm">{l.details}</td>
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
    </div>
  );
}
