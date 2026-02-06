import type { PlatformAccessory } from 'homebridge';
import type { TuyaPlatform } from '../platform.js';
import type { TuyaDevice } from '../types.js';
import { BaseAccessory } from './baseAccessory.js';
export declare class LightAccessory extends BaseAccessory {
    private service;
    constructor(platform: TuyaPlatform, accessory: PlatformAccessory, device: TuyaDevice);
    private setupOnCharacteristic;
    private setupBrightnessCharacteristic;
    private setupColorTemperatureCharacteristic;
    private setupHueCharacteristic;
    private setupSaturationCharacteristic;
    /**
     * Find the first supported code from an array
     */
    private findSupportedCode;
    protected handleStatusUpdate(): void;
}
