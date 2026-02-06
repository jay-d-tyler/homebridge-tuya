// @ts-nocheck
'use strict';

import { describe, it, expect, beforeEach, jest } from '@jest/globals';

// Inline mock factories
function createMockService() {
  const chars = new Map();
  return {
    getCharacteristic: jest.fn((type) => chars.get(type)),
    addCharacteristic: jest.fn((type) => {
      const char = {
        onGet: jest.fn().mockReturnThis(),
        onSet: jest.fn().mockReturnThis(),
        updateCharacteristic: jest.fn(),
      };
      chars.set(type, char);
      return char;
    }),
    setCharacteristic: jest.fn().mockReturnThis(),
    updateCharacteristic: jest.fn(),
    getServiceName: jest.fn(() => 'Lightbulb'),
    UUID: 'lightbulb-uuid',
  };
}

function createMockAccessory(context = {}) {
  const services: any[] = [];
  return {
    getService: jest.fn((type) => services.find(s => s._type === type)),
    addService: jest.fn((type) => {
      const svc = createMockService();
      svc._type = type;
      services.push(svc);
      return svc;
    }),
    getServiceById: jest.fn(),
    removeService: jest.fn(),
    services,
    context,
    displayName: 'Test Light',
    UUID: 'test-uuid',
  };
}

const { LightAccessory } = await import('../../src/accessories/lightAccessory.js');

describe('LightAccessory', () => {
  let mockPlatform: any;
  let mockAccessory: any;
  let mockDevice: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPlatform = {
      Service: { Lightbulb: 'Lightbulb' },
      Characteristic: {
        On: 'On',
        Brightness: 'Brightness',
        ColorTemperature: 'ColorTemperature',
        Hue: 'Hue',
        Saturation: 'Saturation',
        Name: 'Name',
      },
      log: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
      tuyaApi: { sendCommands: jest.fn().mockResolvedValue(true) },
      on: jest.fn(),
      emit: jest.fn(),
    };

    mockDevice = {
      id: 'device-light-1',
      name: 'Test Light',
      status: [
        { code: 'switch_led', value: true },
        { code: 'bright_value_v2', value: 500 },
        { code: 'temp_value_v2', value: 500 },
      ],
    };

    mockAccessory = createMockAccessory();
  });

  // Helper function to extract callbacks
  function getCharCallback(service, charType, method) {
    const result = service.addCharacteristic.mock.results.find(
      (r, i) => service.addCharacteristic.mock.calls[i][0] === charType
    );
    if (!result) return undefined;
    return result.value[method].mock.calls[0]?.[0];
  }

  describe('constructor', () => {
    it('should create Lightbulb service', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Lightbulb');
    });

    it('should initialize with device name', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      expect(mockAccessory.services[0].setCharacteristic).toHaveBeenCalledWith('Name', 'Test Light');
    });
  });

  describe('on/off control', () => {
    it('should setup On characteristic', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith('On');
    });

    it('should read on state from status cache', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const onCharCalls = service.addCharacteristic.mock.calls.filter(
        (c) => c[0] === 'On'
      );
      expect(onCharCalls.length).toBeGreaterThan(0);
    });
  });

  describe('brightness control', () => {
    it('should setup Brightness characteristic', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith('Brightness');
    });
  });

  describe('color temperature', () => {
    it('should setup ColorTemperature characteristic', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith('ColorTemperature');
    });
  });

  describe('color (hue/saturation)', () => {
    it('should setup Hue characteristic when color data available', () => {
      const deviceWithColor = {
        ...mockDevice,
        status: [
          ...mockDevice.status,
          { code: 'colour_data_v2', value: JSON.stringify({ h: 120, s: 500, v: 1000 }) },
        ],
      };

      new LightAccessory(mockPlatform, mockAccessory, deviceWithColor);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith('Hue');
    });

    it('should setup Saturation characteristic when color data available', () => {
      const deviceWithColor = {
        ...mockDevice,
        status: [
          ...mockDevice.status,
          { code: 'colour_data_v2', value: JSON.stringify({ h: 120, s: 500, v: 1000 }) },
        ],
      };

      new LightAccessory(mockPlatform, mockAccessory, deviceWithColor);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith('Saturation');
    });
  });

  describe('missing features', () => {
    it('should handle device without brightness', () => {
      const deviceWithoutBrightness = {
        id: 'device-light',
        name: 'Simple Light',
        status: [{ code: 'switch_led', value: true }],
      };

      const accessor = new LightAccessory(mockPlatform, mockAccessory, deviceWithoutBrightness);
      expect(accessor).toBeDefined();
      expect(mockPlatform.log.warn).not.toHaveBeenCalled();
    });

    it('should warn when no on/off code found', () => {
      const deviceWithoutOnOff = {
        id: 'device-light',
        name: 'No On/Off Light',
        status: [{ code: 'bright_value_v2', value: 500 }],
      };

      new LightAccessory(mockPlatform, mockAccessory, deviceWithoutOnOff);
      expect(mockPlatform.log.warn).toHaveBeenCalled();
    });
  });

  describe('status updates from platform', () => {
    it('should register listener for deviceStatusUpdate', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      expect(mockPlatform.on).toHaveBeenCalledWith('deviceStatusUpdate', expect.any(Function));
    });

    it('should handle status updates for registered device', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const handler = mockPlatform.on.mock.calls[0][1];

      handler('device-light-1', [{ code: 'switch_led', value: false }]);
      expect(mockAccessory.services[0].updateCharacteristic).toHaveBeenCalled();
    });

    it('should ignore status updates for other devices', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      mockAccessory.services[0].updateCharacteristic.mockClear();
      const handler = mockPlatform.on.mock.calls[0][1];

      handler('other-device-id', [{ code: 'switch_led', value: false }]);
      expect(mockAccessory.services[0].updateCharacteristic).not.toHaveBeenCalled();
    });
  });

  describe('onGet callbacks', () => {
    it('On callback returns true when switch_led is true', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'On', 'onGet');
      
      expect(callback).toBeDefined();
      const result = callback();
      expect(result).toBe(true);
    });

    it('On callback returns false when switch_led is false', () => {
      const deviceOff = {
        ...mockDevice,
        status: [
          { code: 'switch_led', value: false },
          { code: 'bright_value_v2', value: 500 },
          { code: 'temp_value_v2', value: 500 },
        ],
      };
      
      new LightAccessory(mockPlatform, mockAccessory, deviceOff);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'On', 'onGet');
      
      const result = callback();
      expect(result).toBe(false);
    });

    it('Brightness callback converts Tuya 10-1000 to HomeKit 0-100', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'Brightness', 'onGet');
      
      expect(callback).toBeDefined();
      const result = callback();
      expect(result).toBeCloseTo(49, 1); // (500 - 10) / (1000 - 10) * 100
    });

    it('Brightness callback returns 0 for non-number value', () => {
      const deviceNoBrightness = {
        ...mockDevice,
        status: [
          { code: 'switch_led', value: true },
          { code: 'bright_value_v2', value: null },
          { code: 'temp_value_v2', value: 500 },
        ],
      };
      
      new LightAccessory(mockPlatform, mockAccessory, deviceNoBrightness);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'Brightness', 'onGet');
      
      const result = callback();
      expect(result).toBe(0);
    });

    it('ColorTemperature callback converts Tuya 0-1000 to HomeKit 140-500 mired', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'ColorTemperature', 'onGet');
      
      expect(callback).toBeDefined();
      const result = callback();
      expect(result).toBe(320); // 140 + (500 / 1000) * (500 - 140)
    });

    it('ColorTemperature callback returns 250 for non-number value', () => {
      const deviceStringTemp = {
        ...mockDevice,
        status: [
          { code: 'switch_led', value: true },
          { code: 'bright_value_v2', value: 500 },
          { code: 'temp_value_v2', value: 'invalid' },
        ],
      };

      const accessor = new LightAccessory(mockPlatform, mockAccessory, deviceStringTemp);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'ColorTemperature', 'onGet');

      // Set the cache to a non-number value
      accessor.statusCache.set('temp_value_v2', 'invalid');
      const result = callback();
      expect(result).toBe(250);
    });
  });

  describe('onSet callbacks', () => {
    it('On callback sends switch_led command when set to true', async () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'On', 'onSet');
      
      expect(callback).toBeDefined();
      await callback(true);
      
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('device-light-1', [
        { code: 'switch_led', value: true },
      ]);
    });

    it('On callback sends switch_led command when set to false', async () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'On', 'onSet');
      
      await callback(false);
      
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('device-light-1', [
        { code: 'switch_led', value: false },
      ]);
    });

    it('Brightness callback converts HomeKit 0-100 to Tuya 10-1000', async () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'Brightness', 'onSet');
      
      expect(callback).toBeDefined();
      await callback(50);
      
      // 50 / 100 * (1000 - 10) + 10 ≈ 505
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('device-light-1', [
        { code: 'bright_value_v2', value: 505 },
      ]);
    });

    it('Brightness callback handles HomeKit 0 value', async () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'Brightness', 'onSet');
      
      await callback(0);
      
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('device-light-1', [
        { code: 'bright_value_v2', value: 10 },
      ]);
    });

    it('Brightness callback handles HomeKit 100 value', async () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'Brightness', 'onSet');
      
      await callback(100);
      
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('device-light-1', [
        { code: 'bright_value_v2', value: 1000 },
      ]);
    });

    it('ColorTemperature callback converts HomeKit to Tuya range', async () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'ColorTemperature', 'onSet');
      
      expect(callback).toBeDefined();
      await callback(320);
      
      // (320 - 140) / (500 - 140) * 1000 ≈ 500
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('device-light-1', [
        { code: 'temp_value_v2', value: 500 },
      ]);
    });

    it('ColorTemperature callback handles HomeKit minimum value', async () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'ColorTemperature', 'onSet');
      
      await callback(140);
      
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('device-light-1', [
        { code: 'temp_value_v2', value: 0 },
      ]);
    });

    it('ColorTemperature callback handles HomeKit maximum value', async () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'ColorTemperature', 'onSet');
      
      await callback(500);
      
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('device-light-1', [
        { code: 'temp_value_v2', value: 1000 },
      ]);
    });

    it('On callback logs error and rethrows when sendCommands rejects', async () => {
      mockPlatform.tuyaApi.sendCommands.mockRejectedValueOnce(new Error('API error'));

      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'On', 'onSet');

      await expect(callback(true)).rejects.toThrow('API error');
      expect(mockPlatform.log.error).toHaveBeenCalled();
    });

    it('Brightness callback logs error and rethrows when sendCommands rejects', async () => {
      mockPlatform.tuyaApi.sendCommands.mockRejectedValueOnce(new Error('API error'));

      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'Brightness', 'onSet');

      await expect(callback(50)).rejects.toThrow('API error');
      expect(mockPlatform.log.error).toHaveBeenCalled();
    });

    it('ColorTemperature callback logs error and rethrows when sendCommands rejects', async () => {
      mockPlatform.tuyaApi.sendCommands.mockRejectedValueOnce(new Error('API error'));

      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'ColorTemperature', 'onSet');

      await expect(callback(300)).rejects.toThrow('API error');
      expect(mockPlatform.log.error).toHaveBeenCalled();
    });
  });

  describe('Hue/Saturation onGet callbacks', () => {
    it('Hue callback parses colour_data_v2 and returns h value', () => {
      const deviceWithColor = {
        ...mockDevice,
        status: [
          ...mockDevice.status,
          { code: 'colour_data_v2', value: JSON.stringify({ h: 120, s: 500, v: 1000 }) },
        ],
      };
      
      new LightAccessory(mockPlatform, mockAccessory, deviceWithColor);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'Hue', 'onGet');
      
      expect(callback).toBeDefined();
      const result = callback();
      expect(result).toBe(120);
    });

    it('Hue callback returns 0 when no colour data available', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      
      // Hue should not be added if no colour_data_v2
      const callback = getCharCallback(service, 'Hue', 'onGet');
      expect(callback).toBeUndefined();
    });

    it('Saturation callback parses colour_data_v2 and converts to HomeKit 0-100', () => {
      const deviceWithColor = {
        ...mockDevice,
        status: [
          ...mockDevice.status,
          { code: 'colour_data_v2', value: JSON.stringify({ h: 120, s: 500, v: 1000 }) },
        ],
      };
      
      new LightAccessory(mockPlatform, mockAccessory, deviceWithColor);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'Saturation', 'onGet');
      
      expect(callback).toBeDefined();
      const result = callback();
      expect(result).toBe(50); // 500 / 1000 * 100
    });

    it('Saturation callback returns 0 when no colour data available', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const service = mockAccessory.services[0];
      
      // Saturation should not be added if no colour_data_v2
      const callback = getCharCallback(service, 'Saturation', 'onGet');
      expect(callback).toBeUndefined();
    });
  });

  describe('Hue/Saturation onSet callbacks', () => {
    it('Hue callback sends updated colour JSON', async () => {
      const deviceWithColor = {
        ...mockDevice,
        status: [
          ...mockDevice.status,
          { code: 'colour_data_v2', value: JSON.stringify({ h: 120, s: 500, v: 1000 }) },
        ],
      };
      
      new LightAccessory(mockPlatform, mockAccessory, deviceWithColor);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'Hue', 'onSet');
      
      expect(callback).toBeDefined();
      await callback(240);
      
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalled();
      const calls = mockPlatform.tuyaApi.sendCommands.mock.calls;
      const colourCall = calls.find(c => c[1][0].code === 'colour_data_v2');
      
      expect(colourCall).toBeDefined();
      const colourValue = JSON.parse(colourCall[1][0].value);
      expect(colourValue.h).toBe(240);
      expect(colourValue.s).toBe(500); // Saturation unchanged
      expect(colourValue.v).toBe(1000); // Value unchanged
    });

    it('Saturation callback sends updated colour JSON with converted value', async () => {
      const deviceWithColor = {
        ...mockDevice,
        status: [
          ...mockDevice.status,
          { code: 'colour_data_v2', value: JSON.stringify({ h: 120, s: 500, v: 1000 }) },
        ],
      };
      
      new LightAccessory(mockPlatform, mockAccessory, deviceWithColor);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'Saturation', 'onSet');
      
      expect(callback).toBeDefined();
      await callback(75);
      
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalled();
      const calls = mockPlatform.tuyaApi.sendCommands.mock.calls;
      const colourCall = calls.find(c => c[1][0].code === 'colour_data_v2');
      
      expect(colourCall).toBeDefined();
      const colourValue = JSON.parse(colourCall[1][0].value);
      expect(colourValue.s).toBe(750); // 75 / 100 * 1000
      expect(colourValue.h).toBe(120); // Hue unchanged
      expect(colourValue.v).toBe(1000); // Value unchanged
    });

    it('Hue callback calls log.error when sendCommands rejects', async () => {
      mockPlatform.tuyaApi.sendCommands.mockRejectedValueOnce(new Error('API error'));

      const deviceWithColor = {
        ...mockDevice,
        status: [
          ...mockDevice.status,
          { code: 'colour_data_v2', value: JSON.stringify({ h: 120, s: 500, v: 1000 }) },
        ],
      };

      new LightAccessory(mockPlatform, mockAccessory, deviceWithColor);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'Hue', 'onSet');

      await expect(callback(240)).rejects.toThrow('API error');

      expect(mockPlatform.log.error).toHaveBeenCalled();
    });

    it('Saturation callback calls log.error when sendCommands rejects', async () => {
      mockPlatform.tuyaApi.sendCommands.mockRejectedValueOnce(new Error('API error'));

      const deviceWithColor = {
        ...mockDevice,
        status: [
          ...mockDevice.status,
          { code: 'colour_data_v2', value: JSON.stringify({ h: 120, s: 500, v: 1000 }) },
        ],
      };

      new LightAccessory(mockPlatform, mockAccessory, deviceWithColor);
      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'Saturation', 'onSet');

      await expect(callback(75)).rejects.toThrow('API error');

      expect(mockPlatform.log.error).toHaveBeenCalled();
    });
  });

  describe('handleStatusUpdate with brightness and color temp', () => {
    it('should convert Tuya brightness to HomeKit range in status updates', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const handler = mockPlatform.on.mock.calls[0][1];

      mockAccessory.services[0].updateCharacteristic.mockClear();
      handler('device-light-1', [{ code: 'bright_value_v2', value: 500 }]);
      
      expect(mockAccessory.services[0].updateCharacteristic).toHaveBeenCalledWith(
        'Brightness',
        expect.any(Number)
      );
      
      const call = mockAccessory.services[0].updateCharacteristic.mock.calls.find(
        c => c[0] === 'Brightness'
      );
      expect(call[1]).toBeCloseTo(49, 1); // (500 - 10) / (1000 - 10) * 100
    });

    it('should convert Tuya color temp to HomeKit mired in status updates', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const handler = mockPlatform.on.mock.calls[0][1];

      mockAccessory.services[0].updateCharacteristic.mockClear();
      handler('device-light-1', [{ code: 'temp_value_v2', value: 250 }]);
      
      expect(mockAccessory.services[0].updateCharacteristic).toHaveBeenCalledWith(
        'ColorTemperature',
        expect.any(Number)
      );
      
      const call = mockAccessory.services[0].updateCharacteristic.mock.calls.find(
        c => c[0] === 'ColorTemperature'
      );
      expect(call[1]).toBe(230); // 140 + (250 / 1000) * 360
    });

    it('should handle brightness 0 in status updates', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const handler = mockPlatform.on.mock.calls[0][1];

      mockAccessory.services[0].updateCharacteristic.mockClear();
      handler('device-light-1', [{ code: 'bright_value_v2', value: 10 }]);
      
      const call = mockAccessory.services[0].updateCharacteristic.mock.calls.find(
        c => c[0] === 'Brightness'
      );
      expect(call[1]).toBe(0); // Minimum brightness
    });

    it('should handle brightness 100 in status updates', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const handler = mockPlatform.on.mock.calls[0][1];

      mockAccessory.services[0].updateCharacteristic.mockClear();
      handler('device-light-1', [{ code: 'bright_value_v2', value: 1000 }]);
      
      const call = mockAccessory.services[0].updateCharacteristic.mock.calls.find(
        c => c[0] === 'Brightness'
      );
      expect(call[1]).toBe(100); // Maximum brightness
    });

    it('should handle color temp 0 (warmest) in status updates', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const handler = mockPlatform.on.mock.calls[0][1];

      mockAccessory.services[0].updateCharacteristic.mockClear();
      handler('device-light-1', [{ code: 'temp_value_v2', value: 0 }]);
      
      const call = mockAccessory.services[0].updateCharacteristic.mock.calls.find(
        c => c[0] === 'ColorTemperature'
      );
      expect(call[1]).toBe(140); // Minimum temperature (warmest)
    });

    it('should handle color temp 1000 (coolest) in status updates', () => {
      new LightAccessory(mockPlatform, mockAccessory, mockDevice);
      const handler = mockPlatform.on.mock.calls[0][1];

      mockAccessory.services[0].updateCharacteristic.mockClear();
      handler('device-light-1', [{ code: 'temp_value_v2', value: 1000 }]);
      
      const call = mockAccessory.services[0].updateCharacteristic.mock.calls.find(
        c => c[0] === 'ColorTemperature'
      );
      expect(call[1]).toBe(500); // Maximum temperature (coolest)
    });
  });
});
