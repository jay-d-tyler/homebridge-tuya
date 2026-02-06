import type { PlatformAccessory } from 'homebridge';
import type { TuyaPlatform } from '../platform.js';
import type { TuyaDevice } from '../types.js';
import { BaseAccessory } from './baseAccessory.js';
export declare class FanAccessory extends BaseAccessory {
    private service;
    constructor(platform: TuyaPlatform, accessory: PlatformAccessory, device: TuyaDevice);
    private setupActive;
    private setupRotationSpeed;
    private setupSwingMode;
    /**
     * Find the first supported code from an array
     */
    private findSupportedCode;
    /**
     * Map speed enum values to percentage (0-100)
     */
    private mapSpeedEnumToPercent;
    protected handleStatusUpdate(): void;
}
