'use strict';

import type { CharacteristicValue, PlatformAccessory } from 'homebridge';
import type { TuyaPlatform } from '../platform.js';
import type { TuyaDevice, TuyaAccessoryContext } from '../types.js';
import { BaseAccessory } from './baseAccessory.js';

export class SwitchAccessory extends BaseAccessory {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private services: any[] = [];

  constructor(
    platform: TuyaPlatform,
    accessory: PlatformAccessory,
    device: TuyaDevice,
  ) {
    super(platform, accessory, device);

    const context = accessory.context as TuyaAccessoryContext;
    const deviceType = context.deviceType;

    // Detect multi-gang switches
    const switchCodes = this.getSwitchCodes();

    if (switchCodes.length === 0) {
      platform.log.warn(`[${device.name}] No switch codes found`);
      return;
    }

    if (switchCodes.length === 1) {
      // Single switch
      this.setupSingleSwitch(switchCodes[0], deviceType);
    } else {
      // Multi-gang switch
      this.setupMultiGangSwitch(switchCodes, deviceType);
    }
  }

  /**
   * Get all supported switch codes
   */
  private getSwitchCodes(): string[] {
    const codes: string[] = [];
    for (let i = 1; i <= 6; i++) {
      const code = `switch_${i}`;
      if (this.getStatusValue(code) !== undefined) {
        codes.push(code);
      }
    }
    return codes;
  }

  /**
   * Setup single switch with one service
   */
  private setupSingleSwitch(code: string, deviceType: string): void {
    const serviceType = deviceType === 'outlet'
      ? this.platform.Service.Outlet
      : this.platform.Service.Switch;

    const service = this.accessory.getService(serviceType) ||
      this.accessory.addService(serviceType);

    service.setCharacteristic(
      this.platform.Characteristic.Name,
      this.device.name,
    );

    const onChar = service.getCharacteristic(this.platform.Characteristic.On) ||
      service.addCharacteristic(this.platform.Characteristic.On);

    onChar.onGet(() => {
      return !!this.getStatusValue(code);
    });

    onChar.onSet(async (value: CharacteristicValue) => {
      try {
        await this.platform.tuyaApi.sendCommands(this.device.id, [
          { code, value: !!value },
        ]);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.platform.log.error(
          `[${this.device.name}] Failed to set ${code}: ${message}`,
        );
        throw err;
      }
    });

    this.services.push(service);
  }

  /**
   * Setup multi-gang switch with multiple services
   */
  private setupMultiGangSwitch(codes: string[], deviceType: string): void {
    const serviceType = deviceType === 'outlet'
      ? this.platform.Service.Outlet
      : this.platform.Service.Switch;

    for (let i = 0; i < codes.length; i++) {
      const code = codes[i];
      const subtype = `switch_${i + 1}`;

      let service = this.accessory.getServiceById(serviceType, subtype);
      if (!service) {
        service = this.accessory.addService(serviceType, undefined, subtype);
      }

      service.setCharacteristic(
        this.platform.Characteristic.Name,
        `${this.device.name} ${i + 1}`,
      );

      const onChar = service.getCharacteristic(this.platform.Characteristic.On) ||
        service.addCharacteristic(this.platform.Characteristic.On);

      onChar.onGet(() => {
        return !!this.getStatusValue(code);
      });

      onChar.onSet(async (value: CharacteristicValue) => {
        try {
          await this.platform.tuyaApi.sendCommands(this.device.id, [
            { code, value: !!value },
          ]);
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          this.platform.log.error(
            `[${this.device.name}] Failed to set ${code}: ${message}`,
          );
          throw err;
        }
      });

      this.services.push(service);
    }
  }

  protected handleStatusUpdate(): void {
    // Update all switch services
    const switchCodes = this.getSwitchCodes();

    for (let i = 0; i < switchCodes.length && i < this.services.length; i++) {
      const code = switchCodes[i];
      const service = this.services[i];
      const isOn = !!this.getStatusValue(code);

      service.updateCharacteristic(
        this.platform.Characteristic.On,
        isOn,
      );
    }
  }
}
