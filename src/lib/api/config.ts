/**
 * FastAPI Backend Configuration
 */
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || '/api/v1';


export const API_ENDPOINTS = {
  // Auth
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    REFRESH: '/auth/refresh',
    LOGOUT: '/auth/logout',
    CHANGE_PASSWORD: '/auth/change-password',
    SEND_OTP: '/auth/send-otp',
    VERIFY_OTP: '/auth/verify-otp',
    FORGOT_PASSWORD_SEND_OTP: '/auth/forgot-password/send-otp',
    FORGOT_PASSWORD_RESET: '/auth/forgot-password/reset',
  },
  // Users
  USERS: {
    ME: '/users/me',
  },
  // Admin & Super Admin
  ADMIN: {
    DASHBOARD: '/admin/dashboard',
    MONTHLY_REPORTS: '/admin/reports/monthly',
    AUDIT_LOGS: '/admin/audit-logs',
  },
  // Managers
  MANAGERS: {
    LIST_CREATE: '/managers',
    BY_ID: (id: string) => `/managers/${id}`,
    STATUS: (id: string) => `/managers/${id}/status`,
    RESET_PASSWORD: (id: string) => `/managers/${id}/reset-password`,
  },
  // Farmers
  FARMERS: {
    LIST_CREATE: '/farmers',
    DETAIL: (id: string) => `/farmers/${id}`,
    DOCUMENTS: (id: string) => `/farmers/${id}/documents`,
    APPROVAL: (id: string) => `/farmers/${id}/approval`,
    BANK_DETAILS: (id: string) => `/farmers/${id}/bank-details`,
    BANK_REQUESTS: '/farmers/bank-change-requests',
    BANK_REQUEST_REVIEW: (id: string) => `/farmers/bank-change-requests/${id}`,
  },
  // Crops
  CROPS: {
    LIST_CREATE: '/crops',
    ACTIVE: '/crops/active',
  },
  // Farm Visits
  FARM_VISITS: {
    LIST_CREATE: '/farm-visits',
    SCHEDULE: (id: string) => `/farm-visits/${id}/schedule`,
    COMPLETE: (id: string) => `/farm-visits/${id}/complete`,
    REMINDERS: '/farm-visits/reminders',
  },
  // Seeds
  SEEDS: {
    LIST_CREATE: '/seeds',
    BY_ID: (id: string) => `/seeds/${id}`,
    WAREHOUSES: (id: string) => `/seeds/${id}/warehouses`,
  },
  // Seed Purchases
  SEED_PURCHASES: {
    LIST_CREATE: '/seed-purchases',
    STATUS: (id: string) => `/seed-purchases/${id}/status`,
  },
  // Warehouses
  WAREHOUSES: {
    LIST_CREATE: '/warehouses',
    BY_ID: (id: string) => `/warehouses/${id}`,
    INVENTORY: (id: string) => `/warehouses/${id}/inventory`,
    SLOTS: (id: string) => `/warehouses/${id}/slots`,
  },
  // Warehouse Slots
  WAREHOUSE_SLOTS: {
    LIST_CREATE: '/warehouse-slots',
    BY_ID: (id: string) => `/warehouse-slots/${id}`,
  },
  // Bookings
  BOOKINGS: {
    LIST_CREATE: '/bookings',
    STATUS: (id: string) => `/bookings/${id}/status`,
    INSPECT: (id: string) => `/bookings/${id}/inspect`,
  },
  // Grain Sales & Procurement
  GRAIN_SALES: {
    LIST_CREATE: '/grain-sales',
    PROCURE: '/grain-sales/procure',
    REVIEW: (id: string) => `/grain-sales/${id}/review`,
    PAY: (id: string) => `/grain-sales/${id}/pay`,
    YIELD: (id: string) => `/grain-sales/${id}/yield`,
  },
  // Transactions / Ledger
  TRANSACTIONS: {
    LIST: '/transactions',
    PAY: (id: string) => `/transactions/${id}/pay`,
  },
  // Market Rates
  MARKET_RATES: {
    LIST_CREATE: '/market-rates',
    BULK: '/market-rates/bulk',
    BY_CROP: (cropType: string) => `/market-rates/${encodeURIComponent(cropType)}`,
    PUBLIC: '/public/market-rates',
  },
  // Public Website
  PUBLIC: {
    STATS: '/public/stats',
    MARKET_RATES: '/public/market-rates',
    SEEDS: '/public/seeds',
    ENQUIRIES: '/public/enquiries',
  },
  // Notifications
  NOTIFICATIONS: {
    LIST: '/notifications',
    UNREAD_COUNT: '/notifications/unread-count',
    MARK_READ: (id: string) => `/notifications/${id}/read`,
    MARK_ALL_READ: '/notifications/read-all',
  },
  // Uploads
  UPLOADS: {
    DIRECT: '/uploads',
    PRESIGN: '/uploads/presign',
  },
};
