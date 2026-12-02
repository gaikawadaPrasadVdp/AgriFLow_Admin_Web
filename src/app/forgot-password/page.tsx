'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import authService from '@/services/authService';
import { Leaf, Phone, KeyRound, Lock, ArrowLeft, ArrowRight, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import validators, { sanitizeMobileInput } from '@/utils/validators';
import FieldError from '@/components/shared/FieldError';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [step, setStep] = useState<'phone' | 'otp' | 'done'>('phone');
  const [loading, setLoading] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const validatePhone = (val: string) => {
    const error = validators.phone(val);
    setPhoneError(error);
    return !error;
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatePhone(phone)) return;

    setLoading(true);
    try {
      const res: any = await authService.sendPasswordResetOtp(phone);
      setStep('otp');
      toast.success(res?.code ? `OTP sent (dev code: ${res.code})` : 'Reset OTP sent to your registered mobile number.');
    } catch (err: any) {
      toast.error(err.message || 'Failed to send reset OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp.trim() || otp.trim().length < 4) return toast.error('Enter the OTP code');
    const pwdErr = validators.password(newPassword);
    if (pwdErr) return toast.error(pwdErr);
    if (newPassword !== confirmPassword) return toast.error('Passwords do not match');

    setLoading(true);
    try {
      await authService.resetPasswordWithOtp(phone, otp, newPassword);
      setStep('done');
      toast.success('Password reset successfully!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to reset password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen agro-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md animate-fade-in">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-agro-green rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Leaf className="text-white" size={28} />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{t('reset_password')}</h1>
          <p className="text-gray-500 text-sm mt-1">{t('recover_access_desc') || 'Recover access to your account'}</p>
        </div>

        <div className="glass-card p-8 space-y-5">
          {step === 'phone' && (
            <form onSubmit={handleSendOtp} noValidate className="space-y-4">
              <h2 className="font-semibold text-gray-800 flex items-center gap-2">
                <Phone size={18} className="text-primary-600" />
                Enter Registered Mobile Number
              </h2>
              <div>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => {
                    const clean = sanitizeMobileInput(e.target.value);
                    setPhone(clean);
                    if (phoneError) setPhoneError(null);
                  }}
                  onPaste={e => {
                    e.preventDefault();
                    const clean = sanitizeMobileInput(e.clipboardData.getData('text'));
                    setPhone(clean);
                    validatePhone(clean);
                  }}
                  onBlur={() => validatePhone(phone)}
                  maxLength={18}
                  inputMode="numeric"
                  className={`input-field ${phoneError ? 'border-red-400 ring-1 ring-red-200' : ''}`}
                  placeholder="Enter 10-digit mobile number"
                />
                <FieldError error={phoneError} />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-3 flex items-center justify-center gap-2">
                {loading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : null}
                Send Reset OTP <ArrowRight size={16} />
              </button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleResetPassword} noValidate className="space-y-4">
              <h2 className="font-semibold text-gray-800 flex items-center gap-2">
                <KeyRound size={18} className="text-primary-600" />
                Verify OTP &amp; Set New Password
              </h2>
              <div>
                <label className="label">OTP Code *</label>
                <input
                  type="text"
                  value={otp}
                  onChange={e => setOtp(e.target.value)}
                  className="input-field"
                  placeholder="Enter OTP code"
                  required
                />
              </div>
              <div>
                <label className="label flex items-center gap-1"><Lock size={13} /> New Password *</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  className="input-field"
                  placeholder="Min. 8 characters"
                  required
                />
              </div>
              <div>
                <label className="label">Confirm Password *</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="input-field"
                  placeholder="Re-enter new password"
                  required
                />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-3 flex items-center justify-center gap-2">
                {loading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : null}
                Reset Password <ArrowRight size={16} />
              </button>
            </form>
          )}

          {step === 'done' && (
            <div className="text-center space-y-4 py-4">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto text-green-600">
                <CheckCircle size={24} />
              </div>
              <h3 className="font-bold text-gray-900">Password Reset Complete</h3>
              <p className="text-sm text-gray-500 leading-relaxed">
                Your password for <strong>{phone}</strong> has been updated. You can now sign in.
              </p>
              <button onClick={() => router.push('/login')} className="btn-primary w-full py-3">
                Back to Login
              </button>
            </div>
          )}
        </div>
        <p className="text-center text-sm text-gray-500 mt-6">
          <Link href="/login" className="text-primary-600 hover:underline font-medium">
            <ArrowLeft size={14} className="inline mr-1" />
            {t('back_to_login')}
          </Link>
        </p>
      </div>
    </div>
  );
}
