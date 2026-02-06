'use strict';
import { BaseAccessory } from './baseAccessory.js';
export class SensorAccessory extends BaseAccessory {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    primaryService;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    additionalServices = [];
    constructor(platform, accessory, device) {
        super(platform, accessory, device);
        const context = accessory.context;
        const deviceType = context.deviceType;
        this.setupPrimaryService(deviceType);
        this.setupOptionalServices();
    }
    /**
     * Setup the primary sensor service based on device type
     */
    setupPrimaryService(deviceType) {
        switch (deviceType) {
            case 'motion_sensor':
                this.setupMotionSensor();
                break;
            case 'contact_sensor':
                this.setupContactSensor();
                break;
            case 'temperature_sensor':
                this.setupTemperatureSensor();
                break;
            case 'humidity_sensor':
                this.setupHumiditySensor();
                break;
            case 'smoke_sensor':
                this.setupSmokeSensor();
                break;
            case 'gas_sensor':
                this.setupGasSensor();
                break;
            case 'leak_sensor':
                this.setupLeakSensor();
                break;
            default:
                this.platform.log.warn(`[${this.device.name}] Unknown sensor type: ${deviceType}`);
        }
    }
    setupMotionSensor() {
        this.primaryService =
            this.accessory.getService(this.platform.Service.MotionSensor) ||
                this.accessory.addService(this.platform.Service.MotionSensor);
        this.primaryService.setCharacteristic(this.platform.Characteristic.Name, this.device.name);
        const char = this.primaryService.getCharacteristic(this.platform.Characteristic.MotionDetected) || this.primaryService.addCharacteristic(this.platform.Characteristic.MotionDetected);
        char.onGet(() => {
            return !!this.getStatusValue('pir');
        });
    }
    setupContactSensor() {
        this.primaryService =
            this.accessory.getService(this.platform.Service.ContactSensor) ||
                this.accessory.addService(this.platform.Service.ContactSensor);
        this.primaryService.setCharacteristic(this.platform.Characteristic.Name, this.device.name);
        const char = this.primaryService.getCharacteristic(this.platform.Characteristic.ContactSensorState) || this.primaryService.addCharacteristic(this.platform.Characteristic.ContactSensorState);
        char.onGet(() => {
            const value = this.getStatusValue('doorcontact_state');
            // true = OPEN, false = CLOSED
            return value ? this.platform.Characteristic.ContactSensorState.CONTACT_NOT_DETECTED
                : this.platform.Characteristic.ContactSensorState.CONTACT_DETECTED;
        });
    }
    setupTemperatureSensor() {
        this.primaryService =
            this.accessory.getService(this.platform.Service.TemperatureSensor) ||
                this.accessory.addService(this.platform.Service.TemperatureSensor);
        this.primaryService.setCharacteristic(this.platform.Characteristic.Name, this.device.name);
        const char = this.primaryService.getCharacteristic(this.platform.Characteristic.CurrentTemperature) || this.primaryService.addCharacteristic(this.platform.Characteristic.CurrentTemperature);
        char.onGet(() => {
            const value = this.getStatusValue('va_temperature');
            if (typeof value !== 'number')
                return 0;
            // Divide by 10 to get actual temperature
            return value / 10;
        });
    }
    setupHumiditySensor() {
        this.primaryService =
            this.accessory.getService(this.platform.Service.HumiditySensor) ||
                this.accessory.addService(this.platform.Service.HumiditySensor);
        this.primaryService.setCharacteristic(this.platform.Characteristic.Name, this.device.name);
        const char = this.primaryService.getCharacteristic(this.platform.Characteristic.CurrentRelativeHumidity) || this.primaryService.addCharacteristic(this.platform.Characteristic.CurrentRelativeHumidity);
        char.onGet(() => {
            const value = this.getStatusValue('va_humidity');
            return typeof value === 'number' ? value : 0;
        });
    }
    setupSmokeSensor() {
        this.primaryService =
            this.accessory.getService(this.platform.Service.SmokeSensor) ||
                this.accessory.addService(this.platform.Service.SmokeSensor);
        this.primaryService.setCharacteristic(this.platform.Characteristic.Name, this.device.name);
        const char = this.primaryService.getCharacteristic(this.platform.Characteristic.SmokeDetected) || this.primaryService.addCharacteristic(this.platform.Characteristic.SmokeDetected);
        char.onGet(() => {
            const value = this.getStatusValue('smoke_sensor_status');
            // 'alarm' = DETECTED
            return value === 'alarm'
                ? this.platform.Characteristic.SmokeDetected.SMOKE_DETECTED
                : this.platform.Characteristic.SmokeDetected.SMOKE_NOT_DETECTED;
        });
    }
    setupGasSensor() {
        this.primaryService =
            this.accessory.getService(this.platform.Service.CarbonMonoxideSensor) ||
                this.accessory.addService(this.platform.Service.CarbonMonoxideSensor);
        this.primaryService.setCharacteristic(this.platform.Characteristic.Name, this.device.name);
        const char = this.primaryService.getCharacteristic(this.platform.Characteristic.CarbonMonoxideDetected) || this.primaryService.addCharacteristic(this.platform.Characteristic.CarbonMonoxideDetected);
        char.onGet(() => {
            const value = this.getStatusValue('gas_sensor_status');
            // 'alarm' = DETECTED
            return value === 'alarm'
                ? this.platform.Characteristic.CarbonMonoxideDetected.CO_LEVELS_ABNORMAL
                : this.platform.Characteristic.CarbonMonoxideDetected.CO_LEVELS_NORMAL;
        });
    }
    setupLeakSensor() {
        this.primaryService =
            this.accessory.getService(this.platform.Service.LeakSensor) ||
                this.accessory.addService(this.platform.Service.LeakSensor);
        this.primaryService.setCharacteristic(this.platform.Characteristic.Name, this.device.name);
        const char = this.primaryService.getCharacteristic(this.platform.Characteristic.LeakDetected) || this.primaryService.addCharacteristic(this.platform.Characteristic.LeakDetected);
        char.onGet(() => {
            const value = this.getStatusValue('watersensor_state');
            // 'alarm' = DETECTED
            return value === 'alarm'
                ? this.platform.Characteristic.LeakDetected.LEAK_DETECTED
                : this.platform.Characteristic.LeakDetected.LEAK_NOT_DETECTED;
        });
    }
    /**
     * Setup optional services like battery, additional temperature/humidity
     */
    setupOptionalServices() {
        this.setupBatteryService();
        this.setupAdditionalTemperatureSensor();
        this.setupAdditionalHumiditySensor();
    }
    setupBatteryService() {
        const hasBatteryPercentage = this.getStatusValue('battery_percentage') !== undefined;
        const hasBatteryState = this.getStatusValue('battery_state') !== undefined;
        if (!hasBatteryPercentage && !hasBatteryState) {
            return;
        }
        const service = this.accessory.getService(this.platform.Service.Battery) ||
            this.accessory.addService(this.platform.Service.Battery);
        if (hasBatteryPercentage) {
            const char = service.getCharacteristic(this.platform.Characteristic.BatteryLevel) || service.addCharacteristic(this.platform.Characteristic.BatteryLevel);
            char.onGet(() => {
                const value = this.getStatusValue('battery_percentage');
                return typeof value === 'number' ? value : 0;
            });
        }
        const statusChar = service.getCharacteristic(this.platform.Characteristic.StatusLowBattery) || service.addCharacteristic(this.platform.Characteristic.StatusLowBattery);
        statusChar.onGet(() => {
            const state = this.getStatusValue('battery_state');
            // 'low' = LOW_BATTERY
            return state === 'low'
                ? this.platform.Characteristic.StatusLowBattery.BATTERY_LEVEL_LOW
                : this.platform.Characteristic.StatusLowBattery.BATTERY_LEVEL_NORMAL;
        });
        this.additionalServices.push(service);
    }
    setupAdditionalTemperatureSensor() {
        if (this.getStatusValue('va_temperature') === undefined) {
            return;
        }
        // Don't add if it's already the primary service
        if (this.primaryService?.getServiceName?.() === 'Temperature Sensor') {
            return;
        }
        const service = this.accessory.getServiceById(this.platform.Service.TemperatureSensor, 'temperature') || this.accessory.addService(this.platform.Service.TemperatureSensor, `${this.device.name} Temperature`, 'temperature');
        const char = service.getCharacteristic(this.platform.Characteristic.CurrentTemperature) || service.addCharacteristic(this.platform.Characteristic.CurrentTemperature);
        char.onGet(() => {
            const value = this.getStatusValue('va_temperature');
            if (typeof value !== 'number')
                return 0;
            return value / 10;
        });
        this.additionalServices.push(service);
    }
    setupAdditionalHumiditySensor() {
        if (this.getStatusValue('va_humidity') === undefined) {
            return;
        }
        // Don't add if it's already the primary service
        if (this.primaryService?.getServiceName?.() === 'Humidity Sensor') {
            return;
        }
        const service = this.accessory.getServiceById(this.platform.Service.HumiditySensor, 'humidity') || this.accessory.addService(this.platform.Service.HumiditySensor, `${this.device.name} Humidity`, 'humidity');
        const char = service.getCharacteristic(this.platform.Characteristic.CurrentRelativeHumidity) || service.addCharacteristic(this.platform.Characteristic.CurrentRelativeHumidity);
        char.onGet(() => {
            const value = this.getStatusValue('va_humidity');
            return typeof value === 'number' ? value : 0;
        });
        this.additionalServices.push(service);
    }
    handleStatusUpdate() {
        // Update primary service characteristics
        if (this.primaryService) {
            const serviceName = this.primaryService.getServiceName?.();
            if (serviceName === 'Motion Sensor') {
                this.primaryService.updateCharacteristic(this.platform.Characteristic.MotionDetected, !!this.getStatusValue('pir'));
            }
            else if (serviceName === 'Contact Sensor') {
                const value = this.getStatusValue('doorcontact_state');
                this.primaryService.updateCharacteristic(this.platform.Characteristic.ContactSensorState, value ? this.platform.Characteristic.ContactSensorState.CONTACT_NOT_DETECTED
                    : this.platform.Characteristic.ContactSensorState.CONTACT_DETECTED);
            }
            else if (serviceName === 'Temperature Sensor') {
                const value = this.getStatusValue('va_temperature');
                if (typeof value === 'number') {
                    this.primaryService.updateCharacteristic(this.platform.Characteristic.CurrentTemperature, value / 10);
                }
            }
            else if (serviceName === 'Humidity Sensor') {
                const value = this.getStatusValue('va_humidity');
                if (typeof value === 'number') {
                    this.primaryService.updateCharacteristic(this.platform.Characteristic.CurrentRelativeHumidity, value);
                }
            }
            else if (serviceName === 'Smoke Sensor') {
                const value = this.getStatusValue('smoke_sensor_status');
                this.primaryService.updateCharacteristic(this.platform.Characteristic.SmokeDetected, value === 'alarm'
                    ? this.platform.Characteristic.SmokeDetected.SMOKE_DETECTED
                    : this.platform.Characteristic.SmokeDetected.SMOKE_NOT_DETECTED);
            }
            else if (serviceName === 'Carbon Monoxide Sensor') {
                const value = this.getStatusValue('gas_sensor_status');
                this.primaryService.updateCharacteristic(this.platform.Characteristic.CarbonMonoxideDetected, value === 'alarm'
                    ? this.platform.Characteristic.CarbonMonoxideDetected.CO_LEVELS_ABNORMAL
                    : this.platform.Characteristic.CarbonMonoxideDetected.CO_LEVELS_NORMAL);
            }
            else if (serviceName === 'Leak Sensor') {
                const value = this.getStatusValue('watersensor_state');
                this.primaryService.updateCharacteristic(this.platform.Characteristic.LeakDetected, value === 'alarm'
                    ? this.platform.Characteristic.LeakDetected.LEAK_DETECTED
                    : this.platform.Characteristic.LeakDetected.LEAK_NOT_DETECTED);
            }
        }
        // Update additional services
        for (const service of this.additionalServices) {
            const serviceName = service.getServiceName?.();
            if (serviceName === 'Temperature Sensor') {
                const value = this.getStatusValue('va_temperature');
                if (typeof value === 'number') {
                    service.updateCharacteristic(this.platform.Characteristic.CurrentTemperature, value / 10);
                }
            }
            else if (serviceName === 'Humidity Sensor') {
                const value = this.getStatusValue('va_humidity');
                if (typeof value === 'number') {
                    service.updateCharacteristic(this.platform.Characteristic.CurrentRelativeHumidity, value);
                }
            }
            else if (serviceName === 'Battery Service') {
                const percentage = this.getStatusValue('battery_percentage');
                if (typeof percentage === 'number') {
                    service.updateCharacteristic(this.platform.Characteristic.BatteryLevel, percentage);
                }
                const state = this.getStatusValue('battery_state');
                service.updateCharacteristic(this.platform.Characteristic.StatusLowBattery, state === 'low'
                    ? this.platform.Characteristic.StatusLowBattery.BATTERY_LEVEL_LOW
                    : this.platform.Characteristic.StatusLowBattery.BATTERY_LEVEL_NORMAL);
            }
        }
    }
}
