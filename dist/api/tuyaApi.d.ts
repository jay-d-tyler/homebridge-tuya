import type { Logger } from 'homebridge';
import type { TuyaDevice, TuyaDeviceStatus, TuyaDeviceCommand, TuyaMqttConfig } from '../types.js';
/**
 * Tuya Open API v2.0 Client
 *
 * Handles authentication, token management, request signing, and API communication
 * with the Tuya Smart Cloud platform.
 */
export declare class TuyaApi {
    private readonly accessId;
    private readonly accessSecret;
    private readonly region;
    private readonly userId;
    private readonly logger;
    private readonly client;
    private readonly baseUrl;
    private accessToken;
    private refreshToken;
    private tokenExpiry;
    private tokenRefreshPromise;
    private tokenRefreshRetries;
    private static readonly MAX_TOKEN_REFRESH_RETRIES;
    constructor(accessId: string, accessSecret: string, region: string, userId: string, logger?: Logger);
    /**
     * Creates a no-op logger for when no logger is provided
     */
    private createNoOpLogger;
    /**
     * Acquires and manages access tokens from Tuya's OAuth flow
     * Implements token refresh when within TOKEN_EXPIRY_BUFFER_MS of expiry
     */
    getToken(): Promise<void>;
    /**
     * Acquires an initial access token using the OAuth flow
     * POST /v1.0/token?grant_type=1
     */
    private acquireInitialToken;
    /**
     * Refreshes the access token using the refresh token
     * GET /v1.0/token/{refresh_token}
     */
    private refreshAccessToken;
    /**
     * Retrieves all devices associated with the user
     * GET /v1.0/users/{userId}/devices
     */
    getDevices(): Promise<TuyaDevice[]>;
    /**
     * Retrieves the current status of a specific device
     * GET /v1.0/devices/{deviceId}/status
     */
    getDeviceStatus(deviceId: string): Promise<TuyaDeviceStatus[]>;
    /**
     * Sends commands to a device
     * POST /v1.0/devices/{deviceId}/commands
     */
    sendCommands(deviceId: string, commands: TuyaDeviceCommand[]): Promise<boolean>;
    /**
     * Retrieves MQTT configuration for real-time device updates
     * POST /v1.0/open-hub/access/config
     */
    getMqttConfig(): Promise<TuyaMqttConfig>;
    /**
     * Generic request method that handles signing, token refresh, and retries
     * All Tuya API requests require HMAC-SHA256 signing
     */
    private request;
}
