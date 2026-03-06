/**
 * Briefed - API Client Base Class
 *
 * Base HTTP client with interceptors for auth header injection,
 * timeout handling, and automatic retry on 429.
 * Per TRD Section 5.5, 4.3
 */

import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { createLogger } from '@/utils/logger';
import { API_CONFIG, KEY_CONFIG } from '@/constants/config';

const log = createLogger('APIClient');

/**
 * API Client configuration
 */
export interface APIClientConfig {
  baseURL: string;
  timeout?: number;
  headers?: Record<string, string>;
}

/**
 * Retry queue item
 */
interface RetryQueueItem {
  resolve: (value: unknown) => void;
  reject: (error: unknown) => void;
  config: InternalAxiosRequestConfig;
}

/**
 * API Client Base Class
 *
 * Provides common functionality for all API providers:
 * - Request timeout handling
 * - Auth header injection
 * - Automatic retry on rate limit (429)
 * - Error handling
 */
export class APIClient {
  protected client: AxiosInstance;
  protected baseURL: string;
  private retryQueue: RetryQueueItem[] = [];
  private isRefreshing = false;

  constructor(config: APIClientConfig) {
    this.baseURL = config.baseURL;

    this.client = axios.create({
      baseURL: config.baseURL,
      timeout: config.timeout ?? API_CONFIG.REQUEST_TIMEOUT,
      headers: {
        'Content-Type': 'application/json',
        ...config.headers,
      },
    });

    this.setupInterceptors();
    log.info(`APIClient initialized for ${config.baseURL}`);
  }

  /**
   * Setup request and response interceptors
   */
  private setupInterceptors(): void {
    // Request interceptor for auth header injection
    this.client.interceptors.request.use(
      (config) => {
        // Auth header will be added by subclasses
        log.debug(`Request: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        log.error('Request interceptor error', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor for error handling and retry
    this.client.interceptors.response.use(
      (response) => {
        log.debug(`Response: ${response.status} from ${response.config.url}`);
        return response;
      },
      async (error: AxiosError) => {
        const config = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

        if (!config) {
          return Promise.reject(error);
        }

        // Handle rate limiting (429)
        if (error.response?.status === 429 && !config._retry) {
          config._retry = true;

          if (this.isRefreshing) {
            // Queue this request for retry after cooldown
            return new Promise((resolve, reject) => {
              this.retryQueue.push({ resolve, reject, config });
            });
          }

          this.isRefreshing = true;

          // Wait for cooldown period
          await new Promise((resolve) =>
            setTimeout(resolve, KEY_CONFIG.RATE_LIMIT_COOLDOWN_MS)
          );

          this.isRefreshing = false;

          // Process queued requests
          this.processQueue();

          // Retry original request
          return this.client(config);
        }

        // Handle server errors (500, 503) with retry
        if (
          (error.response?.status === 500 || error.response?.status === 503) &&
          !config._retry
        ) {
          config._retry = true;

          log.warn(`Server error ${error.response.status}, retrying...`);

          // Wait before retry
          await new Promise((resolve) =>
            setTimeout(resolve, KEY_CONFIG.OUTAGE_RETRY_MS)
          );

          return this.client(config);
        }

        // Handle timeout
        if (error.code === 'ECONNABORTED') {
          log.error('Request timeout');
          return Promise.reject(new Error('Request timed out. Please try again.'));
        }

        // Handle network error
        if (error.message === 'Network Error') {
          log.error('Network error');
          return Promise.reject(new Error('Network error. Please check your connection.'));
        }

        return Promise.reject(error);
      }
    );
  }

  /**
   * Process queued retry requests
   */
  private processQueue(): void {
    const queue = [...this.retryQueue];
    this.retryQueue = [];

    for (const item of queue) {
      this.client(item.config)
        .then((response) => item.resolve(response))
        .catch((error) => item.reject(error));
    }
  }

  /**
   * Set authorization header for next requests
   */
  setAuthHeader(token: string, type: 'bearer' | 'token' | 'api-key' = 'bearer'): void {
    const authValue =
      type === 'bearer'
        ? `Bearer ${token}`
        : type === 'token'
          ? `Token ${token}`
          : token;

    this.client.defaults.headers.common['Authorization'] = authValue;
  }

  /**
   * Clear authorization header
   */
  clearAuthHeader(): void {
    delete this.client.defaults.headers.common['Authorization'];
  }

  /**
   * Set custom header
   */
  setHeader(key: string, value: string): void {
    this.client.defaults.headers.common[key] = value;
  }

  /**
   * GET request
   */
  async get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
    const response = await this.client.get<T>(url, { params });
    return response.data;
  }

  /**
   * POST request
   */
  async post<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.post<T>(url, data);
    return response.data;
  }

  /**
   * POST multipart form data
   */
  async postFormData<T>(url: string, formData: FormData): Promise<T> {
    const response = await this.client.post<T>(url, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }

  /**
   * PUT request
   */
  async put<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.put<T>(url, data);
    return response.data;
  }

  /**
   * DELETE request
   */
  async delete<T>(url: string): Promise<T> {
    const response = await this.client.delete<T>(url);
    return response.data;
  }

  /**
   * Get the underlying axios instance for custom operations
   */
  getAxiosInstance(): AxiosInstance {
    return this.client;
  }
}
