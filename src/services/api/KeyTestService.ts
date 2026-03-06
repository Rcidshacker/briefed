/**
 * Briefed - Key Test Service
 *
 * Validates API keys by making minimal test requests.
 * Per TRD Section 4.6
 */

import axios, { AxiosError } from 'axios';
import { createLogger } from '@/utils/logger';
import type { Provider, ServiceType } from '@/types';
import { API_CONFIG } from '@/constants/config';

const log = createLogger('KeyTestService');

/**
 * Key test result
 */
export interface KeyTestResult {
  valid: boolean;
  latency?: number;
  error?: string;
  provider: Provider;
}

/**
 * API Provider endpoints
 */
const PROVIDER_ENDPOINTS: Record<Provider, { baseUrl: string; testEndpoint: string }> = {
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    testEndpoint: '/models',
  },
  anthropic: {
    baseUrl: 'https://api.anthropic.com/v1',
    testEndpoint: '/models',
  },
  deepgram: {
    baseUrl: 'https://api.deepgram.com/v1',
    testEndpoint: '/projects',
  },
  google: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    testEndpoint: '/models',
  },
  assemblyai: {
    baseUrl: 'https://api.assemblyai.com/v2',
    testEndpoint: '/transcript',
  },
};

/**
 * Key Test Service
 *
 * Tests API keys by making minimal requests to verify validity.
 */
export class KeyTestService {
  /**
   * Test an API key
   *
   * @param provider - API provider
   * @param service - Service type (for logging)
   * @param apiKey - The API key to test
   * @returns Test result with validity, latency, and error info
   */
  async testKey(
    provider: Provider,
    service: ServiceType,
    apiKey: string
  ): Promise<KeyTestResult> {
    log.info(`Testing ${provider} key for ${service}`);

    const startTime = Date.now();

    try {
      const config = PROVIDER_ENDPOINTS[provider];
      if (!config) {
        return {
          valid: false,
          error: `Unknown provider: ${provider}`,
          provider,
        };
      }

      // Make a minimal test request based on provider
      await this.makeTestRequest(provider, apiKey, config);

      const latency = Date.now() - startTime;

      log.info(`Key test passed for ${provider}: ${latency}ms`);

      return {
        valid: true,
        latency,
        provider,
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      const errorMessage = this.parseError(error);

      log.warn(`Key test failed for ${provider}: ${errorMessage}`);

      return {
        valid: false,
        latency,
        error: errorMessage,
        provider,
      };
    }
  }

  /**
   * Make a minimal test request to verify the key
   */
  private async makeTestRequest(
    provider: Provider,
    apiKey: string,
    config: { baseUrl: string; testEndpoint: string }
  ): Promise<void> {
    const url = `${config.baseUrl}${config.testEndpoint}`;

    switch (provider) {
      case 'openai':
        await this.testOpenAI(url, apiKey);
        break;
      case 'anthropic':
        await this.testAnthropic(url, apiKey);
        break;
      case 'deepgram':
        await this.testDeepgram(url, apiKey);
        break;
      case 'google':
        await this.testGoogle(url, apiKey);
        break;
      case 'assemblyai':
        await this.testAssemblyAI(url, apiKey);
        break;
      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }
  }

  /**
   * Test OpenAI API key
   */
  private async testOpenAI(url: string, apiKey: string): Promise<void> {
    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      timeout: API_CONFIG.REQUEST_TIMEOUT,
    });

    if (response.status !== 200) {
      throw new Error(`Unexpected status: ${response.status}`);
    }
  }

  /**
   * Test Anthropic API key
   */
  private async testAnthropic(url: string, apiKey: string): Promise<void> {
    // Anthropic doesn't have a simple models endpoint, so we test with a minimal message
    // For key validation, we just check if the key format is valid
    const response = await axios.get(url, {
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      timeout: API_CONFIG.REQUEST_TIMEOUT,
    });

    // Anthropic may return 404 for this endpoint but the key is valid if not 401
    if (response.status === 401) {
      throw new Error('Invalid API key');
    }
  }

  /**
   * Test Deepgram API key
   */
  private async testDeepgram(url: string, apiKey: string): Promise<void> {
    const response = await axios.get(url, {
      headers: {
        Authorization: `Token ${apiKey}`,
      },
      timeout: API_CONFIG.REQUEST_TIMEOUT,
    });

    if (response.status !== 200) {
      throw new Error(`Unexpected status: ${response.status}`);
    }
  }

  /**
   * Test Google API key
   */
  private async testGoogle(url: string, apiKey: string): Promise<void> {
    const response = await axios.get(`${url}?key=${apiKey}`, {
      timeout: API_CONFIG.REQUEST_TIMEOUT,
    });

    if (response.status !== 200) {
      throw new Error(`Unexpected status: ${response.status}`);
    }
  }

  /**
   * Test AssemblyAI API key
   */
  private async testAssemblyAI(url: string, apiKey: string): Promise<void> {
    // Use a GET request to check if key is valid
    const response = await axios.get('https://api.assemblyai.com/v2/transcript/dummy', {
      headers: {
        Authorization: apiKey,
      },
      timeout: API_CONFIG.REQUEST_TIMEOUT,
      validateStatus: () => true, // Accept any status
    });

    // 401 means invalid key, 404 means key is valid but transcript not found
    if (response.status === 401) {
      throw new Error('Invalid API key');
    }
  }

  /**
   * Parse error from API response
   */
  private parseError(error: unknown): string {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ error?: { message?: string } }>;

      if (axiosError.response) {
        const status = axiosError.response.status;
        const message = axiosError.response.data?.error?.message;

        switch (status) {
          case 401:
            return 'Invalid API key';
          case 403:
            return 'Access forbidden. Check API key permissions.';
          case 429:
            return 'Rate limited. Try again later.';
          case 402:
            return 'Quota exceeded. Check billing.';
          default:
            return message ?? `API error (${status})`;
        }
      }

      if (axiosError.code === 'ECONNABORTED') {
        return 'Request timed out';
      }

      if (axiosError.code === 'ERR_NETWORK') {
        return 'Network error. Check your connection.';
      }
    }

    if (error instanceof Error) {
      return error.message;
    }

    return 'Unknown error occurred';
  }
}

/**
 * Global Key Test Service instance
 */
export const keyTestService = new KeyTestService();
