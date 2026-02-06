import type { PlatformAccessory } from 'homebridge';
import type { TuyaPlatform } from '../platform.js';
import type { TuyaDevice } from '../types.js';
import { BaseAccessory } from './baseAccessory.js';
export declare class LightAccessory extends BaseAccessory {
    private service;
    constructor(platform: TuyaPlatform, accessory: PlatformAccessory, device: TuyaDevice);
    /**
     * Convert Tuya brightness (10-1000) to HomeKit brightness (0-100)
     */
    private brightnessFromTuya;
    /**
     * Convert HomeKit brightness (0-100) to Tuya brightness (10-1000)
     */
    private brightnessToTuya;
    /**
     * Convert Tuya color temperature (0-1000) to HomeKit mired (140-500)
     */
    private colorTempFromTuya;
    /**
     * Convert HomeKit color temperature mired (140-500) to Tuya (0-1000)
     */
    private colorTempToTuya;
    private setupOnCharacteristic;
    private setupBrightnessCharacteristic;
    private setupColorTemperatureCharacteristic;
    private setupHueCharacteristic;
    private setupSaturationCharacteristic;
    protected handleStatusUpdate(): void;
}
