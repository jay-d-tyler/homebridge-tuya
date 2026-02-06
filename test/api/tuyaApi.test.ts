// @ts-nocheck
'use strict';

import { describe, it, expect, beforeEach, jest } from '@jest/globals';

// Mock modules before importing TuyaApi
jest.unstable_mockModule('axios', () => ({
  default: {
    create: jest.fn(),
    isAxiosError: jest.fn((error) => error && error.response),
  },
}));

jest.unstable_mockModule('axios-retry', () => ({
  default: jest.fn(),
}));

jest.unstable_mockModule('crypto', () => ({
  createHmac: jest.fn(() => ({
    update: jest.fn().mockReturnThis(),
    digest: jest.fn(() => 'test-signature'),
  })),
  createHash: jest.fn(() => ({
    update: jest.fn().mockReturnThis(),
    digest: jest.fn(() => 'test-hash'),
  })),
  randomUUID: jest.fn(() => 'test-uuid'),
}));

const { TuyaApi } = await import('../../src/api/tuyaApi.js');
const axios = (await import('axios')).default;

describe('TuyaApi', () => {
  let tuyaApi: any;
  let mockClient: any;

  const mockLogger = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
    log: jest.fn(),
    success: jest.fn(),
    prefix: '',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockClient = { request: jest.fn() };
    (axios.create as jest.Mock).mockReturnValue(mockClient);
    tuyaApi = new TuyaApi(
      'test-access-id',
      'test-secret',
      'us',
      'test-user-id',
      mockLogger
    );
  });

  describe('constructor', () => {
    it('should initialize with provided credentials', () => {
      expect(tuyaApi).toBeDefined();
      expect(axios.create).toHaveBeenCalled();
    });

    it('should use default logger if not provided', () => {
      const api = new TuyaApi('id', 'secret', 'us', 'uid');
      expect(api).toBeDefined();
    });

    it('should select correct base URL for region us', () => {
      jest.clearAllMocks();
      mockClient = { request: jest.fn() };
      (axios.create as jest.Mock).mockReturnValue(mockClient);
      new TuyaApi('id', 'secret', 'us', 'uid', mockLogger);
      expect(axios.create).toHaveBeenCalledWith(
        expect.objectContaining({
          baseURL: 'https://openapi.tuyaus.com',
        })
      );
    });

    it('should select correct base URL for region eu', () => {
      jest.clearAllMocks();
      mockClient = { request: jest.fn() };
      (axios.create as jest.Mock).mockReturnValue(mockClient);
      new TuyaApi('id', 'secret', 'eu', 'uid', mockLogger);
      expect(axios.create).toHaveBeenCalledWith(
        expect.objectContaining({
          baseURL: 'https://openapi.tuyaeu.com',
        })
      );
    });
  });

  describe('getToken', () => {
    it('should acquire initial token on first call', async () => {
      const tokenResponse = {
        success: true,
        result: {
          access_token: 'test-token',
          refresh_token: 'test-refresh',
          expire_time: 7200,
          uid: 'test-uid',
        },
        t: Date.now(),
        tid: 'test-tid',
      };

      mockClient.request.mockResolvedValueOnce({ data: tokenResponse });

      await tuyaApi.getToken();

      expect(mockClient.request).toHaveBeenCalled();
      const call = mockClient.request.mock.calls[0][0];
      expect(call.url).toContain('/v1.0/token');
    });

    it('should handle token acquisition failure', async () => {
      const error = new Error('Token request failed');
      mockClient.request.mockRejectedValueOnce(error);

      await expect(tuyaApi.getToken()).rejects.toThrow('Token request failed');
    });

    it('should prevent simultaneous token refresh requests', async () => {
      const tokenResponse = {
        success: true,
        result: {
          access_token: 'test-token',
          refresh_token: 'test-refresh',
          expire_time: 100,
          uid: 'test-uid',
        },
        t: Date.now(),
        tid: 'test-tid',
      };

      mockClient.request.mockResolvedValue({ data: tokenResponse });

      await Promise.all([tuyaApi.getToken(), tuyaApi.getToken()]);
      expect(mockClient.request).toHaveBeenCalled();
    });
  });

  describe('getDevices', () => {
    it('should retrieve devices from API', async () => {
      const tokenResponse = {
        success: true,
        result: {
          access_token: 'test-token',
          refresh_token: 'test-refresh',
          expire_time: 7200,
          uid: 'test-uid',
        },
        t: Date.now(),
        tid: 'test-tid',
      };

      const devicesResponse = {
        success: true,
        result: [
          {
            id: 'device-1',
            name: 'Light 1',
            category: 'dj',
            product_id: 'prod-1',
            product_name: 'Smart Light',
            online: true,
            icon: 'icon-url',
            local_key: 'local-key',
            sub: false,
            uuid: 'uuid-1',
            owner_id: 'owner-1',
            status: [{ code: 'switch_led', value: true }],
          },
        ],
        t: Date.now(),
        tid: 'test-tid',
      };

      mockClient.request.mockResolvedValueOnce({ data: tokenResponse });
      mockClient.request.mockResolvedValueOnce({ data: devicesResponse });

      const devices = await tuyaApi.getDevices();

      expect(devices).toHaveLength(1);
      expect(devices[0].id).toBe('device-1');
      expect(devices[0].name).toBe('Light 1');
    });

    it('should handle device retrieval failure', async () => {
      const tokenResponse = {
        success: true,
        result: {
          access_token: 'test-token',
          refresh_token: 'test-refresh',
          expire_time: 7200,
          uid: 'test-uid',
        },
        t: Date.now(),
        tid: 'test-tid',
      };

      mockClient.request.mockResolvedValueOnce({ data: tokenResponse });
      mockClient.request.mockRejectedValueOnce(new Error('API Error'));

      await expect(tuyaApi.getDevices()).rejects.toThrow('API Error');
    });

    it('should return empty list when no devices', async () => {
      const tokenResponse = {
        success: true,
        result: {
          access_token: 'test-token',
          refresh_token: 'test-refresh',
          expire_time: 7200,
          uid: 'test-uid',
        },
        t: Date.now(),
        tid: 'test-tid',
      };

      const devicesResponse = {
        success: true,
        result: [],
        t: Date.now(),
        tid: 'test-tid',
      };

      mockClient.request.mockResolvedValueOnce({ data: tokenResponse });
      mockClient.request.mockResolvedValueOnce({ data: devicesResponse });

      const devices = await tuyaApi.getDevices();

      expect(devices).toEqual([]);
    });
  });

  describe('getDeviceStatus', () => {
    it('should retrieve status for a device', async () => {
      const tokenResponse = {
        success: true,
        result: {
          access_token: 'test-token',
          refresh_token: 'test-refresh',
          expire_time: 7200,
          uid: 'test-uid',
        },
        t: Date.now(),
        tid: 'test-tid',
      };

      const statusResponse = {
        success: true,
        result: [
          { code: 'switch_led', value: true },
          { code: 'bright_value_v2', value: 500 },
        ],
        t: Date.now(),
        tid: 'test-tid',
      };

      mockClient.request.mockResolvedValueOnce({ data: tokenResponse });
      mockClient.request.mockResolvedValueOnce({ data: statusResponse });

      const status = await tuyaApi.getDeviceStatus('device-1');

      expect(status).toHaveLength(2);
      expect(status[0].code).toBe('switch_led');
      expect(status[0].value).toBe(true);
    });
  });

  describe('sendCommands', () => {
    it('should send commands to a device', async () => {
      const tokenResponse = {
        success: true,
        result: {
          access_token: 'test-token',
          refresh_token: 'test-refresh',
          expire_time: 7200,
          uid: 'test-uid',
        },
        t: Date.now(),
        tid: 'test-tid',
      };

      const commandResponse = {
        success: true,
        result: null,
        t: Date.now(),
        tid: 'test-tid',
      };

      mockClient.request.mockResolvedValueOnce({ data: tokenResponse });
      mockClient.request.mockResolvedValueOnce({ data: commandResponse });

      const result = await tuyaApi.sendCommands('device-1', [
        { code: 'switch_led', value: true },
      ]);

      expect(result).toBe(true);
    });

    it('should handle multiple commands', async () => {
      const tokenResponse = {
        success: true,
        result: {
          access_token: 'test-token',
          refresh_token: 'test-refresh',
          expire_time: 7200,
          uid: 'test-uid',
        },
        t: Date.now(),
        tid: 'test-tid',
      };

      const commandResponse = {
        success: true,
        result: null,
        t: Date.now(),
        tid: 'test-tid',
      };

      mockClient.request.mockResolvedValueOnce({ data: tokenResponse });
      mockClient.request.mockResolvedValueOnce({ data: commandResponse });

      const result = await tuyaApi.sendCommands('device-1', [
        { code: 'switch_led', value: true },
        { code: 'bright_value_v2', value: 500 },
      ]);

      expect(result).toBe(true);
    });

    it('should handle command send failure', async () => {
      const tokenResponse = {
        success: true,
        result: {
          access_token: 'test-token',
          refresh_token: 'test-refresh',
          expire_time: 7200,
          uid: 'test-uid',
        },
        t: Date.now(),
        tid: 'test-tid',
      };

      mockClient.request.mockResolvedValueOnce({ data: tokenResponse });
      mockClient.request.mockRejectedValueOnce(new Error('Send failed'));

      await expect(
        tuyaApi.sendCommands('device-1', [{ code: 'switch_led', value: true }])
      ).rejects.toThrow('Send failed');
    });
  });

  describe('getMqttConfig', () => {
    it('should retrieve MQTT configuration', async () => {
      const tokenResponse = {
        success: true,
        result: {
          access_token: 'test-token',
          refresh_token: 'test-refresh',
          expire_time: 7200,
          uid: 'test-uid',
        },
        t: Date.now(),
        tid: 'test-tid',
      };

      const mqttResponse = {
        success: true,
        result: {
          url: 'wss://mqe.tuyaus.com:8285',
          client_id: 'test-client',
          username: 'test-user',
          password: 'test-pass',
          source_topic: { device: 'test/topic' },
          sink_topic: { device: 'test/sink' },
          expire_time: 3600,
        },
        t: Date.now(),
        tid: 'test-tid',
      };

      mockClient.request.mockResolvedValueOnce({ data: tokenResponse });
      mockClient.request.mockResolvedValueOnce({ data: mqttResponse });

      const config = await tuyaApi.getMqttConfig();

      expect(config.url).toBe('wss://mqe.tuyaus.com:8285');
      expect(config.client_id).toBe('test-client');
    });

    it('should handle MQTT config retrieval failure', async () => {
      const tokenResponse = {
        success: true,
        result: {
          access_token: 'test-token',
          refresh_token: 'test-refresh',
          expire_time: 7200,
          uid: 'test-uid',
        },
        t: Date.now(),
        tid: 'test-tid',
      };

      mockClient.request.mockResolvedValueOnce({ data: tokenResponse });
      mockClient.request.mockRejectedValueOnce(new Error('MQTT config failed'));

      await expect(tuyaApi.getMqttConfig()).rejects.toThrow('MQTT config failed');
    });
  });

  describe('Error handling', () => {
    it('should handle API error responses with msg field', async () => {
      const tokenResponse = {
        success: true,
        result: {
          access_token: 'test-token',
          refresh_token: 'test-refresh',
          expire_time: 7200,
          uid: 'test-uid',
        },
        t: Date.now(),
        tid: 'test-tid',
      };

      const errorResponse = {
        success: false,
        result: null,
        t: Date.now(),
        tid: 'test-tid',
        code: 401,
        msg: 'Invalid token',
      };

      mockClient.request.mockResolvedValueOnce({ data: tokenResponse });
      mockClient.request.mockResolvedValueOnce({ data: errorResponse });

      await expect(tuyaApi.getDevices()).rejects.toThrow('Invalid token');
    });

    it('should log errors appropriately', async () => {
      mockClient.request.mockRejectedValueOnce(new Error('Network error'));

      await expect(tuyaApi.getToken()).rejects.toThrow();
      expect(mockLogger.error).toHaveBeenCalled();
    });
  });
});
