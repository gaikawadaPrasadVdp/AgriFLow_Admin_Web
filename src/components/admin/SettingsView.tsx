'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Settings, Bell, Globe, Shield, FileText, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient } from '@/lib/api/client';
import { useAuth } from '@/context/AuthContext';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
];

export default function SettingsView() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [smsAvailable, setSmsAvailable] = useState(false);
  const [smsLoading, setSmsLoading] = useState(true);
  const [smsSaving, setSmsSaving] = useState(false);
  const [smsError, setSmsError] = useState<string | null>(null);

  const accountHref =
    user?.role === 'super_admin'
      ? '/admin/dashboard/op/profile'
      : '/manager/dashboard/profile';

  useEffect(() => {
    let cancelled = false;
    async function loadPrefs() {
      try {
        const res = (await apiClient.get('/users/me/notification-preferences')) as any;
        const data = res?.data ?? res;
        if (!cancelled && data) {
          setSmsEnabled(Boolean(data.sms_low_stock_alerts_enabled));
          setSmsAvailable(Boolean(data.sms_alerts_available));
          setSmsError(null);
        }
      } catch (err: any) {
        if (!cancelled) {
          setSmsError(err?.message || 'Unable to load SMS alert preferences');
        }
      } finally {
        if (!cancelled) setSmsLoading(false);
      }
    }
    loadPrefs();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleSms = async () => {
    const next = !smsEnabled;
    setSmsSaving(true);
    try {
      const res = (await apiClient.patch('/users/me/notification-preferences', {
        sms_low_stock_alerts_enabled: next,
      })) as any;
      const data = res?.data ?? res;
      setSmsEnabled(Boolean(data?.sms_low_stock_alerts_enabled ?? next));
      setSmsAvailable(Boolean(data?.sms_alerts_available ?? smsAvailable));
      setSmsError(null);
      toast.success(next ? 'Low-stock SMS alerts enabled' : 'Low-stock SMS alerts disabled');
    } catch (err: any) {
      const msg = err?.message || 'Failed to update SMS alert preference';
      setSmsError(msg);
      toast.error(msg);
    } finally {
      setSmsSaving(false);
    }
  };

  const handleLanguageChange = (code: string) => {
    i18n.changeLanguage(code);
    if (typeof window !== 'undefined') {
      localStorage.setItem('agriflow_lang', code);
    }
    toast.success(t('language_preference_updated'));
  };

  return (
    <div className="animate-fade-in max-w-2xl mx-auto space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Settings className="w-6 h-6 text-primary-700" />
            {t('settings', 'Settings')}
          </h1>
          <p className="page-subtitle">{t('settings_subtitle', 'Manage your alerts, language, and account preferences')}</p>
        </div>
      </div>

      {/* Alert Preferences */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Bell className="w-5 h-5 text-primary-700" />
          <h2 className="text-base font-bold text-gray-900">{t('alert_preferences', 'Alert Preferences')}</h2>
        </div>

        <div className="flex items-center justify-between gap-4 pt-2">
          <div>
            <p className="text-sm font-semibold text-gray-800">{t('low_stock_sms_alerts', 'Low-Stock SMS Alerts')}</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {t('low_stock_sms_desc', 'Receive SMS notifications when seed inventory drops below threshold.')}
            </p>
            {!smsLoading && !smsAvailable && (
              <p className="text-xs text-amber-600 mt-1">
                {t('sms_not_configured', 'SMS delivery is currently not configured on the server.')}
              </p>
            )}
            {smsError && <p className="text-xs text-red-600 mt-1">{smsError}</p>}
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={smsEnabled}
            aria-label="Toggle low-stock SMS alerts"
            disabled={smsLoading || smsSaving || (!smsAvailable && !smsEnabled)}
            onClick={handleToggleSms}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed ${
              smsEnabled ? 'bg-primary-600' : 'bg-gray-200'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ${
                smsEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Language Preferences */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Globe className="w-5 h-5 text-primary-700" />
          <h2 className="text-base font-bold text-gray-900">{t('language', 'Language')}</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {LANGUAGES.map((lang) => {
            const active = i18n.language === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleLanguageChange(lang.code)}
                className={`px-4 py-2.5 rounded-xl border text-sm font-semibold text-left transition-colors ${
                  active
                    ? 'border-primary-600 bg-primary-50 text-primary-800'
                    : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                {lang.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Account & Legal */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-100 overflow-hidden">
        <Link
          href={accountHref}
          className="flex items-center justify-between p-4 sm:px-6 hover:bg-gray-50 transition-colors"
        >
          <span className="flex items-center gap-3 text-sm font-semibold text-gray-800">
            <User className="w-4 h-4 text-primary-700" />
            {t('my_account_password', 'My Account & Password')}
          </span>
          <span className="text-xs text-gray-400">{t('open_label', 'Open')}</span>
        </Link>
        <Link
          href="/privacy"
          className="flex items-center justify-between p-4 sm:px-6 hover:bg-gray-50 transition-colors"
        >
          <span className="flex items-center gap-3 text-sm font-semibold text-gray-800">
            <Shield className="w-4 h-4 text-primary-700" />
            {t('privacy_policy', 'Privacy Policy')}
          </span>
          <span className="text-xs text-gray-400">{t('view_label', 'View')}</span>
        </Link>
        <Link
          href="/terms"
          className="flex items-center justify-between p-4 sm:px-6 hover:bg-gray-50 transition-colors"
        >
          <span className="flex items-center gap-3 text-sm font-semibold text-gray-800">
            <FileText className="w-4 h-4 text-primary-700" />
            {t('terms_of_service', 'Terms of Service')}
          </span>
          <span className="text-xs text-gray-400">{t('view_label', 'View')}</span>
        </Link>
      </div>
    </div>
  );
}
