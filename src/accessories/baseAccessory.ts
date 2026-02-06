'use strict';

import type { PlatformAccessory } from 'homebridge';
import type { TuyaPlatform } from '../platform.js';
import type { TuyaDevice, TuyaDeviceStatus } from '../types.js';

export abstract class BaseAccessory {
  protected statusCache: Map<string, string | number | boolean>;

  constructor(
    protected platform: TuyaPlatform,
    protected accessory: PlatformAccessory,
    protected device: TuyaDevice,
  ) {
    this.statusCache = new Map();

    // Initialize cache from device status
    for (const status of device.status) {
      this.statusCache.set(status.code, status.value);
    }

    // Listen for real-time status updates
    this.platform.on('deviceStatusUpdate', (deviceId: string, statuses: TuyaDeviceStatus[]) => {
      if (deviceId === this.device.id) {
        this.updateStatus(statuses);
      }
    });
  }

  /**
   * Get a status value from cache
   */
  protected getStatusValue(code: string): string | number | boolean | undefined {
    return this.statusCache.get(code);
  }

  /**
   * Find the first supported status code from a list of candidates.
   * Returns the first code that has a value in the status cache.
   */
  protected findSupportedCode(codes: string[]): string | undefined {
    for (const code of codes) {
      if (this.getStatusValue(code) !== undefined) {
        return code;
      }
    }
    return undefined;
  }

  /**
   * Update status cache and handle the update
   */
  protected updateStatus(statuses: TuyaDeviceStatus[]): void {
    for (const status of statuses) {
      this.statusCache.set(status.code, status.value);
    }
    this.handleStatusUpdate();
  }

  /**
   * Abstract method to be implemented by subclasses
   */
  protected abstract handleStatusUpdate(): void;
}
