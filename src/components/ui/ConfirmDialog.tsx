'use client';

import React, { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle, X } from 'lucide-react';
import { useModalDialog } from './Modal';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  previewItems?: { label: string; value: string }[];
  isLoading?: boolean;
  children?: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Poka-Yoke + Feedforward confirmation dialog.
 * Always names the specific action on the primary button and locks scroll / supports Escape.
 */
export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  variant = 'danger',
  previewItems,
  isLoading = false,
  children,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const confirmBtnRef = useRef<HTMLButtonElement>(null);
  const { overlayProps, contentProps } = useModalDialog(isOpen, () => {
    if (!isLoading) onCancel();
  }, isLoading);

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = setTimeout(() => confirmBtnRef.current?.focus(), 60);
    return () => clearTimeout(focusTimer);
  }, [isOpen]);

  if (!isOpen) return null;

  const iconBg =
    variant === 'danger'
      ? 'bg-red-100 text-red-600'
      : variant === 'warning'
      ? 'bg-amber-100 text-amber-600'
      : 'bg-primary-100 text-primary-600';

  const confirmBtnClass =
    variant === 'danger'
      ? 'btn-danger'
      : variant === 'warning'
      ? 'btn-gold'
      : 'btn-primary';

  return (
    <div
      className="modal-overlay"
      {...overlayProps}
    >
      <div
        {...contentProps}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-desc"
        className="modal-content max-w-md w-full mx-3 animate-scaleUp"
      >
        <div className="modal-header">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
              {variant === 'primary' ? <CheckCircle size={20} /> : <AlertTriangle size={20} />}
            </div>
            <h3 id="confirm-dialog-title" className="font-bold text-gray-900 text-base">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            aria-label="Close confirmation dialog"
            className="btn-icon"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body space-y-4">
          <p id="confirm-dialog-desc" className="text-sm text-gray-600 leading-relaxed">
            {description}
          </p>

          {previewItems && previewItems.length > 0 && (
            <div className="rounded-xl bg-gray-50 border border-gray-200/80 p-3.5 space-y-2 text-xs">
              {previewItems.map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-3">
                  <span className="text-gray-500">{item.label}</span>
                  <span className="font-semibold text-gray-800 text-right">{item.value}</span>
                </div>
              ))}
            </div>
          )}

          {children}
        </div>

        <div className="modal-footer">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="btn-ghost min-h-[40px]"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            aria-busy={isLoading}
            className={`${confirmBtnClass} flex items-center gap-2 min-h-[40px]`}
          >
            {isLoading && (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            )}
            {isLoading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;
