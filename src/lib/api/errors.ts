/**
 * FastAPI Error Handling & Normalization
 */

export interface ValidationErrorDetail {
  loc: (string | number)[];
  msg: string;
  type: string;
}

export class ApiError extends Error {
  public status: number;
  public details?: unknown;
  public validationErrors?: ValidationErrorDetail[];

  constructor(status: number, message: string, details?: unknown, validationErrors?: ValidationErrorDetail[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.validationErrors = validationErrors;
  }
}

/**
 * Converts a FastAPI error response body into a clean, human-readable error message.
 */
export function formatApiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.validationErrors && error.validationErrors.length > 0) {
      return error.validationErrors
        .map(e => `${e.loc ? e.loc.filter(l => l !== 'body').join('.') + ': ' : ''}${e.msg}`)
        .join(', ');
    }
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'An unexpected error occurred. Please try again.';
}
