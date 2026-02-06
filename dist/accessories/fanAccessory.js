'use strict';
import { BaseAccessory } from './baseAccessory.js';
export class FanAccessory extends BaseAccessory {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    service;
    constructor(platform, accessory, device) {
        super(platform, accessory, device);
        this.service =
            accessory.getService(platform.Service.Fanv2) ||
                accessory.addService(platform.Service.Fanv2);
        this.service.setCharacteristic(platform.Characteristic.Name, device.name);
        this.setupActive();
        this.setupRotationSpeed();
        this.setupSwingMode();
    }
    setupActive() {
        const code = this.findSupportedCode(['switch', 'switch_fan']);
        if (!code) {
            this.platform.log.warn(`[${this.device.name}] No supported fan active code found`);
            return;
        }
        const char = this.service.getCharacteristic(this.platform.Characteristic.Active) || this.service.addCharacteristic(this.platform.Characteristic.Active);
        char.onGet(() => {
            const isOn = !!this.getStatusValue(code);
            return isOn
                ? this.platform.Characteristic.Active.ACTIVE
                : this.platform.Characteristic.Active.INACTIVE;
        });
        char.onSet(async (value) => {
            try {
                const isActive = value === this.platform.Characteristic.Active.ACTIVE;
                await this.platform.tuyaApi.sendCommands(this.device.id, [
                    { code, value: isActive },
                ]);
            }
            catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                this.platform.log.error(`[${this.device.name}] Failed to set fan active: ${message}`);
                throw err;
            }
        });
    }
    setupRotationSpeed() {
        const code = this.findSupportedCode(['fan_speed_percent', 'speed']);
        if (!code) {
            return;
        }
        const char = this.service.getCharacteristic(this.platform.Characteristic.RotationSpeed) || this.service.addCharacteristic(this.platform.Characteristic.RotationSpeed);
        char.onGet(() => {
            const value = this.getStatusValue(code);
            if (value === undefined)
                return 0;
            // If numeric 0-100, use directly
            if (typeof value === 'number') {
                return Math.max(0, Math.min(100, value));
            }
            // If string enum, map to percentage
            return this.mapSpeedEnumToPercent(value.toString());
        });
        char.onSet(async (value) => {
            try {
                // Clamp to 0-100
                const speed = Math.max(0, Math.min(100, value));
                await this.platform.tuyaApi.sendCommands(this.device.id, [
                    { code, value: speed },
                ]);
            }
            catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                this.platform.log.error(`[${this.device.name}] Failed to set rotation speed: ${message}`);
                throw err;
            }
        });
    }
    setupSwingMode() {
        const horizontalCode = this.findSupportedCode([
            'switch_horizontal',
        ]);
        const verticalCode = this.findSupportedCode([
            'switch_vertical',
        ]);
        // Use horizontal swing as primary, fallback to vertical
        const swingCode = horizontalCode || verticalCode;
        if (!swingCode) {
            return;
        }
        const char = this.service.getCharacteristic(this.platform.Characteristic.SwingMode) || this.service.addCharacteristic(this.platform.Characteristic.SwingMode);
        char.onGet(() => {
            const isEnabled = !!this.getStatusValue(swingCode);
            return isEnabled
                ? this.platform.Characteristic.SwingMode.SWING_ENABLED
                : this.platform.Characteristic.SwingMode.SWING_DISABLED;
        });
        char.onSet(async (value) => {
            try {
                const isEnabled = value === this.platform.Characteristic.SwingMode.SWING_ENABLED;
                await this.platform.tuyaApi.sendCommands(this.device.id, [
                    { code: swingCode, value: isEnabled },
                ]);
            }
            catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                this.platform.log.error(`[${this.device.name}] Failed to set swing mode: ${message}`);
                throw err;
            }
        });
    }
    /**
     * Map speed enum values to percentage (0-100)
     */
    mapSpeedEnumToPercent(speed) {
        // Common fan speed enum mappings
        const mappings = {
            'low': 33,
            'medium': 66,
            'high': 100,
            'off': 0,
            '1': 25,
            '2': 50,
            '3': 75,
            '4': 100,
        };
        return mappings[speed.toLowerCase()] ?? 0;
    }
    handleStatusUpdate() {
        // Update Active characteristic
        const activeCode = this.findSupportedCode(['switch', 'switch_fan']);
        if (activeCode !== undefined) {
            const isOn = !!this.getStatusValue(activeCode);
            this.service.updateCharacteristic(this.platform.Characteristic.Active, isOn
                ? this.platform.Characteristic.Active.ACTIVE
                : this.platform.Characteristic.Active.INACTIVE);
        }
        // Update RotationSpeed characteristic
        const speedCode = this.findSupportedCode(['fan_speed_percent', 'speed']);
        if (speedCode !== undefined) {
            const value = this.getStatusValue(speedCode);
            if (value !== undefined) {
                let speed = 0;
                if (typeof value === 'number') {
                    speed = Math.max(0, Math.min(100, value));
                }
                else {
                    speed = this.mapSpeedEnumToPercent(value.toString());
                }
                this.service.updateCharacteristic(this.platform.Characteristic.RotationSpeed, speed);
            }
        }
        // Update SwingMode characteristic
        const swingCode = this.findSupportedCode(['switch_horizontal', 'switch_vertical']);
        if (swingCode !== undefined) {
            const isEnabled = !!this.getStatusValue(swingCode);
            this.service.updateCharacteristic(this.platform.Characteristic.SwingMode, isEnabled
                ? this.platform.Characteristic.SwingMode.SWING_ENABLED
                : this.platform.Characteristic.SwingMode.SWING_DISABLED);
        }
    }
}
