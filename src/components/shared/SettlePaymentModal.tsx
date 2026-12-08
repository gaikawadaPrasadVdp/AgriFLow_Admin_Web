'use client';

import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle, Upload, X, RefreshCw, ImagePlus } from 'lucide-react';
import toast from 'react-hot-toast';
import storageService from '@/services/storageService';
import FieldError from '@/components/shared/FieldError';
import { useModalDialog } from '@/components/ui/Modal';

export interface SettlePaymentPayload {
  payment_method: 'cash' | 'upi' | 'rtgs';
  upi_id?: string;
  reference_number?: string;
  payment_proof_url?: string;
  description?: string;
}

export interface SettlePaymentModalProps {
  isOpen: boolean;
  transaction: any | null;
  title?: string;
  isSubmitting?: boolean;
  onConfirm: (payload: SettlePaymentPayload) => Promise<void> | void;
  onCancel: () => void;
}

/**
 * Shared Settle Payment modal matching mobile _SettlePaymentDialog workflow:
 * method (Cash / UPI / RTGS), conditional UPI ID & UTR reference, optional proof upload, and note.
 */
export function SettlePaymentModal({
  isOpen,
  transaction,
  title = 'Settle Payment',
  isSubmitting = false,
  onConfirm,
  onCancel,
}: SettlePaymentModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'rtgs'>('cash');
  const [upiId, setUpiId] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [description, setDescription] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string | null>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPaymentMethod('cash');
      setUpiId('');
      setReferenceNumber('');
      setDescription('');
      setProofUrl('');
      setLocalPreview(null);
      setUploadingProof(false);
      setUploadError(null);
      setErrors({});
    }
  }, [isOpen, transaction?.id]);

  const busy = isSubmitting || uploadingProof;
  const { overlayProps, contentProps } = useModalDialog(
    isOpen,
    () => {
      if (!busy) onCancel();
    },
    busy
  );

  if (!isOpen || !transaction) return null;

  const uploadDataUrl = async (dataUrl: string) => {
    setLocalPreview(dataUrl);
    setUploadError(null);
    setUploadingProof(true);
    try {
      const res = await storageService.uploadBase64(dataUrl, 'documents');
      const uploaded = res?.url || res?.object_path || '';
      if (!uploaded) throw new Error('Upload succeeded without a file path');
      setProofUrl(uploaded);
      toast.success('Payment proof uploaded');
    } catch (err: any) {
      const msg = err?.message || 'Failed to upload payment proof';
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setUploadingProof(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((prev) => ({ ...prev, proof: 'Choose a JPG, PNG, or WebP image.' }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, proof: 'Payment proof must be under 5MB.' }));
      return;
    }
    setErrors((prev) => ({ ...prev, proof: null }));
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const result = ev.target?.result as string;
      if (result) await uploadDataUrl(result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string | null> = {};
    if (paymentMethod === 'upi' && !upiId.trim()) {
      nextErrors.upiId = 'Enter the UPI ID or sender number.';
    }
    if (paymentMethod !== 'cash' && !referenceNumber.trim()) {
      nextErrors.referenceNumber = 'Enter the payment reference number.';
    }
    if (description.length > 1000) {
      nextErrors.description = 'Payment note must be under 1000 characters.';
    }

    setErrors(nextErrors);
    const firstErr = Object.values(nextErrors).find(Boolean);
    if (firstErr) {
      toast.error(firstErr);
      return;
    }

    await onConfirm({
      payment_method: paymentMethod,
      upi_id: paymentMethod === 'upi' ? upiId.trim() : undefined,
      reference_number: paymentMethod !== 'cash' ? referenceNumber.trim() : undefined,
      payment_proof_url: proofUrl || undefined,
      description: description.trim() || undefined,
    });
  };

  const invoiceLabel = transaction.invoice_number || String(transaction.id || '').slice(0, 8);
  const formattedAmount = Number(transaction.amount || 0).toLocaleString('en-IN');

  return (
    <div className="modal-overlay items-start pt-4 sm:items-center sm:pt-0" {...overlayProps}>
      <div
        {...contentProps}
        aria-labelledby="settle-payment-title"
        className="modal-content max-w-md w-full mx-3 max-h-[90vh] overflow-y-auto focus:outline-none"
      >
        <div className="modal-header">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-100 text-green-700 flex items-center justify-center shrink-0">
              <CheckCircle size={20} />
            </div>
            <div>
              <h3 id="settle-payment-title" className="font-bold text-gray-900 text-base">
                {title}
              </h3>
              <p className="text-xs text-gray-500">
                {invoiceLabel} · ₹{formattedAmount}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close settle payment modal"
            className="btn-icon"
          >
            <X size={18} />
          </button>
        </div>

        <form id="settle-payment-form" onSubmit={handleSubmit} noValidate className="modal-body space-y-4">
          <div className="rounded-xl bg-gray-50 border border-gray-200/80 p-3 text-xs space-y-1.5 tabular-nums">
            <div className="flex justify-between gap-2">
              <span className="text-gray-500">Invoice</span>
              <span className="font-semibold text-gray-800">{invoiceLabel}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-gray-500">Farmer</span>
              <span className="font-semibold text-gray-800">{transaction.farmer_name || 'Farmer'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-gray-500">Amount</span>
              <span className="font-bold text-green-700">₹{formattedAmount}</span>
            </div>
          </div>

          <div>
            <label className="label">Payment Method *</label>
            <select
              value={paymentMethod}
              disabled={busy}
              onChange={(e) => {
                setPaymentMethod(e.target.value as 'cash' | 'upi' | 'rtgs');
                setErrors({});
              }}
              className="input-field"
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="rtgs">RTGS / Bank transfer</option>
            </select>
          </div>

          {paymentMethod === 'upi' && (
            <div>
              <label className="label">UPI ID / Sender Number *</label>
              <input
                value={upiId}
                disabled={busy}
                maxLength={255}
                onChange={(e) => {
                  setUpiId(e.target.value);
                  setErrors((prev) => ({ ...prev, upiId: null }));
                }}
                placeholder="e.g. farmer@okaxis or 9876543210"
                className={`input-field ${errors.upiId ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                required
              />
              <FieldError error={errors.upiId} />
            </div>
          )}

          {paymentMethod !== 'cash' && (
            <div>
              <label className="label">
                {paymentMethod === 'upi' ? 'UPI UTR / Transaction Reference *' : 'RTGS / Bank UTR *'}
              </label>
              <input
                value={referenceNumber}
                disabled={busy}
                maxLength={120}
                onChange={(e) => {
                  setReferenceNumber(e.target.value);
                  setErrors((prev) => ({ ...prev, referenceNumber: null }));
                }}
                placeholder="e.g. UTR412398761234"
                className={`input-field ${errors.referenceNumber ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                required
              />
              <FieldError error={errors.referenceNumber} />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="label mb-0">Payment Proof (Optional)</label>
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Upload size={13} /> Upload Proof
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <FieldError error={errors.proof} />
            {localPreview ? (
              <div className="rounded-xl border border-gray-200 overflow-hidden bg-gray-50">
                <img src={localPreview} alt="Payment proof preview" className="h-28 w-full object-cover" />
                <div className="flex items-center justify-between px-3 py-1.5 bg-white border-t border-gray-100 text-xs">
                  {uploadingProof ? (
                    <span className="text-primary-700 font-medium">Uploading proof...</span>
                  ) : uploadError ? (
                    <span className="text-red-600 font-medium truncate">{uploadError}</span>
                  ) : (
                    <span className="text-green-700 font-medium">Proof attached</span>
                  )}
                  <div className="flex items-center gap-2 shrink-0">
                    {uploadError && localPreview && (
                      <button
                        type="button"
                        onClick={() => uploadDataUrl(localPreview)}
                        className="text-primary-600 hover:underline font-semibold inline-flex items-center gap-1"
                      >
                        <RefreshCw size={12} /> Retry
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setLocalPreview(null);
                        setProofUrl('');
                        setUploadError(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="text-red-600 hover:underline font-semibold"
                    >
                      Remove image
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-16 border-2 border-dashed border-gray-200 rounded-xl flex items-center justify-center gap-2 text-xs text-gray-500 hover:border-primary-300 hover:text-primary-700 transition-colors"
              >
                <ImagePlus size={16} /> Attach receipt or UPI screenshot
              </button>
            )}
          </div>

          <div>
            <label className="label">Payment Note (Optional)</label>
            <textarea
              rows={2}
              disabled={busy}
              maxLength={1000}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setErrors((prev) => ({ ...prev, description: null }));
              }}
              placeholder="Optional settlement note..."
              className={`input-field resize-none ${errors.description ? 'border-red-400 ring-1 ring-red-200' : ''}`}
            />
            <FieldError error={errors.description} />
          </div>
        </form>

        <div className="modal-footer">
          <button type="button" onClick={onCancel} disabled={busy} className="btn-ghost">
            Cancel
          </button>
          <button
            type="submit"
            form="settle-payment-form"
            disabled={busy}
            className="btn-primary flex items-center gap-2"
          >
            {isSubmitting ? (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <CheckCircle size={16} />
            )}
            {isSubmitting ? 'Settling...' : `Mark Paid (₹${formattedAmount})`}
          </button>
        </div>
      </div>
    </div>
  );
}

export default SettlePaymentModal;
