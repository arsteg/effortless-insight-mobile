/**
 * Axios API Client with interceptors
 */

import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL, API_CONFIG } from '../../utils/constants';
import { getAccessToken, getRefreshToken, setTokens, clearTokens } from '../storage/secure';
import { ApiErrorResponse } from '../../types';
import { neutralizePlanMessage } from '../../utils/inAppPurchases';

// Create axios instance
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_CONFIG.TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Called when a token refresh definitively fails and stored tokens have been
// cleared. Registered by the auth store so the in-memory auth state can't
// drift from storage (a "zombie" authenticated UI whose requests all 401).
let onAuthFailure: (() => void) | null = null;

export function setOnAuthFailure(handler: (() => void) | null): void {
  onAuthFailure = handler;
}

// Track if we're currently refreshing the token
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: Error) => void;
}> = [];

const processQueue = (error: Error | null, token: string | null = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else if (token) {
      promise.resolve(token);
    }
  });
  failedQueue = [];
};

// Request interceptor - Add auth token
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    // Skip auth header for auth endpoints
    const isAuthEndpoint = config.url?.includes('/auth/login') ||
      config.url?.includes('/auth/register') ||
      config.url?.includes('/auth/refresh');

    if (!isAuthEndpoint) {
      const token = await getAccessToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Handle token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // If error is 401 and we haven't tried refreshing yet
    if (error.response?.status === 401 && !originalRequest._retry) {
      // Don't retry for refresh token endpoint itself
      if (originalRequest.url?.includes('/auth/refresh')) {
        await clearTokens();
        onAuthFailure?.();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        // Wait for the token to be refreshed
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token: string) => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              resolve(apiClient(originalRequest));
            },
            reject: (err: Error) => {
              reject(err);
            },
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      // A 401 with no stored refresh token means this device was never
      // logged in (fresh install) or was already logged out — there is no
      // session to have "expired". Only a 401 that happens AFTER a refresh
      // token existed and was rejected by the server is a genuine expiry
      // (BUG-001): treating the two the same showed "Session expired" on a
      // clean install, before the user had ever signed in.
      const refreshToken = await getRefreshToken();
      if (!refreshToken) {
        // Reject anything that queued up behind this request while it waited
        // — without this they would hang forever, since the normal
        // processQueue() calls below are never reached on this path.
        processQueue(error as unknown as Error, null);
        isRefreshing = false;
        await clearTokens();
        return Promise.reject(error);
      }

      try {
        const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refreshToken,
        });

        // Backend wraps responses in { success, data }
        const responseData = response.data.data || response.data;
        const { accessToken, refreshToken: newRefreshToken } = responseData;
        await setTokens(accessToken, newRefreshToken);

        processQueue(null, accessToken);
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError as Error, null);
        await clearTokens();
        onAuthFailure?.();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// API Error helper
export function isApiError(error: unknown): error is AxiosError<ApiErrorResponse> {
  return axios.isAxiosError(error);
}

/** Shown whenever the request never reached the server. */
export const NO_INTERNET_MESSAGE = 'No internet connection';
/** Shown when the connection exists but the server did not answer in time. */
export const TIMEOUT_MESSAGE = 'Request timed out. Please check your connection and try again.';

/**
 * True when the request never reached the server — airplane mode, no signal,
 * DNS failure or a timeout. Callers use this to offer a retry instead of
 * treating the attempt as rejected by the backend.
 */
export function isNetworkError(error: unknown): boolean {
  return isApiError(error) && !error.response;
}

function isTimeoutError(error: AxiosError): boolean {
  return error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
}

export function getApiErrorMessage(error: unknown): string {
  return neutralizePlanMessage(readApiErrorMessage(error));
}

function readApiErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    // No response at all: the request never left the device or never arrived.
    // Without this branch, users saw axios' raw "Network Error" string.
    if (!error.response) {
      return isTimeoutError(error) ? TIMEOUT_MESSAGE : NO_INTERNET_MESSAGE;
    }

    const data = error.response?.data as
      | (ApiErrorResponse & {
          // ASP.NET ValidationProblemDetails shape for 400 validation errors
          title?: string;
          errors?: Record<string, string[]>;
        })
      | undefined;

    if (data?.message) {
      return data.message;
    }
    // Flatten the first field error from ValidationProblemDetails so users
    // see "Password should not contain..." instead of the raw axios string.
    if (data?.errors) {
      const firstField = Object.values(data.errors).find(
        (messages) => Array.isArray(messages) && messages.length > 0
      );
      if (firstField && firstField[0]) {
        return firstField[0];
      }
    }
    if (data?.title) {
      return data.title;
    }
    return error.message || 'An unexpected error occurred';
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'An unexpected error occurred';
}

export function getApiErrorCode(error: unknown): string | null {
  if (isApiError(error)) {
    return error.response?.data?.code || null;
  }
  return null;
}
