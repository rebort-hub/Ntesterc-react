import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import toast from '@/utils/core/toast';
import config from '@/config';
import { HTTP_STATUS } from '@/constants/app';
import { getToken } from '@/lib/auth';
import { AuthExpiredError, isAuthBusinessCode, isAuthFailure } from '@/lib/auth-error';
import { isSessionExpiredHandling, redirectToLogin } from '@/lib/auth-redirect';
import { extractErrorMessage } from '@/lib/error-message';
import type { Response } from '@/types/response';

export const NO_AUTH_HEADER = { Authorization: 'NO_AUTH' } as const;

export interface RequestConfig extends InternalAxiosRequestConfig {
  skipAuth?: boolean;
  skipErrorToast?: boolean;
}


export type DataRequest = {
  get<T = any>(url: string, config?: AxiosRequestConfig): Promise<T>;
  delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<T>;
  head<T = any>(url: string, config?: AxiosRequestConfig): Promise<T>;
  options<T = any>(url: string, config?: AxiosRequestConfig): Promise<T>;
  post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T>;
  put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T>;
  patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T>;
  request<T = any>(config: AxiosRequestConfig): Promise<T>;
  defaults: AxiosInstance['defaults'];
  interceptors: AxiosInstance['interceptors'];
};

function isBusinessSuccess(data: Response<unknown>) {
  if (!data || data.code === undefined) return true;
  return data.code === 0 || data.code === HTTP_STATUS.OK;
}

function rejectAuthFailure(message: string) {
  if (!isSessionExpiredHandling()) {
    redirectToLogin();
  }
  return Promise.reject(new AuthExpiredError(message));
}

const request: AxiosInstance = axios.create({
  baseURL: config.apiBaseUrl,
  timeout: config.apiTimeout,
  withCredentials: config.withCredentials,
  headers: { 'Content-Type': 'application/json' }
});

request.interceptors.request.use((reqConfig: InternalAxiosRequestConfig) => {
  const cfg = reqConfig as RequestConfig;
  const authHeader = reqConfig.headers?.Authorization;
  const skipAuth = authHeader === 'NO_AUTH' || authHeader === 'no-auth' || cfg.skipAuth;

  if (skipAuth) {
    delete reqConfig.headers.Authorization;
  } else {
    const token = getToken();
    if (token) reqConfig.headers.Authorization = `Bearer ${token}`;
  }

  if (reqConfig.data instanceof FormData) {
    delete reqConfig.headers['Content-Type'];
  }

  return reqConfig;
});

request.interceptors.response.use(
  (response: AxiosResponse) => {
    const { data } = response;
    if (!isBusinessSuccess(data)) {
      const message = extractErrorMessage({ response: { data } }, data?.msg || '请求失败');
      const isUnauthorized =
        isAuthBusinessCode(data?.code) || response.status === HTTP_STATUS.UNAUTHORIZED;

      if (isUnauthorized) {
        return rejectAuthFailure(message);
      }

      if (!(response.config as RequestConfig).skipErrorToast) {
        toast.error(message);
      }
      return Promise.reject(new Error(message));
    }
    return data?.data !== undefined ? data.data : data;
  },
  (error) => {
    const message = extractErrorMessage(error);
    if (isAuthFailure(error)) {
      return rejectAuthFailure(message);
    }
    if (!(error.config as RequestConfig)?.skipErrorToast) {
      toast.error(message);
    }
    return Promise.reject(new Error(message));
  }
);

export default request as unknown as DataRequest;
