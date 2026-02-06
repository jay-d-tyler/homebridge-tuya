import type { PlatformAccessory } from 'homebridge';
import type { TuyaPlatform } from '../platform.js';
import type { TuyaDevice } from '../types.js';
import { BaseAccessory } from './baseAccessory.js';
export declare class SensorAccessory extends BaseAccessory {
    private primaryService;
    private additionalServices;
    constructor(platform: TuyaPlatform, accessory: PlatformAccessory, device: TuyaDevice);
    /**
     * Setup the primary sensor service based on device type
     */
    private setupPrimaryService;
    private setupMotionSensor;
    private setupContactSensor;
    private setupTemperatureSensor;
    private setupHumiditySensor;
    private setupSmokeSensor;
    private setupGasSensor;
    private setupLeakSensor;
    /**
     * Setup optional services like battery, additional temperature/humidity
     */
    private setupOptionalServices;
    private setupBatteryService;
    private setupAdditionalTemperatureSensor;
    private setupAdditionalHumiditySensor;
    protected handleStatusUpdate(): void;
}
