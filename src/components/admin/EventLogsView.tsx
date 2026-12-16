'use client';

import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import { useAuth } from '@/context/AuthContext';
import { Search, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { BRAND_NAME, BRAND_LOGO_DATA_URI } from '@/utils/brandLogo';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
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

    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();

    try {
      doc.addImage(BRAND_LOGO_DATA_URI, 'JPEG', 36, 28, 32, 32);
    } catch {
      // Ignore logo decode failure
    }
    doc.setFontSize(16);
    doc.setTextColor(22, 163, 74);
    doc.text(BRAND_NAME, 76, 44);
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text('System Event Logs', 76, 58);

    doc.setFontSize(9);
    doc.text(`Generated On: ${new Date().toLocaleString('en-IN')}`, pageWidth - 36, 42, { align: 'right' });
    doc.text(`Total Records: ${filtered.length}`, pageWidth - 36, 56, { align: 'right' });

    autoTable(doc, {
      startY: 76,
      head: [['Timestamp', 'Manager', 'Action', 'Entity Affected', 'Details']],
      body: filtered.map((l: any) => [
        new Date(l.timestamp * 1000).toLocaleString('en-IN'),
        l.role && l.role !== '-' ? `${l.manager} (${l.role})` : (l.manager || 'System'),
        l.action || '-',
        l.entity || '-',
        l.details || '-',
      ]),
      styles: { fontSize: 8.5, cellPadding: 5, textColor: [30, 41, 59] },
      headStyles: { fillColor: [22, 163, 74], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 36, right: 36 },
    });

    doc.save(`EventLogs_${new Date().toISOString().split('T')[0]}.pdf`);
    toast.success(t('logs_downloaded') || 'Logs PDF downloaded successfully');
  };

  if (user && !isSuperAdmin) {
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
