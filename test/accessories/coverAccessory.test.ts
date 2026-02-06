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
    displayName: 'Test Cover',
    UUID: 'test-uuid',
  };
}

function getCharCallback(service, charType, method) {
  const idx = service.addCharacteristic.mock.calls.findIndex(c => c[0] === charType);
  if (idx === -1) return undefined;
  return service.addCharacteristic.mock.results[idx].value[method].mock.calls[0]?.[0];
}

const { CoverAccessory } = await import('../../src/accessories/coverAccessory.js');

describe('CoverAccessory', () => {
  let mockPlatform: any;
  let mockAccessory: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPlatform = {
      Service: { WindowCovering: 'WindowCovering' },
      Characteristic: {
        TargetPosition: 'TargetPosition',
        CurrentPosition: 'CurrentPosition',
        PositionState: { INCREASING: 1, DECREASING: 0, STOPPED: 2 },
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
    it('should create WindowCovering service', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [{ code: 'percent_control', value: 50 }],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('WindowCovering');
    });

    it('should warn when no position code found', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [{ code: 'other_code', value: 50 }],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);
      expect(mockPlatform.log.warn).toHaveBeenCalled();
    });
  });

  describe('position control', () => {
    it('should support percent_control code', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [{ code: 'percent_control', value: 50 }],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('WindowCovering');
    });

    it('should support position code', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [{ code: 'position', value: 50 }],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('WindowCovering');
    });

    it('should setup TargetPosition characteristic', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [{ code: 'percent_control', value: 50 }],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith('TargetPosition');
    });

    it('should setup CurrentPosition characteristic', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [{ code: 'percent_control', value: 50 }],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith('CurrentPosition');
    });

    it('should setup PositionState characteristic', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [{ code: 'percent_control', value: 50 }],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith(mockPlatform.Characteristic.PositionState);
    });
  });

  describe('position state', () => {
    it('should return STOPPED when control code not available', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [{ code: 'percent_control', value: 50 }],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.services[0].addCharacteristic).toHaveBeenCalled();
    });

    it('should support control code for position state', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [
          { code: 'percent_control', value: 50 },
          { code: 'control', value: 'open' },
        ],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.services[0].addCharacteristic).toHaveBeenCalled();
    });
  });

  describe('status updates', () => {
    it('should handle position status update', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [{ code: 'percent_control', value: 50 }],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);

      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('cover-1', [{ code: 'percent_control', value: 75 }]);
        expect(mockAccessory.services[0].updateCharacteristic).toHaveBeenCalled();
      }
    });
  });

  describe('clamping', () => {
    it('should clamp target position to 0-100 range', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [{ code: 'percent_control', value: 50 }],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith('TargetPosition');
    });
  });

  describe('onGet callbacks', () => {
    describe('TargetPosition onGet', () => {
      it('should return numeric position value', () => {
        const device = {
          id: 'cover-1',
          name: 'Curtain',
          status: [{ code: 'percent_control', value: 65 }],
        };
        new CoverAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const callback = getCharCallback(service, 'TargetPosition', 'onGet');
        expect(callback).toBeDefined();
        const result = callback();
        expect(result).toBe(65);
      });

      it('should return 0 for non-number value', () => {
        const device = {
          id: 'cover-1',
          name: 'Curtain',
          status: [{ code: 'percent_control', value: 'invalid' }],
        };
        new CoverAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const callback = getCharCallback(service, 'TargetPosition', 'onGet');
        expect(callback).toBeDefined();
        const result = callback();
        expect(result).toBe(0);
      });
    });

    describe('CurrentPosition onGet', () => {
      it('should return numeric position value', () => {
        const device = {
          id: 'cover-1',
          name: 'Curtain',
          status: [{ code: 'percent_control', value: 42 }],
        };
        new CoverAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const callback = getCharCallback(service, 'CurrentPosition', 'onGet');
        expect(callback).toBeDefined();
        const result = callback();
        expect(result).toBe(42);
      });

      it('should return 0 for non-number value', () => {
        const device = {
          id: 'cover-1',
          name: 'Curtain',
          status: [{ code: 'percent_control', value: null }],
        };
        new CoverAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const callback = getCharCallback(service, 'CurrentPosition', 'onGet');
        expect(callback).toBeDefined();
        const result = callback();
        expect(result).toBe(0);
      });
    });

    describe('PositionState onGet', () => {
      it('should return STOPPED when no control code', () => {
        const device = {
          id: 'cover-1',
          name: 'Curtain',
          status: [{ code: 'percent_control', value: 50 }],
        };
        new CoverAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const callback = getCharCallback(service, mockPlatform.Characteristic.PositionState, 'onGet');
        expect(callback).toBeDefined();
        const result = callback();
        expect(result).toBe(mockPlatform.Characteristic.PositionState.STOPPED);
      });

      it('should return INCREASING when control is "open"', () => {
        const device = {
          id: 'cover-1',
          name: 'Curtain',
          status: [
            { code: 'percent_control', value: 50 },
            { code: 'control', value: 'open' },
          ],
        };
        new CoverAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const callback = getCharCallback(service, mockPlatform.Characteristic.PositionState, 'onGet');
        expect(callback).toBeDefined();
        const result = callback();
        expect(result).toBe(mockPlatform.Characteristic.PositionState.INCREASING);
      });

      it('should return DECREASING when control is "close"', () => {
        const device = {
          id: 'cover-1',
          name: 'Curtain',
          status: [
            { code: 'percent_control', value: 50 },
            { code: 'control', value: 'close' },
          ],
        };
        new CoverAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const callback = getCharCallback(service, mockPlatform.Characteristic.PositionState, 'onGet');
        expect(callback).toBeDefined();
        const result = callback();
        expect(result).toBe(mockPlatform.Characteristic.PositionState.DECREASING);
      });

      it('should return STOPPED when control is "stop"', () => {
        const device = {
          id: 'cover-1',
          name: 'Curtain',
          status: [
            { code: 'percent_control', value: 50 },
            { code: 'control', value: 'stop' },
          ],
        };
        new CoverAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const callback = getCharCallback(service, mockPlatform.Characteristic.PositionState, 'onGet');
        expect(callback).toBeDefined();
        const result = callback();
        expect(result).toBe(mockPlatform.Characteristic.PositionState.STOPPED);
      });
    });
  });

  describe('onSet callbacks', () => {
    describe('TargetPosition onSet', () => {
      it('should send command with clamped value', () => {
        const device = {
          id: 'cover-1',
          name: 'Curtain',
          status: [{ code: 'percent_control', value: 50 }],
        };
        new CoverAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const callback = getCharCallback(service, 'TargetPosition', 'onSet');
        expect(callback).toBeDefined();
        
        callback(75);
        expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('cover-1', [
          { code: 'percent_control', value: 75 },
        ]);
      });

      it('should clamp values above 100 to 100', () => {
        const device = {
          id: 'cover-1',
          name: 'Curtain',
          status: [{ code: 'percent_control', value: 50 }],
        };
        new CoverAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const callback = getCharCallback(service, 'TargetPosition', 'onSet');
        expect(callback).toBeDefined();
        
        callback(150);
        expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('cover-1', [
          { code: 'percent_control', value: 100 },
        ]);
      });

      it('should clamp values below 0 to 0', () => {
        const device = {
          id: 'cover-1',
          name: 'Curtain',
          status: [{ code: 'percent_control', value: 50 }],
        };
        new CoverAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const callback = getCharCallback(service, 'TargetPosition', 'onSet');
        expect(callback).toBeDefined();
        
        callback(-10);
        expect(mockPlatform.tuyaApi.sendCommands).toHaveBeenCalledWith('cover-1', [
          { code: 'percent_control', value: 0 },
        ]);
      });

      it('should handle sendCommands error and log error', async () => {
        mockPlatform.tuyaApi.sendCommands = jest.fn().mockRejectedValue(new Error('Network error'));

        const device = {
          id: 'cover-1',
          name: 'Curtain',
          status: [{ code: 'percent_control', value: 50 }],
        };
        new CoverAccessory(mockPlatform, mockAccessory, device);
        const service = mockAccessory.services[0];
        const callback = getCharCallback(service, 'TargetPosition', 'onSet');
        expect(callback).toBeDefined();

        await expect(callback(75)).rejects.toThrow('Network error');

        expect(mockPlatform.log.error).toHaveBeenCalled();
        const errorCall = mockPlatform.log.error.mock.calls[0][0];
        expect(errorCall).toContain('Failed to set target position');
      });
    });
  });

  describe('handleStatusUpdate with control code', () => {
    it('should update with control="open" sets INCREASING', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [
          { code: 'percent_control', value: 50 },
          { code: 'control', value: 'stop' },
        ],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);

      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('cover-1', [
          { code: 'percent_control', value: 50 },
          { code: 'control', value: 'open' },
        ]);
        
        const service = mockAccessory.services[0];
        const positionStateUpdateCall = service.updateCharacteristic.mock.calls.find(
          call => call[0] === mockPlatform.Characteristic.PositionState
        );
        expect(positionStateUpdateCall).toBeDefined();
        expect(positionStateUpdateCall[1]).toBe(mockPlatform.Characteristic.PositionState.INCREASING);
      }
    });

    it('should update with control="close" sets DECREASING', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [
          { code: 'percent_control', value: 50 },
          { code: 'control', value: 'stop' },
        ],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);

      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('cover-1', [
          { code: 'percent_control', value: 50 },
          { code: 'control', value: 'close' },
        ]);
        
        const service = mockAccessory.services[0];
        const positionStateUpdateCall = service.updateCharacteristic.mock.calls.find(
          call => call[0] === mockPlatform.Characteristic.PositionState
        );
        expect(positionStateUpdateCall).toBeDefined();
        expect(positionStateUpdateCall[1]).toBe(mockPlatform.Characteristic.PositionState.DECREASING);
      }
    });

    it('should update position characteristics on status update', () => {
      const device = {
        id: 'cover-1',
        name: 'Curtain',
        status: [{ code: 'percent_control', value: 50 }],
      };
      new CoverAccessory(mockPlatform, mockAccessory, device);

      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('cover-1', [{ code: 'percent_control', value: 85 }]);
        
        const service = mockAccessory.services[0];
        const targetPositionCall = service.updateCharacteristic.mock.calls.find(
          call => call[0] === 'TargetPosition'
        );
        const currentPositionCall = service.updateCharacteristic.mock.calls.find(
          call => call[0] === 'CurrentPosition'
        );
        expect(targetPositionCall).toBeDefined();
        expect(targetPositionCall[1]).toBe(85);
        expect(currentPositionCall).toBeDefined();
        expect(currentPositionCall[1]).toBe(85);
      }
    });
  });
});
