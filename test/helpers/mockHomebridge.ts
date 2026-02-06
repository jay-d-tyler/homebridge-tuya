import { jest } from '@jest/globals';

// Mock Logger interface
interface MockLogger {
  info: jest.Mock;
  warn: jest.Mock;
  error: jest.Mock;
  debug: jest.Mock;
}

// Mock Characteristic interface
interface MockCharacteristic {
  onGet: jest.Mock;
  onSet: jest.Mock;
  updateCharacteristic: jest.Mock;
  getProperties: jest.Mock;
  setProps: jest.Mock;
  getValue: jest.Mock;
  setValue: jest.Mock;
}

// Mock Service interface
interface MockService {
  getCharacteristic: jest.Mock;
  addCharacteristic: jest.Mock;
  setCharacteristic: jest.Mock;
  getServiceName: jest.Mock;
  updateCharacteristic: jest.Mock;
  UUID: string;
  characteristics: MockCharacteristic[];
}

// Mock Accessory interface
interface MockAccessory {
  getService: jest.Mock;
  addService: jest.Mock;
  getServiceById: jest.Mock;
  removeService: jest.Mock;
  services: MockService[];
  displayName: string;
  UUID: string;
  context: Record<string, unknown>;
  getAccessoryInformation: jest.Mock;
}

// Mock Platform interface
interface MockPlatform {
  Service: Record<string, { UUID: string }>;
  Characteristic: Record<string, unknown>;
  log: MockLogger;
  tuyaApi: {
    sendCommands: jest.Mock;
    getDeviceStatus: jest.Mock;
  };
  on: jest.Mock;
  emit: jest.Mock;
  api: {
    hap: {
      uuid: {
        generate: jest.Mock;
      };
    };
  };
}

// Mock Tuya Device interface
interface TuyaDevice {
  id: string;
  name: string;
  device_type: string;
  status: Array<{
    code: string;
    value: unknown;
  }>;
}

/**
 * Creates a mock Logger with jest.fn() for all methods
 */
export function createMockLogger(): MockLogger {
  return {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  };
}

/**
 * Creates a mock Characteristic with onGet/onSet/updateCharacteristic mocks
 */
export function createMockCharacteristic(): MockCharacteristic {
  return {
    onGet: jest.fn().mockReturnThis(),
    onSet: jest.fn().mockReturnThis(),
    updateCharacteristic: jest.fn().mockReturnThis(),
    getProperties: jest.fn().mockReturnValue({}),
    setProps: jest.fn().mockReturnThis(),
    getValue: jest.fn().mockReturnValue(undefined),
    setValue: jest.fn().mockReturnThis(),
  };
}

/**
 * Creates a mock Service with characteristic management
 */
export function createMockService(characteristicMap?: Record<string, MockCharacteristic>): MockService {
  const characteristics: MockCharacteristic[] = [];
  const charMap = characteristicMap || {};

  return {
    UUID: 'mock-service-uuid',
    characteristics,
    getCharacteristic: jest.fn((CharacteristicType) => {
      if (charMap[CharacteristicType]) {
        return charMap[CharacteristicType];
      }
      const char = createMockCharacteristic();
      characteristics.push(char);
      return char;
    }),
    addCharacteristic: jest.fn((char) => {
      characteristics.push(char);
      return char;
    }),
    setCharacteristic: jest.fn((CharacteristicType, value) => {
      const char = charMap[CharacteristicType] || createMockCharacteristic();
      char.setValue(value);
      return this;
    }),
    getServiceName: jest.fn().mockReturnValue('MockService'),
    updateCharacteristic: jest.fn((CharacteristicType, value) => {
      const char = charMap[CharacteristicType] || createMockCharacteristic();
      char.updateCharacteristic(value);
      return this;
    }),
  };
}

/**
 * Creates a mock Accessory with service management
 */
export function createMockAccessory(services?: MockService[]): MockAccessory {
  const serviceList = services || [];
  const serviceMap = new Map<string, MockService>();

  serviceList.forEach((service) => {
    serviceMap.set(service.UUID, service);
  });

  return {
    displayName: 'Mock Accessory',
    UUID: 'mock-accessory-uuid',
    context: {},
    services: serviceList,
    getService: jest.fn((ServiceType) => {
      const key = typeof ServiceType === 'string' ? ServiceType : ServiceType.UUID;
      return serviceMap.get(key) || null;
    }),
    addService: jest.fn((ServiceType) => {
      const service = createMockService();
      service.UUID = typeof ServiceType === 'string' ? ServiceType : ServiceType.UUID;
      serviceList.push(service);
      serviceMap.set(service.UUID, service);
      return service;
    }),
    getServiceById: jest.fn((type, id) => {
      return serviceList.find((s) => s.UUID === id) || null;
    }),
    removeService: jest.fn((service) => {
      const index = serviceList.indexOf(service);
      if (index > -1) {
        serviceList.splice(index, 1);
        serviceMap.delete(service.UUID);
      }
    }),
    getAccessoryInformation: jest.fn(() => createMockService()),
  };
}

/**
 * Creates a mock TuyaPlatform with all required services and characteristics
 */
export function createMockPlatform(options?: Record<string, unknown>): MockPlatform {
  const characteristicValues = {
    On: {
      ACTIVE: 1,
      INACTIVE: 0,
    },
    Brightness: {},
    ColorTemperature: {},
    Hue: {},
    Saturation: {},
    Active: {
      ACTIVE: 1,
      INACTIVE: 0,
    },
    RotationSpeed: {},
    SwingMode: {
      SWING_ENABLED: 1,
      SWING_DISABLED: 0,
    },
    MotionDetected: {},
    ContactSensorState: {
      OPEN: 1,
      CLOSED: 0,
    },
    CurrentTemperature: {},
    CurrentRelativeHumidity: {},
    SmokeDetected: {
      SMOKE_DETECTED: 1,
      SMOKE_NOT_DETECTED: 0,
    },
    CarbonMonoxideDetected: {
      CO_LEVELS_ABNORMAL: 1,
      CO_LEVELS_NORMAL: 0,
    },
    LeakDetected: {
      LEAK_DETECTED: 1,
      LEAK_NOT_DETECTED: 0,
    },
    TargetPosition: {},
    CurrentPosition: {},
    PositionState: {
      INCREASING: 1,
      DECREASING: 0,
      STOPPED: 2,
    },
    Name: {},
    Manufacturer: {},
    Model: {},
    SerialNumber: {},
    FirmwareRevision: {},
    BatteryLevel: {},
    StatusLowBattery: {
      BATTERY_LEVEL_LOW: 1,
      BATTERY_LEVEL_NORMAL: 0,
    },
  };

  const services = {
    Lightbulb: { UUID: 'Lightbulb' },
    Switch: { UUID: 'Switch' },
    Outlet: { UUID: 'Outlet' },
    Fanv2: { UUID: 'Fanv2' },
    WindowCovering: { UUID: 'WindowCovering' },
    MotionSensor: { UUID: 'MotionSensor' },
    ContactSensor: { UUID: 'ContactSensor' },
    TemperatureSensor: { UUID: 'TemperatureSensor' },
    HumiditySensor: { UUID: 'HumiditySensor' },
    SmokeSensor: { UUID: 'SmokeSensor' },
    CarbonMonoxideSensor: { UUID: 'CarbonMonoxideSensor' },
    LeakSensor: { UUID: 'LeakSensor' },
    Battery: { UUID: 'Battery' },
    AccessoryInformation: { UUID: 'AccessoryInformation' },
  };

  return {
    Service: services,
    Characteristic: characteristicValues,
    log: createMockLogger(),
    tuyaApi: {
      sendCommands: jest.fn().mockResolvedValue(true),
      getDeviceStatus: jest.fn().mockResolvedValue([]),
    },
    on: jest.fn().mockReturnThis(),
    emit: jest.fn(),
    api: {
      hap: {
        uuid: {
          generate: jest.fn((input) => input),
        },
      },
    },
    ...options,
  };
}

/**
 * Creates a mock Tuya Device with sensible defaults
 */
export function createMockDevice(overrides?: Partial<TuyaDevice>): TuyaDevice {
  return {
    id: 'mock-device-id',
    name: 'Mock Tuya Device',
    device_type: 'switch',
    status: [
      {
        code: 'switch_1',
        value: true,
      },
    ],
    ...overrides,
  };
}
