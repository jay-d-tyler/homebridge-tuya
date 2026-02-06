import type { PlatformAccessory } from 'homebridge';
import type { TuyaPlatform } from '../platform.js';
import type { TuyaDevice } from '../types.js';
import { BaseAccessory } from './baseAccessory.js';
export declare class CoverAccessory extends BaseAccessory {
    private service;
    private positionCode;
    private controlCode;
    constructor(platform: TuyaPlatform, accessory: PlatformAccessory, device: TuyaDevice);
    /**
     * Find the position control code
     */
    private findPositionCode;
    /**
     * Find the control code (open/close/stop)
     */
    private findControlCode;
    private setupTargetPosition;
    private setupCurrentPosition;
    private setupPositionState;
    protected handleStatusUpdate(): void;
}
