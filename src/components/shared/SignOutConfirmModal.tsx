'use client';

import React from 'react';
import { LogOut, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useModalDialog } from '@/components/ui/Modal';

export interface SignOutConfirmModalProps {
  isOpen: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

export default function SignOutConfirmModal({
  isOpen,
  loading = false,
  onCancel,
  onConfirm,
}: SignOutConfirmModalProps) {
  const { t } = useTranslation();
  const { overlayProps, contentProps } = useModalDialog(isOpen, onCancel, loading);

  if (!isOpen) return null;

  return (
    <div
      {...overlayProps}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signout-confirm-title"
      aria-describedby="signout-confirm-desc"
    >
      <div
        {...contentProps}
        className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-gray-100 overflow-hidden focus:outline-none"
      >
        <div className="p-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 border border-red-100 text-red-600">
            <AlertTriangle size={26} />
          </div>
          <h3
            id="signout-confirm-title"
            className="text-lg font-bold text-gray-900 mb-2"
          >
            {t('sign_out_confirm_title', 'Are you sure you want to sign out?')}
          </h3>
          <p
            id="signout-confirm-desc"
            className="text-sm text-gray-600 leading-relaxed"
          >
            {t(
              'sign_out_confirm_desc',
              'Do you really want to leave AgriFlow? You will be signed out of your current account and redirected to the Login page.'
            )}
          </p>
        </div>
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 px-6 py-4 bg-gray-50 border-t border-gray-100">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="btn-secondary flex-1 sm:flex-none justify-center px-5 py-2.5 text-sm font-semibold"
          >
            {t('cancel', 'Cancel')}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white px-5 py-2.5 text-sm font-semibold shadow-sm transition-colors"
          >
            <LogOut size={16} />
            <span>
              {loading
                ? t('signing_out', 'Signing Out...')
                : t('yes_sign_out', 'Yes, Sign Out')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
