import { API_BASE_URL } from './config';
import { ApiError, ValidationErrorDetail } from './errors';

export interface PaginationMeta {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface PaginatedResult<T = unknown> {
  data: T[];
  pagination: PaginationMeta;
}

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | null | undefined>;
  preserveEnvelope?: boolean;
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem('agro_token') || localStorage.getItem('agro_token');
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem('agro_refresh_token') || localStorage.getItem('agro_refresh_token');
}

export function setAuthToken(token: string): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem('agro_token', token);
}

export function setAuthTokens(accessToken: string, refreshToken?: string | null, remember: boolean = false): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem('agro_token', accessToken);
  if (refreshToken) {
    sessionStorage.setItem('agro_refresh_token', refreshToken);
  }
  if (remember || localStorage.getItem('agro_token')) {
    localStorage.setItem('agro_token', accessToken);
    if (refreshToken) {
      localStorage.setItem('agro_refresh_token', refreshToken);
    }
  }
}

export function removeAuthToken(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem('agro_token');
  sessionStorage.removeItem('agro_refresh_token');
  localStorage.removeItem('agro_token');
  localStorage.removeItem('agro_refresh_token');
}

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const rt = getRefreshToken();
  if (!rt) return null;
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ refresh_token: rt }),
        });
        if (!res.ok) {
          removeAuthToken();
          sessionStorage.removeItem('agro_user');
          localStorage.removeItem('agro_user');
          return null;
        }
        const json = await res.json();
        const payload = json?.data || json;
        if (payload?.access_token) {
          setAuthTokens(payload.access_token, payload.refresh_token || rt);
          return payload.access_token as string;
        }
        return null;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

async function request<T = unknown>(endpoint: string, options: RequestOptions = {}, retried: boolean = false): Promise<T> {
  const { params, headers: customHeaders, preserveEnvelope, ...customOptions } = options;

  let url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;

  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += (url.includes('?') ? '&' : '?') + queryString;
    }
  }

  const token = getAuthToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(customHeaders as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (!(customOptions.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    headers,
    ...customOptions,
  });

  if (
    response.status === 401 &&
    !retried &&
    !endpoint.includes('/auth/login') &&
    !endpoint.includes('/auth/refresh') &&
    getRefreshToken()
  ) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      return request<T>(endpoint, options, true);
    }
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return {} as T;
  }

  let data: unknown;
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    let errorMessage = `HTTP error ${response.status}`;
    let validationErrors: ValidationErrorDetail[] | undefined;

    if (data && typeof data === 'object') {
      const errObj = data as Record<string, unknown>;

      // 1. Handle FastAPI custom error envelope: `{ error: { code, message, details: { errors: [...] } } }`
      if (errObj.error && typeof errObj.error === 'object') {
        const nestedError = errObj.error as Record<string, unknown>;

        if (nestedError.details && typeof nestedError.details === 'object') {
          const details = nestedError.details as Record<string, unknown>;
          if (Array.isArray(details.errors) && details.errors.length > 0) {
            validationErrors = details.errors as ValidationErrorDetail[];
            const formattedErrors = validationErrors
              .map(e => {
                const field = Array.isArray(e.loc) ? e.loc.filter(l => l !== 'body').join('.') : '';
                const cleanMsg = (e.msg || '').replace(/^Value error,\s*/i, '');
                return field ? `${field}: ${cleanMsg}` : cleanMsg;
              })
              .join(', ');
            errorMessage = formattedErrors || String(nestedError.message || 'Validation error');
          }
        }

        if (!validationErrors && nestedError.message && typeof nestedError.message === 'string') {
          errorMessage = nestedError.message;
        }
      } else if (typeof errObj.error === 'string') {
        errorMessage = errObj.error;
      }

      // 2. Handle FastAPI standard detail field
      if (errObj.detail) {
        if (typeof errObj.detail === 'string') {
          errorMessage = errObj.detail;
        } else if (Array.isArray(errObj.detail)) {
          validationErrors = errObj.detail as ValidationErrorDetail[];
          errorMessage = validationErrors
            .map(e => {
              const field = Array.isArray(e.loc) ? e.loc.filter(l => l !== 'body').join('.') : '';
              const cleanMsg = (e.msg || '').replace(/^Value error,\s*/i, '');
              return field ? `${field}: ${cleanMsg}` : cleanMsg;
            })
            .join(', ');
        }
      } else if (!validationErrors && errObj.message && typeof errObj.message === 'string') {
        errorMessage = errObj.message;
      }
    }

    throw new ApiError(response.status, errorMessage, data, validationErrors);
  }

  if (preserveEnvelope) {
    return data as T;
  }

  // If response has FastAPI SuccessResponse wrapper `{ success: true, data: ... }`
  if (data && typeof data === 'object' && 'success' in data && 'data' in data) {
    const wrapped = data as { success: boolean; data: T; message?: string };
    return wrapped.data;
  }

  return data as T;
}

export const apiClient = {
  get: <T = unknown>(endpoint: string, params?: RequestOptions['params'], options?: RequestOptions) =>
    request<T>(endpoint, { method: 'GET', params, ...options }),

  getPaginated: async <T = unknown>(
    endpoint: string,
    params?: RequestOptions['params'],
    options?: RequestOptions
  ): Promise<PaginatedResult<T>> => {
    const raw = await request<unknown>(endpoint, {
      method: 'GET',
      params,
      ...options,
      preserveEnvelope: true,
    });
    const list = Array.isArray(raw)
      ? (raw as T[])
      : Array.isArray((raw as { data?: T[] })?.data)
        ? ((raw as { data: T[] }).data)
        : [];
    const reqPage = Number(params?.page) || 1;
    const reqSize = Number(params?.page_size) || (list.length || 20);
    const meta = (raw as { pagination?: Partial<PaginationMeta> })?.pagination;
    const total = meta?.total ?? list.length;
    const pageSize = meta?.page_size ?? reqSize;
    const totalPages = meta?.total_pages ?? (total > 0 ? Math.ceil(total / pageSize) : 0);
    return {
      data: list,
      pagination: {
        page: meta?.page ?? reqPage,
        page_size: pageSize,
        total,
        total_pages: totalPages,
      },
    };
  },

  post: <T = unknown>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body),
      ...options,
    }),

  patch: <T = unknown>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: 'PATCH',
      body: body instanceof FormData ? body : JSON.stringify(body),
      ...options,
    }),

  put: <T = unknown>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: 'PUT',
      body: body instanceof FormData ? body : JSON.stringify(body),
      ...options,
    }),

  delete: <T = unknown>(endpoint: string, options?: RequestOptions) =>
    request<T>(endpoint, { method: 'DELETE', ...options }),

  upload: <T = unknown>(endpoint: string, formData: FormData, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: 'POST',
      body: formData,
      ...options,
    }),
};

export default apiClient;
