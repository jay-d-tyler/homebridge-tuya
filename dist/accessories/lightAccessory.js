'use strict';
import { BaseAccessory } from './baseAccessory.js';
export class LightAccessory extends BaseAccessory {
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
        char.onSet((value) => {
            this.platform.tuyaApi.sendCommands(this.device.id, [
                { code: onCode, value },
            ]).catch((err) => {
                this.platform.log.error(`[${this.device.name}] Failed to set on/off: ${err.message}`);
            });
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
            // Tuya 10-1000 → HomeKit 0-100
            return Math.round(((value - 10) / 990) * 100);
        });
        char.onSet((value) => {
            // HomeKit 0-100 → Tuya 10-1000
            const tuyaValue = Math.round((value / 100) * 990 + 10);
            this.platform.tuyaApi.sendCommands(this.device.id, [
                { code: brightnessCode, value: tuyaValue },
            ]).catch((err) => {
                this.platform.log.error(`[${this.device.name}] Failed to set brightness: ${err.message}`);
            });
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
            // Tuya 0-1000 → HomeKit 140-500 mired
            return 140 + (value / 1000) * 360;
        });
        char.onSet((value) => {
            // HomeKit 140-500 mired → Tuya 0-1000
            const tuyaValue = Math.round(((value - 140) / 360) * 1000);
            this.platform.tuyaApi.sendCommands(this.device.id, [
                { code: tempCode, value: Math.max(0, Math.min(1000, tuyaValue)) },
            ]).catch((err) => {
                this.platform.log.error(`[${this.device.name}] Failed to set color temperature: ${err.message}`);
            });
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
        char.onSet((value) => {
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
            this.platform.tuyaApi.sendCommands(this.device.id, [
                { code: colourCode, value: JSON.stringify(colourData) },
            ]).catch((err) => {
                this.platform.log.error(`[${this.device.name}] Failed to set hue: ${err.message}`);
            });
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
        char.onSet((value) => {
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
            this.platform.tuyaApi.sendCommands(this.device.id, [
                { code: colourCode, value: JSON.stringify(colourData) },
            ]).catch((err) => {
                this.platform.log.error(`[${this.device.name}] Failed to set saturation: ${err.message}`);
            });
        });
    }
    /**
     * Find the first supported code from an array
     */
    findSupportedCode(codes) {
        for (const code of codes) {
            if (this.getStatusValue(code) !== undefined) {
                return code;
            }
        }
        return undefined;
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
                const brightness = Math.round(((value - 10) / 990) * 100);
                this.service.updateCharacteristic(this.platform.Characteristic.Brightness, brightness);
            }
        }
        const tempCode = this.findSupportedCode(['temp_value_v2', 'temp_value']);
        if (tempCode !== undefined) {
            const value = this.getStatusValue(tempCode);
            if (typeof value === 'number') {
                const temp = 140 + (value / 1000) * 360;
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
