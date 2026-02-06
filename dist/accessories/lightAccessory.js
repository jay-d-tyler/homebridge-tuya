'use strict';
import { BaseAccessory } from './baseAccessory.js';
export class LightAccessory extends BaseAccessory {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    service;
    constructor(platform, accessory, device) {
        super(platform, accessory, device);
        // Get or create Lightbulb service
        this.service =
            accessory.getService(platform.Service.Lightbulb) ||
                accessory.addService(platform.Service.Lightbulb);
        // Set accessory information
        this.service.setCharacteristic(platform.Characteristic.Name, device.name);
        // On characteristic
        this.setupOnCharacteristic();
        // Brightness characteristic
        this.setupBrightnessCharacteristic();
        // Color Temperature characteristic
        this.setupColorTemperatureCharacteristic();
        // Hue characteristic
        this.setupHueCharacteristic();
        // Saturation characteristic
        this.setupSaturationCharacteristic();
    }
    /**
     * Convert Tuya brightness (10-1000) to HomeKit brightness (0-100)
     */
    brightnessFromTuya(value) {
        return Math.round(((value - 10) / 990) * 100);
    }
    /**
     * Convert HomeKit brightness (0-100) to Tuya brightness (10-1000)
     */
    brightnessToTuya(value) {
        return Math.round((value / 100) * 990 + 10);
    }
    /**
     * Convert Tuya color temperature (0-1000) to HomeKit mired (140-500)
     */
    colorTempFromTuya(value) {
        return 140 + (value / 1000) * 360;
    }
    /**
     * Convert HomeKit color temperature mired (140-500) to Tuya (0-1000)
     */
    colorTempToTuya(value) {
        const tuyaValue = Math.round(((value - 140) / 360) * 1000);
        return Math.max(0, Math.min(1000, tuyaValue));
    }
    setupOnCharacteristic() {
        const onCode = this.findSupportedCode(['switch_led', 'switch_1']);
        if (!onCode) {
            this.platform.log.warn(`[${this.device.name}] No supported on/off code found`);
            return;
        }
        const char = this.service.getCharacteristic(this.platform.Characteristic.On) || this.service.addCharacteristic(this.platform.Characteristic.On);
        char.onGet(() => {
            return !!this.getStatusValue(onCode);
        });
        char.onSet(async (value) => {
            try {
                await this.platform.tuyaApi.sendCommands(this.device.id, [
                    { code: onCode, value },
                ]);
            }
            catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                this.platform.log.error(`[${this.device.name}] Failed to set on/off: ${message}`);
                throw err;
            }
        });
    }
    setupBrightnessCharacteristic() {
        const brightnessCode = this.findSupportedCode([
            'bright_value_v2',
            'bright_value',
        ]);
        if (!brightnessCode) {
            return;
        }
        const char = this.service.getCharacteristic(this.platform.Characteristic.Brightness) || this.service.addCharacteristic(this.platform.Characteristic.Brightness);
        char.onGet(() => {
            const value = this.getStatusValue(brightnessCode);
            if (typeof value !== 'number')
                return 0;
            return this.brightnessFromTuya(value);
        });
        char.onSet(async (value) => {
            try {
                const tuyaValue = this.brightnessToTuya(value);
                await this.platform.tuyaApi.sendCommands(this.device.id, [
                    { code: brightnessCode, value: tuyaValue },
                ]);
            }
            catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                this.platform.log.error(`[${this.device.name}] Failed to set brightness: ${message}`);
                throw err;
            }
        });
    }
    setupColorTemperatureCharacteristic() {
        const tempCode = this.findSupportedCode(['temp_value_v2', 'temp_value']);
        if (!tempCode) {
            return;
        }
        const char = this.service.getCharacteristic(this.platform.Characteristic.ColorTemperature) || this.service.addCharacteristic(this.platform.Characteristic.ColorTemperature);
        char.onGet(() => {
            const value = this.getStatusValue(tempCode);
            if (typeof value !== 'number')
                return 250;
            return this.colorTempFromTuya(value);
        });
        char.onSet(async (value) => {
            try {
                const tuyaValue = this.colorTempToTuya(value);
                await this.platform.tuyaApi.sendCommands(this.device.id, [
                    { code: tempCode, value: tuyaValue },
                ]);
            }
            catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                this.platform.log.error(`[${this.device.name}] Failed to set color temperature: ${message}`);
                throw err;
            }
        });
    }
    setupHueCharacteristic() {
        const colourCode = this.findSupportedCode([
            'colour_data_v2',
            'colour_data',
        ]);
        if (!colourCode) {
            return;
        }
        const char = this.service.getCharacteristic(this.platform.Characteristic.Hue) || this.service.addCharacteristic(this.platform.Characteristic.Hue);
        char.onGet(() => {
            const value = this.getStatusValue(colourCode);
            if (!value)
                return 0;
            try {
                const colourData = typeof value === 'string'
                    ? JSON.parse(value)
                    : value;
                return colourData.h ?? 0;
            }
            catch {
                return 0;
            }
        });
        char.onSet(async (value) => {
            try {
                const currentColour = this.getStatusValue(colourCode);
                let colourData = {};
                try {
                    if (currentColour) {
                        colourData = typeof currentColour === 'string'
                            ? JSON.parse(currentColour)
                            : currentColour;
                    }
                }
                catch {
                    // Use default
                }
                colourData.h = value;
                await this.platform.tuyaApi.sendCommands(this.device.id, [
                    { code: colourCode, value: JSON.stringify(colourData) },
                ]);
            }
            catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                this.platform.log.error(`[${this.device.name}] Failed to set hue: ${message}`);
                throw err;
            }
        });
    }
    setupSaturationCharacteristic() {
        const colourCode = this.findSupportedCode([
            'colour_data_v2',
            'colour_data',
        ]);
        if (!colourCode) {
            return;
        }
        const char = this.service.getCharacteristic(this.platform.Characteristic.Saturation) || this.service.addCharacteristic(this.platform.Characteristic.Saturation);
        char.onGet(() => {
            const value = this.getStatusValue(colourCode);
            if (!value)
                return 0;
            try {
                const colourData = typeof value === 'string'
                    ? JSON.parse(value)
                    : value;
                if (!colourData.s)
                    return 0;
                // Tuya 0-1000 → HomeKit 0-100
                return Math.round((colourData.s / 1000) * 100);
            }
            catch {
                return 0;
            }
        });
        char.onSet(async (value) => {
            try {
                const currentColour = this.getStatusValue(colourCode);
                let colourData = {};
                try {
                    if (currentColour) {
                        colourData = typeof currentColour === 'string'
                            ? JSON.parse(currentColour)
                            : currentColour;
                    }
                }
                catch {
                    // Use default
                }
                // HomeKit 0-100 → Tuya 0-1000
                colourData.s = Math.round((value / 100) * 1000);
                await this.platform.tuyaApi.sendCommands(this.device.id, [
                    { code: colourCode, value: JSON.stringify(colourData) },
                ]);
            }
            catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                this.platform.log.error(`[${this.device.name}] Failed to set saturation: ${message}`);
                throw err;
            }
        });
    }
    handleStatusUpdate() {
        // Update all characteristics from cache
        const onCode = this.findSupportedCode(['switch_led', 'switch_1']);
        if (onCode !== undefined) {
            this.service.updateCharacteristic(this.platform.Characteristic.On, !!this.getStatusValue(onCode));
        }
        const brightnessCode = this.findSupportedCode([
            'bright_value_v2',
            'bright_value',
        ]);
        if (brightnessCode !== undefined) {
            const value = this.getStatusValue(brightnessCode);
            if (typeof value === 'number') {
                const brightness = this.brightnessFromTuya(value);
                this.service.updateCharacteristic(this.platform.Characteristic.Brightness, brightness);
            }
        }
        const tempCode = this.findSupportedCode(['temp_value_v2', 'temp_value']);
        if (tempCode !== undefined) {
            const value = this.getStatusValue(tempCode);
            if (typeof value === 'number') {
                const temp = this.colorTempFromTuya(value);
                this.service.updateCharacteristic(this.platform.Characteristic.ColorTemperature, temp);
            }
        }
        const colourCode = this.findSupportedCode([
            'colour_data_v2',
            'colour_data',
        ]);
        if (colourCode !== undefined) {
            const value = this.getStatusValue(colourCode);
            if (value) {
                try {
                    const colourData = typeof value === 'string'
                        ? JSON.parse(value)
                        : value;
                    if (colourData.h !== undefined) {
                        this.service.updateCharacteristic(this.platform.Characteristic.Hue, colourData.h);
                    }
                    if (colourData.s !== undefined) {
                        const saturation = Math.round((colourData.s / 1000) * 100);
                        this.service.updateCharacteristic(this.platform.Characteristic.Saturation, saturation);
                    }
                }
                catch {
                    // Ignore parse errors
                }
            }
        }
    }
}
