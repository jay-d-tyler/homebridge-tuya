'use strict';

import type { PlatformAccessory } from 'homebridge';
import type { TuyaPlatform } from '../platform.js';
import type { TuyaDevice } from '../types.js';
import { BaseAccessory } from './baseAccessory.js';

export class CoverAccessory extends BaseAccessory {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private service: any;
  private positionCode: string;
  private controlCode: string | undefined;

  constructor(
    platform: TuyaPlatform,
    accessory: PlatformAccessory,
    device: TuyaDevice,
  ) {
    super(platform, accessory, device);

    // Find the position control code
    this.positionCode = this.findPositionCode();
    this.controlCode = this.findControlCode();

    if (!this.positionCode) {
      platform.log.warn(`[${device.name}] No position control code found`);
      return;
    }

    this.service =
      accessory.getService(platform.Service.WindowCovering) ||
      accessory.addService(platform.Service.WindowCovering);

    this.service.setCharacteristic(
      platform.Characteristic.Name,
      device.name,
    );

    this.setupTargetPosition();
    this.setupCurrentPosition();
    this.setupPositionState();
  }

  /**
   * Find the position control code
   */
  private findPositionCode(): string {
    if (this.getStatusValue('percent_control') !== undefined) {
      return 'percent_control';
    }
    if (this.getStatusValue('position') !== undefined) {
      return 'position';
    }
    return '';
  }

  /**
   * Find the control code (open/close/stop)
   */
  private findControlCode(): string | undefined {
    if (this.getStatusValue('control') !== undefined) {
      return 'control';
    }
    return undefined;
  }

  private setupTargetPosition(): void {
    const char = this.service.getCharacteristic(
      this.platform.Characteristic.TargetPosition,
    ) || this.service.addCharacteristic(
      this.platform.Characteristic.TargetPosition,
    );

    char.onGet(() => {
      const value = this.getStatusValue(this.positionCode);
      return typeof value === 'number' ? value : 0;
    });

    char.onSet(async (value: number) => {
      // Clamp to valid range
      const position = Math.max(0, Math.min(100, value));

      try {
        await this.platform.tuyaApi.sendCommands(this.device.id, [
          { code: this.positionCode, value: position },
        ]);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.platform.log.error(
          `[${this.device.name}] Failed to set target position: ${message}`,
        );
        throw err;
      }
    });
  }

  private setupCurrentPosition(): void {
    const char = this.service.getCharacteristic(
      this.platform.Characteristic.CurrentPosition,
    ) || this.service.addCharacteristic(
      this.platform.Characteristic.CurrentPosition,
    );

    char.onGet(() => {
      const value = this.getStatusValue(this.positionCode);
      return typeof value === 'number' ? value : 0;
    });
  }

  private setupPositionState(): void {
    const char = this.service.getCharacteristic(
      this.platform.Characteristic.PositionState,
    ) || this.service.addCharacteristic(
      this.platform.Characteristic.PositionState,
    );

    char.onGet(() => {
      if (!this.controlCode) {
        // If no control code, derive from position change (assume STOPPED by default)
        return this.platform.Characteristic.PositionState.STOPPED;
      }

      const control = this.getStatusValue(this.controlCode);

      if (control === 'open') {
        return this.platform.Characteristic.PositionState.INCREASING;
      } else if (control === 'close') {
        return this.platform.Characteristic.PositionState.DECREASING;
      } else {
        return this.platform.Characteristic.PositionState.STOPPED;
      }
    });
  }

  protected handleStatusUpdate(): void {
    // Update target position
    const position = this.getStatusValue(this.positionCode);
    if (typeof position === 'number') {
      this.service.updateCharacteristic(
        this.platform.Characteristic.TargetPosition,
        position,
      );
      this.service.updateCharacteristic(
        this.platform.Characteristic.CurrentPosition,
        position,
      );
    }

    // Update position state
    if (this.controlCode) {
      const control = this.getStatusValue(this.controlCode);
      let state = this.platform.Characteristic.PositionState.STOPPED;

      if (control === 'open') {
        state = this.platform.Characteristic.PositionState.INCREASING;
      } else if (control === 'close') {
        state = this.platform.Characteristic.PositionState.DECREASING;
      }

      this.service.updateCharacteristic(
        this.platform.Characteristic.PositionState,
        state,
      );
    }
  }
}
