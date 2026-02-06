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
    addService: jest.fn((type, name, subtype) => {
      const svc = createMockService();
      svc._type = type;
      svc._subtype = subtype;
      services.push(svc);
      return svc;
    }),
    getServiceById: jest.fn((type, subtype) => services.find(s => s._type === type && s._subtype === subtype)),
    removeService: jest.fn(),
    services,
    context,
    displayName: 'Test Switch',
    UUID: 'test-uuid',
  };
}

function getCharCallback(service, charType, method) {
  const idx = service.addCharacteristic.mock.calls.findIndex(c => c[0] === charType);
  if (idx === -1) return undefined;
  return service.addCharacteristic.mock.results[idx].value[method].mock.calls[0]?.[0];
}

const { SwitchAccessory } = await import('../../src/accessories/switchAccessory.js');

describe('SwitchAccessory', () => {
  let mockPlatform: any;
  let mockAccessory: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPlatform = {
      Service: { Switch: 'Switch', Outlet: 'Outlet' },
      Characteristic: { On: 'On', Name: 'Name' },
      log: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
      tuyaApi: { sendCommands: jest.fn().mockResolvedValue(true) },
      on: jest.fn(),
      emit: jest.fn(),
    };

    mockAccessory = createMockAccessory({ deviceType: 'switch' });
  });

  describe('single switch', () => {
    it('should create single Switch service for one code', () => {
      const device = {
        id: 'device-1',
        name: 'Single Switch',
        status: [{ code: 'switch_1', value: true }],
      };

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Switch');
    });

    it('should setup On characteristic for single switch', () => {
      const device = {
        id: 'device-1',
        name: 'Single Switch',
        status: [{ code: 'switch_1', value: true }],
      };

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith('On');
    });
  });

  describe('multi-gang switch', () => {
    it('should create multiple services for multiple codes', () => {
      const device = {
        id: 'device-multi',
        name: 'Multi Switch',
        status: [
          { code: 'switch_1', value: true },
          { code: 'switch_2', value: false },
          { code: 'switch_3', value: true },
        ],
      };

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledTimes(3);
    });

    it('should use subtype for multi-gang switches', () => {
      const device = {
        id: 'device-multi',
        name: 'Multi Switch',
        status: [
          { code: 'switch_1', value: true },
          { code: 'switch_2', value: false },
        ],
      };

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Switch', undefined, 'switch_1');
      expect(mockAccessory.addService).toHaveBeenCalledWith('Switch', undefined, 'switch_2');
    });
  });

  describe('outlet support', () => {
    it('should create Outlet service when deviceType is outlet', () => {
      mockAccessory.context.deviceType = 'outlet';

      const device = {
        id: 'device-outlet',
        name: 'Power Outlet',
        status: [{ code: 'switch_1', value: true }],
      };

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Outlet');
    });
  });

  describe('missing switch codes', () => {
    it('should warn when no switch codes found', () => {
      const device = {
        id: 'device-no-switch',
        name: 'No Switch Device',
        status: [{ code: 'other_code', value: 123 }],
      };

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      expect(mockPlatform.log.warn).toHaveBeenCalled();
    });
  });

  describe('status updates', () => {
    it('should handle status update for switch', () => {
      const device = {
        id: 'device-1',
        name: 'Test Switch',
        status: [{ code: 'switch_1', value: true }],
      };

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      const handler = mockPlatform.on.mock.calls[0]?.[1];

      if (handler) {
        handler('device-1', [{ code: 'switch_1', value: false }]);
        expect(mockAccessory.services[0].updateCharacteristic).toHaveBeenCalled();
      }
    });
  });

  describe('onGet callbacks for single switch', () => {
    it('should return true when switch_1 is true', () => {
      const device = {
        id: 'device-1',
        name: 'Single Switch',
        status: [{ code: 'switch_1', value: true }],
      };

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      const onGetCallback = getCharCallback(service, 'On', 'onGet');

      expect(onGetCallback).toBeDefined();
      const result = onGetCallback();
      expect(result).toBe(true);
    });

    it('should return false when switch_1 is false', () => {
      const device = {
        id: 'device-1',
        name: 'Single Switch',
        status: [{ code: 'switch_1', value: false }],
      };

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      const onGetCallback = getCharCallback(service, 'On', 'onGet');

      expect(onGetCallback).toBeDefined();
      const result = onGetCallback();
      expect(result).toBe(false);
    });
  });

  describe('onSet callbacks for single switch', () => {
    it('should send switch_1 command with true when set to true', async () => {
      const device = {
        id: 'device-1',
        name: 'Single Switch',
        status: [{ code: 'switch_1', value: false }],
      };

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      const onSetCallback = getCharCallback(service, 'On', 'onSet');

      expect(onSetCallback).toBeDefined();
      onSetCallback(true);

      await new Promise(resolve => setTimeout(resolve, 10));
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('device-1', [
        { code: 'switch_1', value: true },
      ]);
    });

    it('should send switch_1 command with false when set to false', async () => {
      const device = {
        id: 'device-1',
        name: 'Single Switch',
        status: [{ code: 'switch_1', value: true }],
      };

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      const onSetCallback = getCharCallback(service, 'On', 'onSet');

      expect(onSetCallback).toBeDefined();
      onSetCallback(false);

      await new Promise(resolve => setTimeout(resolve, 10));
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('device-1', [
        { code: 'switch_1', value: false },
      ]);
    });

    it('should log error when sendCommands fails', async () => {
      const device = {
        id: 'device-1',
        name: 'Single Switch',
        status: [{ code: 'switch_1', value: false }],
      };

      const sendError = new Error('Network error');
      mockPlatform.tuyaApi.sendCommands.mockRejectedValue(sendError);

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      const onSetCallback = getCharCallback(service, 'On', 'onSet');

      expect(onSetCallback).toBeDefined();
      await expect(onSetCallback(true)).rejects.toThrow('Network error');

      expect(mockPlatform.log.error).toHaveBeenCalledWith(
        expect.stringContaining('Failed to set switch_1')
      );
    });
  });

  describe('onGet and onSet for multi-gang switch', () => {
    it('should return correct onGet value for each gang', () => {
      const device = {
        id: 'device-multi',
        name: 'Multi Switch',
        status: [
          { code: 'switch_1', value: true },
          { code: 'switch_2', value: false },
          { code: 'switch_3', value: true },
        ],
      };

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      const services = mockAccessory.services;

      expect(services.length).toBe(3);

      const onGet1 = getCharCallback(services[0], 'On', 'onGet');
      expect(onGet1()).toBe(true);

      const onGet2 = getCharCallback(services[1], 'On', 'onGet');
      expect(onGet2()).toBe(false);

      const onGet3 = getCharCallback(services[2], 'On', 'onGet');
      expect(onGet3()).toBe(true);
    });

    it('should send correct code in onSet for each gang', async () => {
      const device = {
        id: 'device-multi',
        name: 'Multi Switch',
        status: [
          { code: 'switch_1', value: true },
          { code: 'switch_2', value: false },
        ],
      };

      new SwitchAccessory(mockPlatform, mockAccessory, device);
      const services = mockAccessory.services;

      // Extract both callbacks before clearing mocks
      const onSet1 = getCharCallback(services[0], 'On', 'onSet');
      const onSet2 = getCharCallback(services[1], 'On', 'onSet');

      onSet1(false);
      await new Promise(resolve => setTimeout(resolve, 10));
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('device-multi', [
        { code: 'switch_1', value: false },
      ]);

      mockPlatform.tuyaApi.sendCommands.mockClear();

      onSet2(true);
      await new Promise(resolve => setTimeout(resolve, 10));
      expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('device-multi', [
        { code: 'switch_2', value: true },
      ]);
    });
  });
});
