import type { PlatformAccessory } from 'homebridge';
import type { TuyaPlatform } from '../platform.js';
import type { TuyaDevice } from '../types.js';
import { BaseAccessory } from './baseAccessory.js';
export declare class SwitchAccessory extends BaseAccessory {
    private services;
    constructor(platform: TuyaPlatform, accessory: PlatformAccessory, device: TuyaDevice);
    /**
     * Get all supported switch codes
     */
    private getSwitchCodes;
    /**
     * Setup single switch with one service
     */
    private setupSingleSwitch;
    /**
     * Setup multi-gang switch with multiple services
     */
    private setupMultiGangSwitch;
    protected handleStatusUpdate(): void;
}
