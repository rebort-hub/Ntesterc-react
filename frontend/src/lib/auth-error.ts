import { HTTP_STATUS } from '@/constants/app';


export const AUTH_ERROR_CODES = new Set<number>([
  HTTP_STATUS.UNAUTHORIZED,
  4504, // INVALID_TOKEN
  4505, // EXPIRED_TOKEN
  10401,
]);

export class AuthExpiredError extends Error {
  readonly isAuthError = true;

  constructor(message = '登录过期，请重新登录') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

export function isAuthBusinessCode(code: unknown): boolean {
  return typeof code === 'number' && AUTH_ERROR_CODES.has(code);
}

export function isAuthFailure(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof AuthExpiredError) return true;

  const record = error as {
    isAuthError?: boolean;
    response?: { status?: number; data?: { code?: number } };
  };

  if (record.isAuthError) return true;
  if (record.response?.status === HTTP_STATUS.UNAUTHORIZED) return true;
  return isAuthBusinessCode(record.response?.data?.code);
}
