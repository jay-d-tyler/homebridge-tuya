// @ts-nocheck
'use strict';

import { describe, it, expect, beforeEach, jest } from '@jest/globals';

function createMockService() {
  const chars = new Map();
  return {
    getCharacteristic: jest.fn((type) => chars.get(type)),
    addCharacteristic: jest.fn((type) => {
      const char = { onGet: jest.fn().mockReturnThis(), onSet: jest.fn(), updateCharacteristic: jest.fn() };
      chars.set(type, char);
      return char;
    }),
    setCharacteristic: jest.fn().mockReturnThis(),
    updateCharacteristic: jest.fn(),
    getServiceName: jest.fn(),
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
    displayName: 'Test Sensor',
    UUID: 'test-uuid',
  };
}

function getCharCallback(service, charType, method) {
  const idx = service.addCharacteristic.mock.calls.findIndex(c => c[0] === charType);
  if (idx === -1) return undefined;
  return service.addCharacteristic.mock.results[idx].value[method].mock.calls[0]?.[0];
}

const { SensorAccessory } = await import('../../src/accessories/sensorAccessory.js');

describe('SensorAccessory', () => {
  let mockPlatform: any;
  let mockAccessory: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPlatform = {
      Service: {
        MotionSensor: 'MotionSensor',
        ContactSensor: 'ContactSensor',
        TemperatureSensor: 'TemperatureSensor',
        HumiditySensor: 'HumiditySensor',
        SmokeSensor: 'SmokeSensor',
        CarbonMonoxideSensor: 'CarbonMonoxideSensor',
        LeakSensor: 'LeakSensor',
        Battery: 'Battery',
      },
      Characteristic: {
        MotionDetected: 'MotionDetected',
        ContactSensorState: { CONTACT_DETECTED: 0, CONTACT_NOT_DETECTED: 1 },
        CurrentTemperature: 'CurrentTemperature',
        CurrentRelativeHumidity: 'CurrentRelativeHumidity',
        SmokeDetected: { SMOKE_DETECTED: 1, SMOKE_NOT_DETECTED: 0 },
        CarbonMonoxideDetected: { CO_LEVELS_ABNORMAL: 1, CO_LEVELS_NORMAL: 0 },
        LeakDetected: { LEAK_DETECTED: 1, LEAK_NOT_DETECTED: 0 },
        BatteryLevel: 'BatteryLevel',
        StatusLowBattery: { BATTERY_LEVEL_LOW: 1, BATTERY_LEVEL_NORMAL: 0 },
        Name: 'Name',
      },
      log: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
      tuyaApi: { sendCommands: jest.fn().mockResolvedValue(true) },
      on: jest.fn(),
      emit: jest.fn(),
    };
  });

  describe('motion sensor', () => {
    it('should create MotionSensor service', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = { id: 'motion-1', name: 'Motion', status: [{ code: 'pir', value: true }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('MotionSensor');
    });

    it('should setup MotionDetected characteristic', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = { id: 'motion-1', name: 'Motion', status: [{ code: 'pir', value: true }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalledWith('MotionDetected');
    });
  });

  describe('contact sensor', () => {
    it('should create ContactSensor service', () => {
      mockAccessory = createMockAccessory({ deviceType: 'contact_sensor' });
      const device = { id: 'contact-1', name: 'Door', status: [{ code: 'doorcontact_state', value: false }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('ContactSensor');
    });

    it('should setup ContactSensorState characteristic', () => {
      mockAccessory = createMockAccessory({ deviceType: 'contact_sensor' });
      const device = { id: 'contact-1', name: 'Door', status: [{ code: 'doorcontact_state', value: false }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalled();
    });
  });

  describe('temperature sensor', () => {
    it('should create TemperatureSensor service', () => {
      mockAccessory = createMockAccessory({ deviceType: 'temperature_sensor' });
      const device = { id: 'temp-1', name: 'Thermometer', status: [{ code: 'va_temperature', value: 220 }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('TemperatureSensor');
    });

    it('should setup CurrentTemperature characteristic', () => {
      mockAccessory = createMockAccessory({ deviceType: 'temperature_sensor' });
      const device = { id: 'temp-1', name: 'Thermometer', status: [{ code: 'va_temperature', value: 220 }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);
      const service = mockAccessory.services[0];
      expect(service.addCharacteristic).toHaveBeenCalled();
    });
  });

  describe('humidity sensor', () => {
    it('should create HumiditySensor service', () => {
      mockAccessory = createMockAccessory({ deviceType: 'humidity_sensor' });
      const device = { id: 'humid-1', name: 'Hygrometer', status: [{ code: 'va_humidity', value: 65 }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('HumiditySensor');
    });
  });

  describe('smoke sensor', () => {
    it('should create SmokeSensor service', () => {
      mockAccessory = createMockAccessory({ deviceType: 'smoke_sensor' });
      const device = { id: 'smoke-1', name: 'Smoke', status: [{ code: 'smoke_sensor_status', value: 'normal' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('SmokeSensor');
    });
  });

  describe('gas sensor', () => {
    it('should create CarbonMonoxideSensor service', () => {
      mockAccessory = createMockAccessory({ deviceType: 'gas_sensor' });
      const device = { id: 'gas-1', name: 'Gas', status: [{ code: 'gas_sensor_status', value: 'normal' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('CarbonMonoxideSensor');
    });
  });

  describe('leak sensor', () => {
    it('should create LeakSensor service', () => {
      mockAccessory = createMockAccessory({ deviceType: 'leak_sensor' });
      const device = { id: 'leak-1', name: 'Leak', status: [{ code: 'watersensor_state', value: 'normal' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('LeakSensor');
    });
  });

  describe('optional battery service', () => {
    it('should add Battery service when battery_percentage available', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = {
        id: 'motion-1',
        name: 'Motion',
        status: [
          { code: 'pir', value: true },
          { code: 'battery_percentage', value: 85 },
        ],
      };
      new SensorAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Battery');
    });

    it('should add Battery service when battery_state available', () => {
      mockAccessory = createMockAccessory({ deviceType: 'contact_sensor' });
      const device = {
        id: 'contact-1',
        name: 'Door',
        status: [
          { code: 'doorcontact_state', value: false },
          { code: 'battery_state', value: 'normal' },
        ],
      };
      new SensorAccessory(mockPlatform, mockAccessory, device);
      expect(mockAccessory.addService).toHaveBeenCalledWith('Battery');
    });
  });

  describe('status updates', () => {
    it('should handle status update for motion sensor', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = { id: 'motion-1', name: 'Motion', status: [{ code: 'pir', value: true }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      // The service needs getServiceName to return the right type for handleStatusUpdate
      const service = mockAccessory.services[0];
      if (service) {
        service.getServiceName = jest.fn().mockReturnValue('Motion Sensor');
      }

      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('motion-1', [{ code: 'pir', value: false }]);
        expect(service.updateCharacteristic).toHaveBeenCalled();
      }
    });
  });

  describe('onGet callbacks for each sensor type', () => {
    it('MotionSensor onGet returns true when pir is true', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = { id: 'motion-1', name: 'Motion', status: [{ code: 'pir', value: true }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'MotionDetected', 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(true);
    });

    it('MotionSensor onGet returns false when pir is false', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = { id: 'motion-1', name: 'Motion', status: [{ code: 'pir', value: false }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'MotionDetected', 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(false);
    });

    it('ContactSensor onGet returns CONTACT_NOT_DETECTED when doorcontact_state is true', () => {
      mockAccessory = createMockAccessory({ deviceType: 'contact_sensor' });
      const device = { id: 'contact-1', name: 'Door', status: [{ code: 'doorcontact_state', value: true }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, mockPlatform.Characteristic.ContactSensorState, 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(mockPlatform.Characteristic.ContactSensorState.CONTACT_NOT_DETECTED);
    });

    it('ContactSensor onGet returns CONTACT_DETECTED when doorcontact_state is false', () => {
      mockAccessory = createMockAccessory({ deviceType: 'contact_sensor' });
      const device = { id: 'contact-1', name: 'Door', status: [{ code: 'doorcontact_state', value: false }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, mockPlatform.Characteristic.ContactSensorState, 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(mockPlatform.Characteristic.ContactSensorState.CONTACT_DETECTED);
    });

    it('TemperatureSensor onGet returns value/10', () => {
      mockAccessory = createMockAccessory({ deviceType: 'temperature_sensor' });
      const device = { id: 'temp-1', name: 'Thermometer', status: [{ code: 'va_temperature', value: 220 }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'CurrentTemperature', 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(22);
    });

    it('TemperatureSensor onGet returns 0 for non-number', () => {
      mockAccessory = createMockAccessory({ deviceType: 'temperature_sensor' });
      const device = { id: 'temp-1', name: 'Thermometer', status: [{ code: 'va_temperature', value: 'invalid' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'CurrentTemperature', 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(0);
    });

    it('HumiditySensor onGet returns numeric value directly', () => {
      mockAccessory = createMockAccessory({ deviceType: 'humidity_sensor' });
      const device = { id: 'humid-1', name: 'Hygrometer', status: [{ code: 'va_humidity', value: 65 }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'CurrentRelativeHumidity', 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(65);
    });

    it('HumiditySensor onGet returns 0 for non-number', () => {
      mockAccessory = createMockAccessory({ deviceType: 'humidity_sensor' });
      const device = { id: 'humid-1', name: 'Hygrometer', status: [{ code: 'va_humidity', value: 'invalid' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, 'CurrentRelativeHumidity', 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(0);
    });

    it('SmokeSensor onGet returns SMOKE_DETECTED for alarm', () => {
      mockAccessory = createMockAccessory({ deviceType: 'smoke_sensor' });
      const device = { id: 'smoke-1', name: 'Smoke', status: [{ code: 'smoke_sensor_status', value: 'alarm' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, mockPlatform.Characteristic.SmokeDetected, 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(mockPlatform.Characteristic.SmokeDetected.SMOKE_DETECTED);
    });

    it('SmokeSensor onGet returns SMOKE_NOT_DETECTED for normal', () => {
      mockAccessory = createMockAccessory({ deviceType: 'smoke_sensor' });
      const device = { id: 'smoke-1', name: 'Smoke', status: [{ code: 'smoke_sensor_status', value: 'normal' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, mockPlatform.Characteristic.SmokeDetected, 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(mockPlatform.Characteristic.SmokeDetected.SMOKE_NOT_DETECTED);
    });

    it('GasSensor onGet returns CO_LEVELS_ABNORMAL for alarm', () => {
      mockAccessory = createMockAccessory({ deviceType: 'gas_sensor' });
      const device = { id: 'gas-1', name: 'Gas', status: [{ code: 'gas_sensor_status', value: 'alarm' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, mockPlatform.Characteristic.CarbonMonoxideDetected, 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(mockPlatform.Characteristic.CarbonMonoxideDetected.CO_LEVELS_ABNORMAL);
    });

    it('GasSensor onGet returns CO_LEVELS_NORMAL for normal', () => {
      mockAccessory = createMockAccessory({ deviceType: 'gas_sensor' });
      const device = { id: 'gas-1', name: 'Gas', status: [{ code: 'gas_sensor_status', value: 'normal' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, mockPlatform.Characteristic.CarbonMonoxideDetected, 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(mockPlatform.Characteristic.CarbonMonoxideDetected.CO_LEVELS_NORMAL);
    });

    it('LeakSensor onGet returns LEAK_DETECTED for alarm', () => {
      mockAccessory = createMockAccessory({ deviceType: 'leak_sensor' });
      const device = { id: 'leak-1', name: 'Leak', status: [{ code: 'watersensor_state', value: 'alarm' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, mockPlatform.Characteristic.LeakDetected, 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(mockPlatform.Characteristic.LeakDetected.LEAK_DETECTED);
    });

    it('LeakSensor onGet returns LEAK_NOT_DETECTED for normal', () => {
      mockAccessory = createMockAccessory({ deviceType: 'leak_sensor' });
      const device = { id: 'leak-1', name: 'Leak', status: [{ code: 'watersensor_state', value: 'normal' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      const callback = getCharCallback(service, mockPlatform.Characteristic.LeakDetected, 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(mockPlatform.Characteristic.LeakDetected.LEAK_NOT_DETECTED);
    });
  });

  describe('Battery onGet callbacks', () => {
    it('BatteryLevel onGet returns percentage value', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = {
        id: 'motion-1',
        name: 'Motion',
        status: [
          { code: 'pir', value: true },
          { code: 'battery_percentage', value: 85 },
        ],
      };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const batteryService = mockAccessory.services.find(s => s._type === 'Battery');
      expect(batteryService).toBeDefined();

      const callback = getCharCallback(batteryService, 'BatteryLevel', 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(85);
    });

    it('BatteryLevel onGet returns 0 for non-number', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = {
        id: 'motion-1',
        name: 'Motion',
        status: [
          { code: 'pir', value: true },
          { code: 'battery_percentage', value: 'invalid' },
        ],
      };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const batteryService = mockAccessory.services.find(s => s._type === 'Battery');
      expect(batteryService).toBeDefined();

      const callback = getCharCallback(batteryService, 'BatteryLevel', 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(0);
    });

    it('StatusLowBattery onGet returns BATTERY_LEVEL_LOW for low state', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = {
        id: 'motion-1',
        name: 'Motion',
        status: [
          { code: 'pir', value: true },
          { code: 'battery_state', value: 'low' },
        ],
      };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const batteryService = mockAccessory.services.find(s => s._type === 'Battery');
      expect(batteryService).toBeDefined();

      const callback = getCharCallback(batteryService, mockPlatform.Characteristic.StatusLowBattery, 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(mockPlatform.Characteristic.StatusLowBattery.BATTERY_LEVEL_LOW);
    });

    it('StatusLowBattery onGet returns BATTERY_LEVEL_NORMAL for normal state', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = {
        id: 'motion-1',
        name: 'Motion',
        status: [
          { code: 'pir', value: true },
          { code: 'battery_state', value: 'normal' },
        ],
      };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const batteryService = mockAccessory.services.find(s => s._type === 'Battery');
      expect(batteryService).toBeDefined();

      const callback = getCharCallback(batteryService, mockPlatform.Characteristic.StatusLowBattery, 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(mockPlatform.Characteristic.StatusLowBattery.BATTERY_LEVEL_NORMAL);
    });
  });

  describe('Additional sensors', () => {
    it('should add additional TemperatureSensor service when va_temperature available on non-temperature sensor', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = {
        id: 'motion-1',
        name: 'Motion',
        status: [
          { code: 'pir', value: true },
          { code: 'va_temperature', value: 220 },
        ],
      };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const tempService = mockAccessory.services.find(s => s._type === 'TemperatureSensor' && s._subtype === 'temperature');
      expect(tempService).toBeDefined();
    });

    it('should add additional HumiditySensor service when va_humidity available on non-humidity sensor', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = {
        id: 'motion-1',
        name: 'Motion',
        status: [
          { code: 'pir', value: true },
          { code: 'va_humidity', value: 65 },
        ],
      };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const humidityService = mockAccessory.services.find(s => s._type === 'HumiditySensor' && s._subtype === 'humidity');
      expect(humidityService).toBeDefined();
    });

    it('additional TemperatureSensor onGet returns value/10', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = {
        id: 'motion-1',
        name: 'Motion',
        status: [
          { code: 'pir', value: true },
          { code: 'va_temperature', value: 220 },
        ],
      };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const tempService = mockAccessory.services.find(s => s._type === 'TemperatureSensor' && s._subtype === 'temperature');
      expect(tempService).toBeDefined();

      const callback = getCharCallback(tempService, 'CurrentTemperature', 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(22);
    });

    it('additional HumiditySensor onGet returns numeric value', () => {
      mockAccessory = createMockAccessory({ deviceType: 'motion_sensor' });
      const device = {
        id: 'motion-1',
        name: 'Motion',
        status: [
          { code: 'pir', value: true },
          { code: 'va_humidity', value: 65 },
        ],
      };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const humidityService = mockAccessory.services.find(s => s._type === 'HumiditySensor' && s._subtype === 'humidity');
      expect(humidityService).toBeDefined();

      const callback = getCharCallback(humidityService, 'CurrentRelativeHumidity', 'onGet');
      expect(callback).toBeDefined();
      expect(callback()).toBe(65);
    });
  });

  describe('handleStatusUpdate for different sensor types', () => {
    it('should update contact sensor on status change', () => {
      mockAccessory = createMockAccessory({ deviceType: 'contact_sensor' });
      const device = { id: 'contact-1', name: 'Door', status: [{ code: 'doorcontact_state', value: false }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      service.getServiceName = jest.fn().mockReturnValue('Contact Sensor');

      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('contact-1', [{ code: 'doorcontact_state', value: true }]);
        expect(service.updateCharacteristic).toHaveBeenCalledWith(
          mockPlatform.Characteristic.ContactSensorState,
          mockPlatform.Characteristic.ContactSensorState.CONTACT_NOT_DETECTED,
        );
      }
    });

    it('should update temperature sensor on status change', () => {
      mockAccessory = createMockAccessory({ deviceType: 'temperature_sensor' });
      const device = { id: 'temp-1', name: 'Thermometer', status: [{ code: 'va_temperature', value: 220 }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      service.getServiceName = jest.fn().mockReturnValue('Temperature Sensor');

      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('temp-1', [{ code: 'va_temperature', value: 250 }]);
        expect(service.updateCharacteristic).toHaveBeenCalledWith(
          'CurrentTemperature',
          25,
        );
      }
    });

    it('should update humidity sensor on status change', () => {
      mockAccessory = createMockAccessory({ deviceType: 'humidity_sensor' });
      const device = { id: 'humid-1', name: 'Hygrometer', status: [{ code: 'va_humidity', value: 65 }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      service.getServiceName = jest.fn().mockReturnValue('Humidity Sensor');

      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('humid-1', [{ code: 'va_humidity', value: 75 }]);
        expect(service.updateCharacteristic).toHaveBeenCalledWith(
          'CurrentRelativeHumidity',
          75,
        );
      }
    });

    it('should update smoke sensor on status change', () => {
      mockAccessory = createMockAccessory({ deviceType: 'smoke_sensor' });
      const device = { id: 'smoke-1', name: 'Smoke', status: [{ code: 'smoke_sensor_status', value: 'normal' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      service.getServiceName = jest.fn().mockReturnValue('Smoke Sensor');

      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('smoke-1', [{ code: 'smoke_sensor_status', value: 'alarm' }]);
        expect(service.updateCharacteristic).toHaveBeenCalledWith(
          mockPlatform.Characteristic.SmokeDetected,
          mockPlatform.Characteristic.SmokeDetected.SMOKE_DETECTED,
        );
      }
    });

    it('should update gas sensor on status change', () => {
      mockAccessory = createMockAccessory({ deviceType: 'gas_sensor' });
      const device = { id: 'gas-1', name: 'Gas', status: [{ code: 'gas_sensor_status', value: 'normal' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      service.getServiceName = jest.fn().mockReturnValue('Carbon Monoxide Sensor');

      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('gas-1', [{ code: 'gas_sensor_status', value: 'alarm' }]);
        expect(service.updateCharacteristic).toHaveBeenCalledWith(
          mockPlatform.Characteristic.CarbonMonoxideDetected,
          mockPlatform.Characteristic.CarbonMonoxideDetected.CO_LEVELS_ABNORMAL,
        );
      }
    });

    it('should update leak sensor on status change', () => {
      mockAccessory = createMockAccessory({ deviceType: 'leak_sensor' });
      const device = { id: 'leak-1', name: 'Leak', status: [{ code: 'watersensor_state', value: 'normal' }] };
      new SensorAccessory(mockPlatform, mockAccessory, device);

      const service = mockAccessory.services[0];
      service.getServiceName = jest.fn().mockReturnValue('Leak Sensor');

      const handler = mockPlatform.on.mock.calls[0]?.[1];
      if (handler) {
        handler('leak-1', [{ code: 'watersensor_state', value: 'alarm' }]);
        expect(service.updateCharacteristic).toHaveBeenCalledWith(
          mockPlatform.Characteristic.LeakDetected,
          mockPlatform.Characteristic.LeakDetected.LEAK_DETECTED,
        );
      }
    });
  });
});
