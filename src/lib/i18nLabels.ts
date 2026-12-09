import type { TFunction } from 'i18next';

const STATUS_KEYS: Record<string, string> = {
  all: 'all',
  pending: 'pending',
  pending_review: 'pending_review',
  scheduled: 'scheduled',
  confirmed: 'confirmed',
  delivered: 'delivered',
  inspected: 'inspected',
  completed: 'completed',
  cancelled: 'cancelled',
  approved: 'approved',
  rejected: 'rejected',
  paid: 'paid',
  active: 'active',
  inactive: 'inactive',
  suspended: 'suspended',
  received: 'received',
  failed: 'failed',
  growing: 'growing',
  harvested: 'harvested',
  sold: 'sold',
  credit: 'credit',
  debit: 'debit',
  available: 'available_status',
  full: 'full',
  maintenance: 'maintenance',
  overdue: 'overdue',
  unassigned: 'unassigned',
};

const ROLE_KEYS: Record<string, string> = {
  super_admin: 'role_super_admin',
  admin: 'role_admin',
  manager: 'role_manager',
  farmer: 'role_farmer',
};

const CATEGORY_KEYS: Record<string, string> = {
  seed_purchase: 'seed_purchase',
  grain_sale: 'grain_sale',
  billing: 'billing',
  other: 'other',
  farm_visit: 'farm_visit',
  bank_change_request: 'bank_requests',
  booking_slot: 'booking_slot',
  transaction: 'transaction',
};

export function translateStatus(t: TFunction, status?: string | null): string {
  if (!status) return t('unknown', 'Unknown');
  const norm = String(status).trim().toLowerCase();
  const key = STATUS_KEYS[norm];
  if (key) return t(key, status.replace(/_/g, ' '));
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function translateRole(t: TFunction, role?: string | null): string {
  if (!role) return t('role_manager', 'Manager');
  const norm = String(role).trim().toLowerCase();
  const key = ROLE_KEYS[norm];
  return key ? t(key, role) : role;
}

export function translateCategory(t: TFunction, category?: string | null): string {
  if (!category) return t('other', 'Other');
  const norm = String(category).trim().toLowerCase();
  const key = CATEGORY_KEYS[norm];
  if (key) return t(key, category.replace(/_/g, ' '));
  return category.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getIntlLocale(lang?: string | null): string {
  if (lang === 'te') return 'te-IN-u-nu-latn';
  if (lang === 'hi') return 'hi-IN-u-nu-latn';
  return 'en-IN';
}

export function formatLocalizedDate(
  input: string | number | Date | null | undefined,
  lang?: string | null,
  options: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' }
): string {
  if (!input) return '-';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  return d.toLocaleDateString(getIntlLocale(lang), options);
}

export function formatLocalizedDateTime(
  input: string | number | Date | null | undefined,
  lang?: string | null,
  options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }
): string {
  if (!input) return '-';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  return d.toLocaleString(getIntlLocale(lang), options);
}

export function formatAsciiNumber(value: unknown, options?: Intl.NumberFormatOptions): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '0';
  return num.toLocaleString('en-IN', options);
}
