import { API_BASE_URL } from './config';
import { ApiError, ValidationErrorDetail } from './errors';

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | null | undefined>;
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem('agro_token') || localStorage.getItem('agro_token');
}

export function setAuthToken(token: string): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem('agro_token', token);
}

export function removeAuthToken(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem('agro_token');
  localStorage.removeItem('agro_token');
}

async function request<T = unknown>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { params, headers: customHeaders, ...customOptions } = options;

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
