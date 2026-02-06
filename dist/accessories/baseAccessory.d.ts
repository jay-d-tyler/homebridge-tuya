import type { PlatformAccessory } from 'homebridge';
import type { TuyaPlatform } from '../platform.js';
import type { TuyaDevice, TuyaDeviceStatus } from '../types.js';
export declare abstract class BaseAccessory {
    protected platform: TuyaPlatform;
    protected accessory: PlatformAccessory;
    protected device: TuyaDevice;
    protected statusCache: Map<string, string | number | boolean>;
    constructor(platform: TuyaPlatform, accessory: PlatformAccessory, device: TuyaDevice);
    /**
     * Get a status value from cache
     */
    protected getStatusValue(code: string): string | number | boolean | undefined;
    /**
     * Find the first supported status code from a list of candidates.
     * Returns the first code that has a value in the status cache.
     */
    protected findSupportedCode(codes: string[]): string | undefined;
    /**
     * Update status cache and handle the update
     */
    protected updateStatus(statuses: TuyaDeviceStatus[]): void;
    /**
     * Abstract method to be implemented by subclasses
     */
    protected abstract handleStatusUpdate(): void;
}
