'use strict';
export class BaseAccessory {
    platform;
    accessory;
    device;
    statusCache;
    constructor(platform, accessory, device) {
        this.platform = platform;
        this.accessory = accessory;
        this.device = device;
        this.statusCache = new Map();
        // Initialize cache from device status
        for (const status of device.status) {
            this.statusCache.set(status.code, status.value);
        }
        // Listen for real-time status updates
        this.platform.on('deviceStatusUpdate', (deviceId, statuses) => {
            if (deviceId === this.device.id) {
                this.updateStatus(statuses);
            }
        });
    }
    /**
     * Get a status value from cache
     */
    getStatusValue(code) {
        return this.statusCache.get(code);
    }
    /**
     * Find the first supported status code from a list of candidates.
     * Returns the first code that has a value in the status cache.
     */
    findSupportedCode(codes) {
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
    updateStatus(statuses) {
        for (const status of statuses) {
            this.statusCache.set(status.code, status.value);
        }
        this.handleStatusUpdate();
    }
}
