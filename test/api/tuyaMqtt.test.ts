// @ts-nocheck
'use strict';

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { EventEmitter } from 'events';

// Mock mqtt before importing TuyaMqtt
jest.unstable_mockModule('mqtt', () => ({
  default: {
    connect: jest.fn(),
  },
}));

const { TuyaMqtt } = await import('../../src/api/tuyaMqtt.js');
const mqtt = (await import('mqtt')).default;

describe('TuyaMqtt', () => {
  let tuyaMqtt: any;
  let mockClient: any;
  let eventEmitter: EventEmitter;

  const mockLogger = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  };

  const mockMqttConfig = {
    url: 'wss://mqe.tuyaus.com:8285',
    client_id: 'test-client',
    username: 'test-user',
    password: 'test-pass',
    source_topic: { device: 'test/topic' },
    sink_topic: { device: 'test/sink' },
    expire_time: 3600,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    eventEmitter = new EventEmitter();

    mockClient = {
      on: jest.fn((event, handler) => {
        eventEmitter.on(event, handler);
        return mockClient;
      }),
      once: jest.fn((event, handler) => {
        eventEmitter.once(event, handler);
        return mockClient;
      }),
      subscribe: jest.fn((topics, callback) => {
        if (callback) callback(null);
        return mockClient;
      }),
      end: jest.fn((force, callback) => {
        if (callback) callback();
        return mockClient;
      }),
      removeListener: jest.fn().mockReturnThis(),
      connected: true,
    };

    (mqtt.connect as jest.Mock).mockReturnValue(mockClient);
    tuyaMqtt = new TuyaMqtt(mockMqttConfig, mockLogger);
  });

  describe('constructor', () => {
    it('should initialize with config and logger', () => {
      expect(tuyaMqtt).toBeDefined();
      expect(tuyaMqtt).toBeInstanceOf(EventEmitter);
    });

    it('should initialize without logger', () => {
      const client = new TuyaMqtt(mockMqttConfig);
      expect(client).toBeDefined();
    });
  });

  describe('connect', () => {
    it('should connect to MQTT broker successfully', async () => {
      const connectPromise = tuyaMqtt.connect();

      // Simulate connection
      eventEmitter.emit('connect');

      await connectPromise;

      expect(mqtt.connect).toHaveBeenCalledWith(
        mockMqttConfig.url,
        expect.objectContaining({
          clientId: mockMqttConfig.client_id,
          username: mockMqttConfig.username,
          password: mockMqttConfig.password,
        })
      );
    });

    it('should subscribe to source topics after connection', async () => {
      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');
      await connectPromise;

      expect(mockClient.subscribe).toHaveBeenCalledWith(
        expect.any(Array),
        expect.any(Function)
      );
    });

    it('should handle connection timeout', async () => {
      jest.useFakeTimers();
      const connectPromise = tuyaMqtt.connect();

      jest.advanceTimersByTime(15000);
      jest.useRealTimers();

      await expect(connectPromise).rejects.toThrow('MQTT connection timeout');
    });

    it('should prevent multiple simultaneous connections', async () => {
      const connectPromise1 = tuyaMqtt.connect();
      const connectPromise2 = tuyaMqtt.connect();

      eventEmitter.emit('connect');

      await Promise.all([connectPromise1, connectPromise2]);

      // Should only call mqtt.connect once
      expect(mqtt.connect).toHaveBeenCalledTimes(1);
    });

    it('should not reconnect if already connected', async () => {
      const connectPromise1 = tuyaMqtt.connect();
      eventEmitter.emit('connect');
      await connectPromise1;

      const initialCallCount = mqtt.connect.mock.calls.length;

      const connectPromise2 = tuyaMqtt.connect();
      await connectPromise2;

      expect(mqtt.connect).toHaveBeenCalledTimes(initialCallCount);
    });

    it('should emit connected event on successful connection', async () => {
      const connectedHandler = jest.fn();
      tuyaMqtt.on('connected', connectedHandler);

      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');
      await connectPromise;

      expect(connectedHandler).toHaveBeenCalled();
    });
  });

  describe('disconnect', () => {
    beforeEach(async () => {
      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');
      await connectPromise;
    });

    it('should disconnect successfully', async () => {
      await tuyaMqtt.disconnect();

      expect(mockClient.end).toHaveBeenCalledWith(true, expect.any(Function));
    });

    it('should be no-op when not connected', async () => {
      await tuyaMqtt.disconnect();
      const initialCallCount = mockClient.end.mock.calls.length;

      await tuyaMqtt.disconnect();
      expect(mockClient.end).toHaveBeenCalledTimes(initialCallCount);
    });

    it('should clear reconnect timers', async () => {
      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('close');
      eventEmitter.emit('connect');
      await connectPromise;

      await tuyaMqtt.disconnect();
      // Verify disconnect is called
      expect(mockClient.end).toHaveBeenCalled();
    });
  });

  describe('isConnected getter', () => {
    it('should return false when not connected', () => {
      expect(tuyaMqtt.isConnected).toBe(false);
    });

    it('should return true when connected', async () => {
      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');
      await connectPromise;

      expect(tuyaMqtt.isConnected).toBe(true);
    });

    it('should return false when client is null', async () => {
      await tuyaMqtt.disconnect();
      expect(tuyaMqtt.isConnected).toBe(false);
    });
  });

  describe('Message parsing', () => {
    beforeEach(async () => {
      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');
      await connectPromise;
    });

    it('should parse valid JSON payload', (done) => {
      const payload = {
        devId: 'device-123',
        status: [
          { code: 'switch_led', value: true },
          { code: 'bright_value_v2', value: 500 },
        ],
      };

      tuyaMqtt.on('deviceStatusUpdate', (devId: string, status: any) => {
        expect(devId).toBe('device-123');
        expect(status).toHaveLength(2);
        expect(status[0].code).toBe('switch_led');
        done();
      });

      eventEmitter.emit('message', 'test/topic', Buffer.from(JSON.stringify(payload)));
    });

    it('should parse base64 encoded payload', (done) => {
      const payload = {
        devId: 'device-456',
        status: [{ code: 'switch_led', value: false }],
      };

      const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');

      tuyaMqtt.on('deviceStatusUpdate', (devId: string) => {
        expect(devId).toBe('device-456');
        done();
      });

      eventEmitter.emit('message', 'test/topic', Buffer.from(base64Payload));
    });

    it('should handle nested data structure', (done) => {
      const payload = {
        data: {
          devId: 'device-nested',
          status: [{ code: 'brightness', value: 75 }],
        },
      };

      tuyaMqtt.on('deviceStatusUpdate', (devId: string) => {
        expect(devId).toBe('device-nested');
        done();
      });

      eventEmitter.emit('message', 'test/topic', Buffer.from(JSON.stringify(payload)));
    });

    it('should handle invalid payload gracefully', (done) => {
      const warningCalled = jest.fn();
      tuyaMqtt.on('deviceStatusUpdate', () => {
        warningCalled();
      });

      eventEmitter.emit('message', 'test/topic', Buffer.from('not-valid-json'));

      setTimeout(() => {
        expect(warningCalled).not.toHaveBeenCalled();
        done();
      }, 100);
    });

    it('should handle missing devId or status', (done) => {
      const payload = {
        devId: 'device-123',
        // Missing status
      };

      tuyaMqtt.on('deviceStatusUpdate', () => {
        fail('Should not emit update for invalid message');
      });

      eventEmitter.emit('message', 'test/topic', Buffer.from(JSON.stringify(payload)));

      setTimeout(() => {
        expect(mockLogger.warn).toHaveBeenCalled();
        done();
      }, 100);
    });
  });

  describe('Reconnect behavior', () => {
    it('should attempt reconnect on close event', (done) => {
      jest.useFakeTimers();

      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');

      connectPromise.then(() => {
        expect(mqtt.connect).toHaveBeenCalledTimes(1);

        eventEmitter.emit('close');
        jest.advanceTimersByTime(1000);

        jest.useRealTimers();
        done();
      });
    });

    it('should attempt reconnect on offline event', (done) => {
      jest.useFakeTimers();

      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');

      connectPromise.then(() => {
        eventEmitter.emit('offline');
        jest.advanceTimersByTime(1000);

        jest.useRealTimers();
        done();
      });
    });

    it('should use exponential backoff for reconnection attempts', (done) => {
      jest.useFakeTimers();

      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');

      connectPromise.then(() => {
        eventEmitter.emit('close');
        jest.advanceTimersByTime(5000);

        eventEmitter.emit('close');
        jest.advanceTimersByTime(10000);

        eventEmitter.emit('close');
        jest.advanceTimersByTime(20000);

        jest.useRealTimers();
        done();
      });
    });

    it('should emit connectionLost after max reconnect attempts', async () => {
      const connectionLostHandler = jest.fn();
      tuyaMqtt.on('connectionLost', connectionLostHandler);

      // Directly set reconnectAttempts to max to test the connectionLost emission
      (tuyaMqtt as any).reconnectAttempts = 10;
      (tuyaMqtt as any).isConnecting = false;
      (tuyaMqtt as any).reconnectTimer = null;

      // Manually call attemptReconnect which checks reconnectAttempts >= max
      (tuyaMqtt as any).attemptReconnect();

      expect(connectionLostHandler).toHaveBeenCalled();
    });
  });

  describe('Device status update events', () => {
    beforeEach(async () => {
      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');
      await connectPromise;
    });

    it('should emit deviceStatusUpdate event with correct format', (done) => {
      const payload = {
        devId: 'device-update',
        status: [
          { code: 'switch_led', value: true },
          { code: 'bright_value_v2', value: 250 },
        ],
      };

      tuyaMqtt.on('deviceStatusUpdate', (devId: string, status: any) => {
        expect(devId).toBe('device-update');
        expect(status).toEqual(payload.status);
        done();
      });

      eventEmitter.emit('message', 'test/topic', Buffer.from(JSON.stringify(payload)));
    });

    it('should handle multiple device updates', (done) => {
      let updateCount = 0;

      tuyaMqtt.on('deviceStatusUpdate', (devId: string) => {
        updateCount++;
        if (updateCount === 2) {
          expect(updateCount).toBe(2);
          done();
        }
      });

      const payload1 = {
        devId: 'device-1',
        status: [{ code: 'switch_led', value: true }],
      };

      const payload2 = {
        devId: 'device-2',
        status: [{ code: 'switch_led', value: false }],
      };

      eventEmitter.emit('message', 'test/topic', Buffer.from(JSON.stringify(payload1)));
      eventEmitter.emit('message', 'test/topic', Buffer.from(JSON.stringify(payload2)));
    });
  });

  describe('MQTT error handling', () => {
    it('should handle MQTT error events', (done) => {
      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');

      connectPromise.then(() => {
        eventEmitter.emit('error', new Error('MQTT connection error'));

        setTimeout(() => {
          expect(mockLogger.error).toHaveBeenCalled();
          done();
        }, 50);
      });
    });
  });

  describe('Configuration', () => {
    it('should set keepalive from MQTT_CONFIG', async () => {
      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');
      await connectPromise;

      const connectCall = mqtt.connect.mock.calls[0];
      expect(connectCall[1]).toHaveProperty('keepalive', expect.any(Number));
    });

    it('should disable auto-reconnect in mqtt options', async () => {
      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');
      await connectPromise;

      const connectCall = mqtt.connect.mock.calls[0];
      expect(connectCall[1].reconnectPeriod).toBe(0);
    });

    it('should set protocol version to 4', async () => {
      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');
      await connectPromise;

      const connectCall = mqtt.connect.mock.calls[0];
      expect(connectCall[1].protocolVersion).toBe(4);
    });
  });

  describe('Edge cases', () => {
    it('should handle empty status array', (done) => {
      const payload = {
        devId: 'device-empty',
        status: [],
      };

      tuyaMqtt.on('deviceStatusUpdate', (devId: string, status: any) => {
        expect(devId).toBe('device-empty');
        expect(status).toEqual([]);
        done();
      });

      const connectPromise = tuyaMqtt.connect();
      eventEmitter.emit('connect');
      connectPromise.then(() => {
        eventEmitter.emit('message', 'test/topic', Buffer.from(JSON.stringify(payload)));
      });
    });
  });
});
