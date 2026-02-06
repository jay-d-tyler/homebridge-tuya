'use strict';

import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import axiosRetry from 'axios-retry';
import { createHmac, createHash, randomUUID } from 'crypto';
import type { Logger } from 'homebridge';
import type {
  TuyaTokenResponse,
  TuyaApiResponse,
  TuyaDevice,
  TuyaDeviceStatus,
  TuyaDeviceCommand,
  TuyaMqttConfig,
} from '../types.js';
import { TUYA_API_REGIONS, API_CONFIG } from '../settings.js';

/**
 * Tuya Open API v2.0 Client
 *
 * Handles authentication, token management, request signing, and API communication
 * with the Tuya Smart Cloud platform.
 */
export class TuyaApi {
  private readonly accessId: string;
  private readonly accessSecret: string;
  private readonly region: string;
  private readonly userId: string;
  private readonly logger: Logger;
  private readonly client: AxiosInstance;
  private readonly baseUrl: string;

  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private tokenExpiry: number = 0;
  private tokenRefreshPromise: Promise<void> | null = null;
  private tokenRefreshRetries: number = 0;
  private static readonly MAX_TOKEN_REFRESH_RETRIES = 2;

  constructor(
    accessId: string,
    accessSecret: string,
    region: string,
    userId: string,
    logger?: Logger
  ) {
    this.accessId = accessId;
    this.accessSecret = accessSecret;
    this.region = region;
    this.userId = userId;
    this.logger = logger || this.createNoOpLogger();
    this.baseUrl = TUYA_API_REGIONS[region] || TUYA_API_REGIONS.us;

    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: API_CONFIG.TIMEOUT,
    });

    // Configure axios-retry with exponential backoff
    axiosRetry(this.client, {
      retries: API_CONFIG.MAX_RETRIES,
      retryDelay: axiosRetry.exponentialDelay,
      retryCondition: (error) => {
        // Retry on network errors and 5xx status codes
        return (
          axiosRetry.isNetworkOrIdempotentRequestError(error) ||
          (error.response?.status ?? 0) >= 500
        );
      },
    });
  }

  /**
   * Creates a no-op logger for when no logger is provided
   */
  private createNoOpLogger(): Logger {
    const noop = () => { /* noop */ };
    return {
      info: noop,
      warn: noop,
      error: noop,
      debug: noop,
      log: noop,
      success: noop,
      prefix: '',
    } as unknown as Logger;
  }

  /**
   * Acquires and manages access tokens from Tuya's OAuth flow
   * Implements token refresh when within TOKEN_EXPIRY_BUFFER_MS of expiry
   */
  async getToken(): Promise<void> {
    // Prevent multiple simultaneous token refresh requests
    if (this.tokenRefreshPromise) {
      return this.tokenRefreshPromise;
    }

    // Check if current token is still valid
    if (this.accessToken && this.tokenExpiry > Date.now() + API_CONFIG.TOKEN_EXPIRY_BUFFER_MS) {
      return;
    }

    // Refresh token is available and token is near expiry
    if (this.refreshToken && this.tokenExpiry <= Date.now() + API_CONFIG.TOKEN_EXPIRY_BUFFER_MS) {
      this.tokenRefreshPromise = this.refreshAccessToken();
      await this.tokenRefreshPromise;
      this.tokenRefreshPromise = null;
      return;
    }

    // Acquire initial token
    this.tokenRefreshPromise = this.acquireInitialToken();
    await this.tokenRefreshPromise;
    this.tokenRefreshPromise = null;
  }

  /**
   * Acquires an initial access token using the OAuth flow
   * POST /v1.0/token?grant_type=1
   */
  private async acquireInitialToken(): Promise<void> {
    try {
      const response = await this.request<TuyaTokenResponse>(
        'POST',
        `/v1.0/token?grant_type=1`,
        {}
      );

      this.accessToken = response.access_token;
      this.refreshToken = response.refresh_token;
      this.tokenExpiry = response.expire_time * 1000; // Convert to milliseconds

      this.logger.debug(
        `[TuyaApi] Initial token acquired, expires at ${new Date(this.tokenExpiry).toISOString()}`
      );
    } catch (error) {
      this.logger.error('[TuyaApi] Failed to acquire initial token:', error);
      throw error;
    }
  }

  /**
   * Refreshes the access token using the refresh token
   * GET /v1.0/token/{refresh_token}
   */
  private async refreshAccessToken(): Promise<void> {
    if (!this.refreshToken) {
      throw new Error('No refresh token available');
    }

    try {
      const response = await this.request<TuyaTokenResponse>(
        'GET',
        `/v1.0/token/${this.refreshToken}`,
        undefined
      );

      this.accessToken = response.access_token;
      this.refreshToken = response.refresh_token;
      this.tokenExpiry = response.expire_time * 1000; // Convert to milliseconds

      this.logger.debug(
        `[TuyaApi] Token refreshed, expires at ${new Date(this.tokenExpiry).toISOString()}`
      );
    } catch (error) {
      this.logger.error('[TuyaApi] Failed to refresh token:', error);
      this.accessToken = null;
      this.refreshToken = null;
      this.tokenExpiry = 0;
      throw error;
    }
  }

  /**
   * Retrieves all devices associated with the user
   * GET /v1.0/users/{userId}/devices
   */
  async getDevices(): Promise<TuyaDevice[]> {
    await this.getToken();

    try {
      const response = await this.request<TuyaDevice[]>(
        'GET',
        `/v1.0/users/${this.userId}/devices`,
        undefined
      );

      this.logger.debug(`[TuyaApi] Retrieved ${response.length} devices`);
      return response;
    } catch (error) {
      this.logger.error('[TuyaApi] Failed to get devices:', error);
      throw error;
    }
  }

  /**
   * Retrieves the current status of a specific device
   * GET /v1.0/devices/{deviceId}/status
   */
  async getDeviceStatus(deviceId: string): Promise<TuyaDeviceStatus[]> {
    await this.getToken();

    try {
      const response = await this.request<TuyaDeviceStatus[]>(
        'GET',
        `/v1.0/devices/${deviceId}/status`,
        undefined
      );

      this.logger.debug(`[TuyaApi] Retrieved status for device ${deviceId}`);
      return response;
    } catch (error) {
      this.logger.error(`[TuyaApi] Failed to get device status for ${deviceId}:`, error);
      throw error;
    }
  }

  /**
   * Sends commands to a device
   * POST /v1.0/devices/{deviceId}/commands
   */
  async sendCommands(
    deviceId: string,
    commands: TuyaDeviceCommand[]
  ): Promise<boolean> {
    await this.getToken();

    const body = { commands };

    try {
      await this.request<null>(
        'POST',
        `/v1.0/devices/${deviceId}/commands`,
        body
      );

      this.logger.debug(
        `[TuyaApi] Sent ${commands.length} command(s) to device ${deviceId}`
      );
      return true;
    } catch (error) {
      this.logger.error(`[TuyaApi] Failed to send commands to device ${deviceId}:`, error);
      throw error;
    }
  }

  /**
   * Retrieves MQTT configuration for real-time device updates
   * POST /v1.0/open-hub/access/config
   */
  async getMqttConfig(): Promise<TuyaMqttConfig> {
    await this.getToken();

    const body = {
      uid: this.userId,
      link_id: randomUUID(),
      link_type: 'mqtt',
      topics: 'device',
    };

    try {
      const response = await this.request<TuyaMqttConfig>(
        'POST',
        '/v1.0/open-hub/access/config',
        body
      );

      this.logger.debug('[TuyaApi] Retrieved MQTT configuration');
      return response;
    } catch (error) {
      this.logger.error('[TuyaApi] Failed to get MQTT config:', error);
      throw error;
    }
  }

  /**
   * Generic request method that handles signing, token refresh, and retries
   * All Tuya API requests require HMAC-SHA256 signing
   */
  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const timestamp = Date.now().toString();
    const nonce = randomUUID();
    const bodyString = body ? JSON.stringify(body) : '';

    // Build the string to sign: method\nsha256(body)\n\nurl
    const bodyHash = createHash('sha256').update(bodyString).digest('hex');
    const stringToSign = `${method}\n${bodyHash}\n\n${path}`;

    // Build the data to sign for HMAC-SHA256
    // HMAC-SHA256(accessSecret, accessId + token + timestamp + nonce + stringToSign)
    const token = this.accessToken || '';
    const dataToSign = `${this.accessId}${token}${timestamp}${nonce}${stringToSign}`;
    const signature = createHmac('sha256', this.accessSecret)
      .update(dataToSign)
      .digest('hex');

    const headers: Record<string, string> = {
      client_id: this.accessId,
      sign: signature.toUpperCase(),
      t: timestamp,
      sign_method: 'HMAC-SHA256',
      nonce: nonce,
      'Content-Type': 'application/json',
    };

    // Add access token to headers if available (not for initial token request)
    if (this.accessToken) {
      headers.access_token = this.accessToken;
    }

    const config: AxiosRequestConfig = {
      method,
      url: path,
      headers,
      data: bodyString || undefined,
    };

    try {
      const response = await this.client.request<TuyaApiResponse<T>>(config);
      const data = response.data;

      if (!data.success) {
        const errorMsg = data.msg || `API error code ${data.code}`;
        this.logger.error(`[TuyaApi] Request failed: ${errorMsg}`);
        throw new Error(`Tuya API Error: ${errorMsg}`);
      }

      return data.result;
    } catch (error) {
      // Handle 401 Unauthorized - token may have expired, try refresh
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        if (this.tokenRefreshRetries >= TuyaApi.MAX_TOKEN_REFRESH_RETRIES) {
          this.logger.error('[TuyaApi] Max token refresh retries exceeded');
          this.tokenRefreshRetries = 0;
          throw error;
        }

        this.tokenRefreshRetries++;
        this.logger.debug(`[TuyaApi] Received 401, token refresh attempt ${this.tokenRefreshRetries}`);
        this.accessToken = null;
        this.refreshToken = null;
        this.tokenExpiry = 0;

        try {
          await this.getToken();
          const result = await this.request<T>(method, path, body);
          this.tokenRefreshRetries = 0;
          return result;
        } catch (refreshError) {
          this.logger.error('[TuyaApi] Token refresh failed, cannot retry request');
          throw refreshError;
        }
      }

      throw error;
    }
  }
}
