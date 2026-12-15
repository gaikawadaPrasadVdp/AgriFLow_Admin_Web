'use client';

import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import adminService from '@/services/adminService';
import { useAuth } from '@/context/AuthContext';
import { Shield, Plus, X, CheckCircle, Search, Edit2, Ban, Play, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import validators, { sanitizeMobileInput } from '@/utils/validators';
import FieldError from '@/components/shared/FieldError';
import { ListSkeleton, PaginationBar, SortableTh, TableSkeleton, ConfirmDialog, Tooltip, useModalDialog } from '@/components/ui';
import { formatLocalizedDate, localizeName, translateStatus } from '@/lib/i18nLabels';
import { usePagination } from '@/hooks/usePagination';

export default function ManageAdminsView() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [search, setSearch] = useState('');
  const [statusTarget, setStatusTarget] = useState<any>(null);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const { page, pageSize, sort, order, setPage, setPageSize, resetPage, toggleSort } = usePagination(20, 'created_at', 'desc');
  const [form, setForm] = useState({ id: null as string | null, name: '', phone: '', email: '', password: '', status: 'active' });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | null>>({});
  const { overlayProps: managerOverlayProps, contentProps: managerContentProps } = useModalDialog(
    showModal,
    () => !saving && setShowModal(false),
    saving
  );

  const validateField = (field: string, value: string) => {
    let error: string | null = null;
    switch (field) {
      case 'name': error = validators.name(value); break;
      case 'phone': error = validators.phone(value); break;
      case 'email': error = validators.email(value); break;
      case 'password':
        if (!form.id && !value) error = 'Password is required';
        else if (value) error = validators.password(value);
        break;
      default: break;
    }
    setFieldErrors(prev => ({ ...prev, [field]: error }));
    return error;
  };

  const updateForm = (field: string, value: string) => {
    setForm(f => ({ ...f, [field]: value }));
    if (fieldErrors[field]) validateField(field, value);
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const clean = sanitizeMobileInput(e.target.value);
    setForm(f => ({ ...f, phone: clean }));
    validateField('phone', clean);
  };

  const handlePhonePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const clean = sanitizeMobileInput(e.clipboardData.getData('text'));
    setForm(f => ({ ...f, phone: clean }));
    validateField('phone', clean);
  };

  const { data: managersResult, isLoading: loading, isFetching, isError, refetch } = useQuery<any>({
    queryKey: ['superadmin-managers', page, pageSize, search, sort, order],
    queryFn: () => adminService.getManagersPaginated({ page, page_size: pageSize, search, sort, order }),
    placeholderData: keepPreviousData,
  });
  const managers = managersResult?.items || [];
  const pagination = managersResult?.pagination || { page, page_size: pageSize, total: managers.length, total_pages: 1 };

  const openAdd = () => { setForm({ id: null, name: '', phone: '', email: '', password: '', status: 'active' }); setFieldErrors({}); setShowModal(true); };
  const openEdit = (m: any) => { setForm({ ...m, password: '' }); setFieldErrors({}); setShowModal(true); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const nameErr = validateField('name', form.name);
    const phoneErr = validateField('phone', form.phone);
    const emailErr = validateField('email', form.email);
    let passErr = null;
    if (!form.id || form.password) passErr = validateField('password', form.password);
    
    if (nameErr || phoneErr || emailErr || passErr) return;
    
    setSaving(true);
    try {
      if (!form.id) {
        const normalizePhone = (p?: string) => String(p || '').replace(/\D/g, '').slice(-10);
        const targetPhone = normalizePhone(form.phone);
        let phoneExists = managers.some((m: any) => normalizePhone(m.phone) === targetPhone);
        if (!phoneExists && targetPhone) {
          const [managerCheck, farmerCheck] = await Promise.all([
            adminService.getManagersPaginated({ search: targetPhone, page: 1, page_size: 20 }).catch(() => ({ items: [] })),
            adminService.getFarmersPaginated({ search: targetPhone, page: 1, page_size: 20 }).catch(() => ({ items: [] })),
          ]);
          phoneExists =
            (managerCheck?.items || []).some((m: any) => normalizePhone(m.phone) === targetPhone) ||
            (farmerCheck?.items || []).some((f: any) => normalizePhone(f.phone) === targetPhone);
        }
        if (phoneExists) {
          setFieldErrors(prev => ({ ...prev, phone: 'This phone number is already registered' }));
          toast.error('Phone number already exists. Please use a different number.');
          return;
        }
      }

      if (form.id) {
        await adminService.updateManager(form.id, { name: form.name, phone: form.phone, email: form.email, status: form.status }, user?.id);
        if (form.password) await adminService.resetManagerPassword(form.id, form.password);
      } else {
        await adminService.createManager(form);
      }
      toast.success(form.id ? 'Manager updated' : 'Manager added');
      setShowModal(false);
      queryClient.invalidateQueries({ queryKey: ['superadmin-managers'] });
    } catch (err: any) {
      const msg = err?.message || 'Save failed';
      if (/already|exist|duplicate|phone|conflict/i.test(msg)) {
        setFieldErrors(prev => ({ ...prev, phone: msg }));
      }
      toast.error(msg);
    }
    finally { setSaving(false); }
  };

  const handleConfirmToggleStatus = async () => {
    if (!statusTarget) return;
    const newStatus = statusTarget.status === 'active' ? 'suspended' : 'active';
    setTogglingStatus(true);
    try {
      await adminService.updateManagerStatus(statusTarget.id, newStatus, user?.id);
      toast.success(`Manager ${newStatus}`);
      setStatusTarget(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-managers'] });
    } catch (err: any) {
      toast.error(err.message || 'Failed to change status');
    } finally {
      setTogglingStatus(false);
    }
  };

  const filtered = managers;

  if (isError) {
    return (
      <div className="glass-card p-8 text-center text-red-600 space-y-3">
        <p className="font-semibold">Failed to load system managers.</p>
        <button type="button" onClick={() => refetch()} className="btn-primary text-sm">Retry</button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="flex justify-between items-end mb-8">
        <div><h1 className="text-3xl font-bold text-gray-900">{t("manage_admins")}</h1><p className="text-gray-500 mt-1">{t("manage_admins_desc")}</p></div>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2"><Plus size={18} />{t("new_manager")}</button>
      </div>

      <div className="relative mb-6">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
        <input value={search} onChange={e => { setSearch(e.target.value); resetPage(); }} placeholder={t("search_managers")} className="input-field pl-11 py-3" />
      </div>

      <div className="glass-card overflow-hidden">
        {/* Mobile cards */}
        <div className="sm:hidden divide-y divide-gray-100">
          {loading
            ? <ListSkeleton rows={4} />
            : filtered.length === 0
              ? (
                <div className="text-center py-10 text-gray-400 text-sm space-y-2">
                  <p>{t('no_managers_found')}</p>
                  {search && (
                    <button type="button" onClick={() => { setSearch(''); resetPage(); }} className="text-xs font-semibold text-primary-600 hover:underline">
                      Clear search
                    </button>
                  )}
                </div>
              )
              : filtered.map((m: any) => (
                <div key={m.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-primary-50 flex items-center justify-center text-primary-600 flex-shrink-0"><Shield size={16} /></div>
                      <div>
                        <p className="font-semibold text-gray-800">{m.name}</p>
                        <p className="text-xs text-gray-500">{m.phone}</p>
                      </div>
                    </div>
                    <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${m.status === 'active' ? 'bg-green-100 text-green-600' : m.status === 'suspended' ? 'bg-orange-100 text-orange-600' : 'bg-red-100 text-red-600'}`}>{translateStatus(t, m.status)}</span>
                  </div>
                  <p className="text-xs text-gray-500">{m.email || '-'}</p>
                  <p className="text-xs text-gray-400">{m.created_at ? formatLocalizedDate(m.created_at, i18n.language) : '-'}</p>
                  <div className="flex gap-2 pt-1">
                    <Tooltip content={m.status === 'active' ? 'Suspend manager access' : 'Activate manager'}>
                      <button
                        type="button"
                        onClick={() => setStatusTarget(m)}
                        aria-label={m.status === 'active' ? `Suspend ${m.name}` : `Activate ${m.name}`}
                        className={`p-2 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${m.status === 'active' ? 'bg-red-50 text-red-500 hover:bg-red-100' : 'bg-green-50 text-green-500 hover:bg-green-100'}`}
                      >
                        {m.status === 'active' ? <Ban size={16} /> : <Play size={16} />}
                      </button>
                    </Tooltip>
                    <Tooltip content="Edit manager">
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        aria-label={`Edit ${m.name}`}
                        className="p-2 bg-gray-100 text-gray-500 hover:text-primary-600 rounded-lg hover:bg-gray-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                      >
                        <Edit2 size={16} />
                      </button>
                    </Tooltip>
                  </div>
                </div>
              ))
          }
        </div>
        {/* Desktop table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50">
                <SortableTh label={t("name")} column="name" currentSort={sort} currentOrder={order} onSort={toggleSort} className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider" />
                <SortableTh label={t("phone")} column="phone" currentSort={sort} currentOrder={order} onSort={toggleSort} className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider" />
                <SortableTh label={t("email")} column="email" currentSort={sort} currentOrder={order} onSort={toggleSort} className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider" />
                <SortableTh label={t("status")} column="status" currentSort={sort} currentOrder={order} onSort={toggleSort} className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider" />
                <SortableTh label={t("created")} column="created_at" currentSort={sort} currentOrder={order} onSort={toggleSort} className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider" />
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">{t("actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? <tr><td colSpan={6} className="p-0"><TableSkeleton rows={5} /></td></tr>
                : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-gray-400">
                      <p>{t("no_managers_found")}</p>
                      {search && (
                        <button type="button" onClick={() => { setSearch(''); resetPage(); }} className="mt-2 text-xs font-semibold text-primary-600 hover:underline">
                          Clear search
                        </button>
                      )}
                    </td>
                  </tr>
                )
                  : filtered.map((m: any) => (
                    <tr key={m.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="p-4 font-semibold text-gray-800 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-primary-50 flex items-center justify-center text-primary-600"><Shield size={14} /></div>
                        {m.name}
                      </td>
                      <td className="p-4 text-gray-600 tabular-nums">{m.phone}</td>
                      <td className="p-4 text-gray-600">{m.email || '-'}</td>
                      <td className="p-4"><span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                        m.status === 'active' ? 'bg-green-100 text-green-600' :
                        m.status === 'suspended' ? 'bg-orange-100 text-orange-600' :
                        'bg-red-100 text-red-600'
                      }`}>{translateStatus(t, m.status)}</span></td>
                      <td className="p-4 text-gray-400 text-sm">{m.created_at ? formatLocalizedDate(m.created_at, i18n.language) : '-'}</td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Tooltip content={m.status === 'active' ? 'Suspend manager' : 'Activate manager'}>
                            <button
                              type="button"
                              onClick={() => setStatusTarget(m)}
                              aria-label={m.status === 'active' ? `Suspend ${m.name}` : `Activate ${m.name}`}
                              className={`p-2 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${m.status === 'active' ? 'bg-red-50 text-red-500 hover:bg-red-100' : 'bg-green-50 text-green-500 hover:bg-green-100'}`}
                            >
                              {m.status === 'active' ? <Ban size={16} /> : <Play size={16} />}
                            </button>
                          </Tooltip>
                          <Tooltip content="Edit manager">
                            <button
                              type="button"
                              onClick={() => openEdit(m)}
                              aria-label={`Edit ${m.name}`}
                              className="p-2 bg-gray-100 text-gray-500 hover:text-primary-600 rounded-lg hover:bg-gray-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                            >
                              <Edit2 size={16} />
                            </button>
                          </Tooltip>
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

      {showModal && (
        <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...managerOverlayProps}>
          <div {...managerContentProps} className="modal-content w-full mx-3 max-h-[90vh] overflow-y-auto focus:outline-none">
            <div className="modal-header">
              <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2"><Shield size={18} className="text-primary-600" />{form.id ? t('edit_manager') : t('new_manager')}</h3>
              <button type="button" onClick={() => !saving && setShowModal(false)} aria-label="Close manager modal" className="btn-icon"><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} className="modal-body space-y-4" noValidate autoComplete="off">
              <div>
                <label className="label">{t("full_name")}</label>
                <input value={form.name} onChange={e => updateForm('name', e.target.value)} onBlur={() => validateField('name', form.name)} className={`input-field ${fieldErrors.name ? 'border-red-400 ring-1 ring-red-200' : ''}`} autoComplete="off" required />
                <FieldError error={fieldErrors.name} />
              </div>
              <div>
                <label className="label" htmlFor="manager-phone">{t("phone_login_id")} *</label>
                <input
                  id="manager-phone"
                  value={form.phone}
                  onChange={handlePhoneChange}
                  onPaste={handlePhonePaste}
                  onBlur={() => validateField('phone', form.phone)}
                  className={`input-field ${fieldErrors.phone ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                  required
                  maxLength={18}
                  inputMode="numeric"
                  autoComplete="off"
                  aria-invalid={!!fieldErrors.phone}
                  aria-describedby={fieldErrors.phone ? 'manager-phone-error' : undefined}
                />
                <FieldError error={fieldErrors.phone} id="manager-phone-error" />
              </div>
              <div>
                <label className="label">{t("email")}</label>
                <input type="email" value={form.email || ''} onChange={e => updateForm('email', e.target.value)} onBlur={() => validateField('email', form.email)} className={`input-field ${fieldErrors.email ? 'border-red-400 ring-1 ring-red-200' : ''}`} placeholder="Optional" autoComplete="off" />
                <FieldError error={fieldErrors.email} />
              </div>
              <div>
                <label className="label">{form.id ? t('reset_password') : t('password') + ' *'}</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={e => updateForm('password', e.target.value)}
                    onBlur={() => validateField('password', form.password)}
                    className={`input-field pr-10 ${fieldErrors.password ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                    placeholder={form.id ? "Leave blank to keep current" : "Required"}
                    autoComplete="new-password"
                    required={!form.id}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(p => !p)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <FieldError error={fieldErrors.password} />
              </div>
              {form.id && (
                <div><label className="label">{t("status")}</label><select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))} className="input-field"><option value="active">{t("active")}</option><option value="suspended">Suspended (Inactive)</option></select></div>
              )}
              {(!form.id) && <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl mt-4"><p className="text-blue-600 text-xs flex items-center gap-1.5">{t('new_manager_password_note')}</p></div>}
              <div className="modal-footer mt-4">
                <button type="submit" disabled={saving || !form.name || !form.phone || (!form.id && !form.password)} className="btn-primary w-full flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                  {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle size={18} />}{saving ? t('saving') : t('save_manager')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDialog
        isOpen={!!statusTarget}
        title={statusTarget?.status === 'active' ? 'Suspend Manager Account' : 'Reactivate Manager Account'}
        description={
          statusTarget?.status === 'active'
            ? 'Suspending this manager will immediately revoke their portal access until reactivated.'
            : 'Reactivating this account restores manager access to the portal.'
        }
        confirmLabel={statusTarget?.status === 'active' ? 'Suspend Manager' : 'Activate Manager'}
        variant={statusTarget?.status === 'active' ? 'danger' : 'primary'}
        isLoading={togglingStatus}
        previewItems={
          statusTarget
            ? [
                { label: 'Name', value: statusTarget.name || '-' },
                { label: 'Mobile', value: statusTarget.phone || '-' },
                { label: 'Email', value: statusTarget.email || '-' },
              ]
            : undefined
        }
        onConfirm={handleConfirmToggleStatus}
        onCancel={() => setStatusTarget(null)}
      />
    </div>
  );
}
