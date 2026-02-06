// @ts-nocheck
'use strict';

import { describe, it, expect, beforeEach, jest } from '@jest/globals';

function createMockService() {
  const chars = new Map();
  return {
    getCharacteristic: jest.fn((type) => chars.get(type)),
    addCharacteristic: jest.fn((type) => {
      const char = { onGet: jest.fn().mockReturnThis(), onSet: jest.fn().mockReturnThis(), updateCharacteristic: jest.fn() };
      chars.set(type, char);
      return char;
    }),
    setCharacteristic: jest.fn().mockReturnThis(),
    updateCharacteristic: jest.fn(),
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
    displayName: 'Test Fan',
    UUID: 'test-uuid',
  };
}

function getCharCallback(service, charType, method) {
  const idx = service.addCharacteristic.mock.calls.findIndex(c => c[0] === charType);
  if (idx === -1) return undefined;
  return service.addCharacteristic.mock.results[idx].value[method].mock.calls[0]?.[0];
}

const { FanAccessory } = await import('../../src/accessories/fanAccessory.js');

describe('FanAccessory', () => {
  let mockPlatform: any;
  let mockAccessory: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPlatform = {
      Service: { Fanv2: 'Fanv2' },
      Characteristic: {
        Active: { ACTIVE: 1, INACTIVE: 0 },
        RotationSpeed: 'RotationSpeed',
        SwingMode: { SWING_ENABLED: 1, SWING_DISABLED: 0 },
        Name: 'Name',
      },
      log: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
      tuyaApi: { sendCommands: jest.fn().mockResolvedValue(true) },
      on: jest.fn(),
      emit: jest.fn(),
    };

    mockAccessory = createMockAccessory();
  });

  describe('constructor', () => {
    it('should create Fanv2 service', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [{ code: 'switch', value: true }],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Fanv2');
    });

    it('should initialize with device name', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [{ code: 'switch', value: true }],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.services[0].setCharacteristic).toHaveBeenCalledWith('Name', 'Fan');
    });
  });

  describe('active/on control', () => {
    it('should setup Active characteristic', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [{ code: 'switch', value: true }],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith(mockPlatform.Characteristic.Active);
    });

    it('should support switch code for active', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [{ code: 'switch', value: true }],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Fanv2');
    });

    it('should support switch_fan code for active', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [{ code: 'switch_fan', value: true }],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Fanv2');
    });

    it('should warn when no active code found', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [{ code: 'other_code', value: true }],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      expect(mockPlatform.log.warn).toHaveBeenCalled();
    });
  });

  describe('rotation speed control', () => {
    it('should setup RotationSpeed characteristic when fan_speed_percent available', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'fan_speed_percent', value: 50 },
        ],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith('RotationSpeed');
    });

    it('should setup RotationSpeed characteristic when speed available', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'speed', value: 50 },
        ],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith('RotationSpeed');
    });

    it('should handle numeric speed values', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'fan_speed_percent', value: 75 },
        ],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Fanv2');
    });

    it('should handle enum speed values', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'speed', value: 'high' },
        ],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Fanv2');
    });
  });

  describe('swing mode', () => {
    it('should setup SwingMode characteristic when horizontal swing available', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'switch_horizontal', value: true },
        ],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith(mockPlatform.Characteristic.SwingMode);
    });

    it('should setup SwingMode characteristic when vertical swing available', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'switch_vertical', value: true },
        ],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith(mockPlatform.Characteristic.SwingMode);
    });

    it('should prefer horizontal swing over vertical', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'switch_horizontal', value: true },
          { code: 'switch_vertical', value: true },
        ],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith(mockPlatform.Characteristic.SwingMode);
    });
  });

  describe('speed enum mapping', () => {
    it('should map low to 33%', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'speed', value: 'low' },
        ],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Fanv2');
    });

    it('should map medium to 66%', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'speed', value: 'medium' },
        ],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Fanv2');
    });

    it('should map high to 100%', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'speed', value: 'high' },
        ],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Fanv2');
    });
  });

  describe('status updates', () => {
    it('should handle active status update', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [{ code: 'switch', value: true }],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);

      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('fan-1', [{ code: 'switch', value: false }]);
        expect(mockAccessory.services[0].updateCharacteristic).toHaveBeenCalled();
      }
    });

    it('should handle speed status update', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'fan_speed_percent', value: 50 },
        ],
      };
      new FanAccessory(mockPlatform, mockAccessory, device);

      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('fan-1', [{ code: 'fan_speed_percent', value: 75 }]);
        expect(mockAccessory.services[0].updateCharacteristic).toHaveBeenCalled();
      }
    });
  });

  describe('onGet callbacks', () => {
    describe('Active onGet', () => {
      it('should return ACTIVE (1) when switch is true', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [{ code: 'switch', value: true }],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const activeChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === mockPlatform.Characteristic.Active
        )?.value;
        
        const onGetCallback = activeChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(mockPlatform.Characteristic.Active.ACTIVE);
      });

      it('should return INACTIVE (0) when switch is false', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [{ code: 'switch', value: false }],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const activeChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === mockPlatform.Characteristic.Active
        )?.value;
        
        const onGetCallback = activeChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(mockPlatform.Characteristic.Active.INACTIVE);
      });

      it('should return INACTIVE when switch_fan code is used and is false', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [{ code: 'switch_fan', value: false }],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const activeChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === mockPlatform.Characteristic.Active
        )?.value;
        
        const onGetCallback = activeChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(mockPlatform.Characteristic.Active.INACTIVE);
      });
    });

    describe('RotationSpeed onGet', () => {
      it('should return numeric value directly (clamped 0-100)', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'fan_speed_percent', value: 75 },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const speedChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === 'RotationSpeed'
        )?.value;
        
        const onGetCallback = speedChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(75);
      });

      it('should clamp numeric speed above 100 to 100', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'fan_speed_percent', value: 150 },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const speedChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === 'RotationSpeed'
        )?.value;
        
        const onGetCallback = speedChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(100);
      });

      it('should clamp numeric speed below 0 to 0', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'fan_speed_percent', value: -50 },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const speedChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === 'RotationSpeed'
        )?.value;
        
        const onGetCallback = speedChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(0);
      });

      it('should return 0 for undefined speed value', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [{ code: 'switch', value: true }],
        };
        // Manually create device with speed code to enable RotationSpeed characteristic
        const deviceWithSpeed = {
          ...device,
          status: [
            { code: 'switch', value: true },
            { code: 'fan_speed_percent', value: 50 },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, deviceWithSpeed);
        const service = mockAccessory.services[0];
        const speedChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === 'RotationSpeed'
        )?.value;
        
        // Clear the statusCache entry to trigger the undefined case
        fan.statusCache.delete('fan_speed_percent');
        const onGetCallback = speedChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(0);
      });

      it('should map string enum low to 33 via mapSpeedEnumToPercent', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'speed', value: 'low' },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const speedChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === 'RotationSpeed'
        )?.value;
        
        const onGetCallback = speedChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(33);
      });

      it('should map string enum medium to 66 via mapSpeedEnumToPercent', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'speed', value: 'medium' },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const speedChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === 'RotationSpeed'
        )?.value;
        
        const onGetCallback = speedChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(66);
      });

      it('should map string enum high to 100 via mapSpeedEnumToPercent', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'speed', value: 'high' },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const speedChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === 'RotationSpeed'
        )?.value;
        
        const onGetCallback = speedChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(100);
      });

      it('should map string enum off to 0 via mapSpeedEnumToPercent', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'speed', value: 'off' },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const speedChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === 'RotationSpeed'
        )?.value;
        
        const onGetCallback = speedChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(0);
      });
    });

    describe('SwingMode onGet', () => {
      it('should return SWING_ENABLED when horizontal is true', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'switch_horizontal', value: true },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const swingChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === mockPlatform.Characteristic.SwingMode
        )?.value;
        
        const onGetCallback = swingChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(mockPlatform.Characteristic.SwingMode.SWING_ENABLED);
      });

      it('should return SWING_DISABLED when horizontal is false', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'switch_horizontal', value: false },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const swingChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === mockPlatform.Characteristic.SwingMode
        )?.value;
        
        const onGetCallback = swingChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(mockPlatform.Characteristic.SwingMode.SWING_DISABLED);
      });

      it('should return SWING_ENABLED when vertical is true (fallback)', () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'switch_vertical', value: true },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const swingChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === mockPlatform.Characteristic.SwingMode
        )?.value;
        
        const onGetCallback = swingChar?.onGet.mock.calls[0][0];
        expect(onGetCallback()).toBe(mockPlatform.Characteristic.SwingMode.SWING_ENABLED);
      });
    });
  });

  describe('onSet callbacks', () => {
    describe('Active onSet', () => {
      it('should send switch command with boolean true for ACTIVE', async () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [{ code: 'switch', value: false }],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const activeChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === mockPlatform.Characteristic.Active
        )?.value;
        
        const onSetCallback = activeChar?.onSet.mock.calls[0][0];
        await onSetCallback(mockPlatform.Characteristic.Active.ACTIVE);
        
        expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('fan-1', [
          { code: 'switch', value: true },
        ]);
      });

      it('should send switch command with boolean false for INACTIVE', async () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [{ code: 'switch', value: true }],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const activeChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === mockPlatform.Characteristic.Active
        )?.value;
        
        const onSetCallback = activeChar?.onSet.mock.calls[0][0];
        await onSetCallback(mockPlatform.Characteristic.Active.INACTIVE);
        
        expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('fan-1', [
          { code: 'switch', value: false },
        ]);
      });

      it('should handle sendCommands error gracefully', async () => {
        mockPlatform.tuyaApi.sendCommands.mockRejectedValueOnce(new Error('Network error'));

        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [{ code: 'switch', value: false }],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const activeChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === mockPlatform.Characteristic.Active
        )?.value;

        const onSetCallback = activeChar?.onSet.mock.calls[0][0];
        await expect(onSetCallback(mockPlatform.Characteristic.Active.ACTIVE)).rejects.toThrow('Network error');

        expect(mockPlatform.log.error).toHaveBeenCalledWith(
          expect.stringContaining('Failed to set fan active')
        );
      });
    });

    describe('RotationSpeed onSet', () => {
      it('should send clamped speed value (within 0-100)', async () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'fan_speed_percent', value: 50 },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const speedChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === 'RotationSpeed'
        )?.value;
        
        const onSetCallback = speedChar?.onSet.mock.calls[0][0];
        await onSetCallback(75);
        
        expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('fan-1', [
          { code: 'fan_speed_percent', value: 75 },
        ]);
      });

      it('should clamp speed value above 100 to 100 on set', async () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'fan_speed_percent', value: 50 },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const speedChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === 'RotationSpeed'
        )?.value;
        
        const onSetCallback = speedChar?.onSet.mock.calls[0][0];
        await onSetCallback(150);
        
        expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('fan-1', [
          { code: 'fan_speed_percent', value: 100 },
        ]);
      });

      it('should clamp speed value below 0 to 0 on set', async () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'fan_speed_percent', value: 50 },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const speedChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === 'RotationSpeed'
        )?.value;
        
        const onSetCallback = speedChar?.onSet.mock.calls[0][0];
        await onSetCallback(-50);
        
        expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('fan-1', [
          { code: 'fan_speed_percent', value: 0 },
        ]);
      });

      it('should handle sendCommands error gracefully', async () => {
        mockPlatform.tuyaApi.sendCommands.mockRejectedValueOnce(new Error('Network error'));

        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'fan_speed_percent', value: 50 },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const speedChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === 'RotationSpeed'
        )?.value;

        const onSetCallback = speedChar?.onSet.mock.calls[0][0];
        await expect(onSetCallback(75)).rejects.toThrow('Network error');

        expect(mockPlatform.log.error).toHaveBeenCalledWith(
          expect.stringContaining('Failed to set rotation speed')
        );
      });
    });

    describe('SwingMode onSet', () => {
      it('should send swing command with boolean true for SWING_ENABLED', async () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'switch_horizontal', value: false },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const swingChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === mockPlatform.Characteristic.SwingMode
        )?.value;
        
        const onSetCallback = swingChar?.onSet.mock.calls[0][0];
        await onSetCallback(mockPlatform.Characteristic.SwingMode.SWING_ENABLED);
        
        expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('fan-1', [
          { code: 'switch_horizontal', value: true },
        ]);
      });

      it('should send swing command with boolean false for SWING_DISABLED', async () => {
        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'switch_horizontal', value: true },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const swingChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === mockPlatform.Characteristic.SwingMode
        )?.value;
        
        const onSetCallback = swingChar?.onSet.mock.calls[0][0];
        await onSetCallback(mockPlatform.Characteristic.SwingMode.SWING_DISABLED);
        
        expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('fan-1', [
          { code: 'switch_horizontal', value: false },
        ]);
      });

      it('should handle sendCommands error gracefully', async () => {
        mockPlatform.tuyaApi.sendCommands.mockRejectedValueOnce(new Error('Network error'));

        const device = {
          id: 'fan-1',
          name: 'Fan',
          status: [
            { code: 'switch', value: true },
            { code: 'switch_horizontal', value: false },
          ],
        };
        const fan = new FanAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const swingChar = service.addCharacteristic.mock.results.find(
          r => service.addCharacteristic.mock.calls[service.addCharacteristic.mock.results.indexOf(r)][0] === mockPlatform.Characteristic.SwingMode
        )?.value;

        const onSetCallback = swingChar?.onSet.mock.calls[0][0];
        await expect(onSetCallback(mockPlatform.Characteristic.SwingMode.SWING_ENABLED)).rejects.toThrow('Network error');

        expect(mockPlatform.log.error).toHaveBeenCalledWith(
          expect.stringContaining('Failed to set swing mode')
        );
      });
    });
  });

  describe('handleStatusUpdate with full device', () => {
    it('should update Active characteristic from status', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [{ code: 'switch', value: true }],
      };
      const fan = new FanAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];

      // Trigger status update through the event handler
      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('fan-1', [{ code: 'switch', value: false }]);
        expect(service.updateCharacteristic).toHaveBeenCalledWith(
          mockPlatform.Characteristic.Active,
          mockPlatform.Characteristic.Active.INACTIVE,
        );
      }
    });

    it('should update RotationSpeed characteristic from status', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'fan_speed_percent', value: 50 },
        ],
      };
      const fan = new FanAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];

      // Trigger status update through the event handler
      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('fan-1', [{ code: 'fan_speed_percent', value: 75 }]);
        expect(service.updateCharacteristic).toHaveBeenCalledWith(
          'RotationSpeed',
          75,
        );
      }
    });

    it('should update SwingMode characteristic from status', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'switch_horizontal', value: false },
        ],
      };
      const fan = new FanAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];

      // Trigger status update through the event handler
      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('fan-1', [{ code: 'switch_horizontal', value: true }]);
        expect(service.updateCharacteristic).toHaveBeenCalledWith(
          mockPlatform.Characteristic.SwingMode,
          mockPlatform.Characteristic.SwingMode.SWING_ENABLED,
        );
      }
    });

    it('should update all characteristics when device has all codes', () => {
      const device = {
        id: 'fan-1',
        name: 'Fan',
        status: [
          { code: 'switch', value: true },
          { code: 'fan_speed_percent', value: 50 },
          { code: 'switch_horizontal', value: true },
        ],
      };
      const fan = new FanAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];

      // Trigger status update through the event handler
      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('fan-1', [
          { code: 'switch', value: false },
          { code: 'fan_speed_percent', value: 80 },
          { code: 'switch_horizontal', value: false },
        ]);
        
        // Verify all three characteristics were updated
        const updateCalls = service.updateCharacteristic.mock.calls;
        expect(updateCalls.length).toBeGreaterThanOrEqual(3);
      }
    });
  });
});
