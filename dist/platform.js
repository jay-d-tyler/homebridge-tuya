'use strict';
import { EventEmitter } from 'events';
import { PLATFORM_NAME, PLUGIN_NAME, TUYA_API_REGIONS, TUYA_CATEGORY_MAP, POLLING_CONFIG, } from './settings.js';
import { TuyaApi } from './api/tuyaApi.js';
import { TuyaMqtt } from './api/tuyaMqtt.js';
import { LightAccessory } from './accessories/lightAccessory.js';
import { SwitchAccessory } from './accessories/switchAccessory.js';
import { SensorAccessory } from './accessories/sensorAccessory.js';
import { CoverAccessory } from './accessories/coverAccessory.js';
import { FanAccessory } from './accessories/fanAccessory.js';
/**
 * Homebridge Tuya Smart Platform Plugin
 * Manages device discovery, registration, and communication with Tuya Cloud API
 */
export class TuyaPlatform extends EventEmitter {
    log;
    config;
    api;
    Service;
    Characteristic;
    accessories = new Map();
    tuyaApi;
    tuyaMqtt = null;
    pollingInterval = null;
    isPolling = false;
    isShuttingDown = false;
    constructor(log, config, api) {
        super();
        this.log = log;
        this.config = config;
        this.api = api;
        this.Service = api.hap.Service;
        this.Characteristic = api.hap.Characteristic;
        this.validateConfig();
        const appType = config.appType ?? 'smartlife';
        this.log.info(`Configured for ${appType === 'smartlife' ? 'Smart Life' : 'Tuya Smart'} app (region: ${config.region})`);
        this.log.debug('Tuya platform initialized with config:', {
            appType,
            region: config.region,
            enableMqtt: config.enableMqtt ?? true,
            pollingInterval: config.pollingInterval ?? POLLING_CONFIG.DEFAULT_INTERVAL,
            debug: config.debug ?? false,
        });
        this.api.on("didFinishLaunching" /* APIEvent.DID_FINISH_LAUNCHING */, () => {
            this.onDidFinishLaunching().catch((error) => {
                this.log.error('Error during platform launch:', error);
            });
        });
        this.api.on("shutdown" /* APIEvent.SHUTDOWN */, () => {
            this.onShutdown().catch((error) => {
                this.log.error('Error during platform shutdown:', error);
            });
        });
    }
    /**
     * Validates required configuration fields
     */
    validateConfig() {
        const requiredFields = [
            'accessId',
            'accessSecret',
            'region',
            'userId',
        ];
        for (const field of requiredFields) {
            if (!this.config[field]) {
                throw new Error(`Missing required config field: ${String(field)}`);
            }
        }
        // Validate region
        if (!TUYA_API_REGIONS[this.config.region]) {
            throw new Error(`Invalid region "${this.config.region}". Must be one of: ${Object.keys(TUYA_API_REGIONS).join(', ')}`);
        }
        // Validate appType if provided
        if (this.config.appType && !['smartlife', 'tuyasmart'].includes(this.config.appType)) {
            throw new Error(`Invalid appType "${this.config.appType}". Must be "smartlife" or "tuyasmart"`);
        }
    }
    /**
     * Homebridge calls this when it is finished launching
     */
    async onDidFinishLaunching() {
        this.log.info('Finishing platform launch...');
        try {
            // Initialize Tuya API
            this.tuyaApi = new TuyaApi(this.config.accessId, this.config.accessSecret, this.config.region, this.config.userId, this.config.debug ? this.log : undefined);
            // Get initial token
            await this.tuyaApi.getToken();
            this.log.info('Successfully obtained Tuya API token');
            // Discover and register devices
            await this.discoverDevices();
            // Set up MQTT or polling
            const enableMqtt = this.config.enableMqtt ?? true;
            if (enableMqtt) {
                try {
                    await this.setupMqtt();
                }
                catch (error) {
                    this.log.warn('Failed to set up MQTT, falling back to polling:', error);
                    this.startPolling();
                }
            }
            else {
                this.log.info('MQTT disabled, using polling mode');
                this.startPolling();
            }
            this.log.info('Platform launch completed successfully');
        }
        catch (error) {
            this.log.error('Fatal error during platform launch:', error);
            throw error;
        }
    }
    /**
     * Handles Homebridge accessory cache restoration
     */
    configureAccessory(accessory) {
        this.log.debug(`Configuring accessory: ${accessory.displayName}`);
        this.accessories.set(accessory.UUID, accessory);
    }
    /**
     * Discovers devices from Tuya API and registers them
     */
    async discoverDevices() {
        this.log.info('Discovering devices...');
        try {
            const devices = await this.tuyaApi.getDevices();
            this.log.info(`Found ${devices.length} device(s)`);
            const deviceUuids = new Set();
            for (const device of devices) {
                try {
                    // Determine device type
                    const deviceType = this.determineDeviceType(device);
                    // Check if device is excluded
                    if (this.isDeviceExcluded(device.id)) {
                        this.log.info(`Skipping excluded device: ${device.name} (${device.id})`);
                        continue;
                    }
                    // Skip unsupported device types
                    if (!deviceType) {
                        this.log.warn(`Unsupported device category: ${device.category} (${device.name})`);
                        continue;
                    }
                    const uuid = this.api.hap.uuid.generate(device.id);
                    deviceUuids.add(uuid);
                    // Register or update accessory
                    this.registerAccessory(device, deviceType, uuid);
                }
                catch (error) {
                    this.log.error(`Error processing device ${device.name}:`, error);
                }
            }
            // Remove stale accessories
            this.removeStaleAccessories(deviceUuids);
            this.log.info('Device discovery completed');
        }
        catch (error) {
            this.log.error('Error discovering devices:', error);
            throw error;
        }
    }
    /**
     * Determines device type from category or device overrides
     */
    determineDeviceType(device) {
        // Check device overrides first
        const override = this.config.deviceOverrides?.find((o) => o.deviceId === device.id);
        if (override?.deviceType && override.deviceType !== 'auto') {
            return override.deviceType;
        }
        // Map Tuya category to device type
        const mappedType = TUYA_CATEGORY_MAP[device.category];
        return mappedType || null;
    }
    /**
     * Checks if device is excluded via config
     */
    isDeviceExcluded(deviceId) {
        const override = this.config.deviceOverrides?.find((o) => o.deviceId === deviceId);
        return override?.exclude ?? false;
    }
    /**
     * Registers or updates an accessory
     */
    registerAccessory(device, deviceType, uuid) {
        const overrideName = this.config.deviceOverrides?.find((o) => o.deviceId === device.id)?.name;
        const displayName = overrideName || device.name;
        let accessory = this.accessories.get(uuid);
        if (!accessory) {
            // Create new accessory
            accessory = new this.api.platformAccessory(displayName, uuid);
            this.log.info(`Registering new accessory: ${displayName}`);
            this.accessories.set(uuid, accessory);
            this.api.registerPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [
                accessory,
            ]);
        }
        else {
            // Update existing accessory
            accessory.displayName = displayName;
            this.api.updatePlatformAccessories([accessory]);
            this.log.debug(`Updated accessory: ${displayName}`);
        }
        // Store context for accessory
        const context = {
            device,
            deviceType,
        };
        accessory.context = context;
        // Create or update accessory implementation
        this.createAccessory(device, deviceType, accessory);
    }
    /**
     * Creates the appropriate accessory class instance
     */
    createAccessory(device, deviceType, accessory) {
        // Set up AccessoryInformation service
        const informationService = accessory.getService(this.Service.AccessoryInformation) ||
            accessory.addService(this.Service.AccessoryInformation);
        informationService
            .setCharacteristic(this.Characteristic.Manufacturer, 'Tuya')
            .setCharacteristic(this.Characteristic.Model, device.product_name || 'Unknown')
            .setCharacteristic(this.Characteristic.SerialNumber, device.id)
            .setCharacteristic(this.Characteristic.FirmwareRevision, '1.0.0');
        // Remove existing services (except AccessoryInformation)
        const existingServices = accessory.services.filter((s) => s.UUID !== this.Service.AccessoryInformation.UUID);
        for (const service of existingServices) {
            accessory.removeService(service);
        }
        // Instantiate appropriate accessory class
        switch (deviceType) {
            case 'light':
                new LightAccessory(this, accessory, device);
                break;
            case 'switch':
            case 'outlet':
                new SwitchAccessory(this, accessory, device);
                break;
            case 'cover':
                new CoverAccessory(this, accessory, device);
                break;
            case 'fan':
                new FanAccessory(this, accessory, device);
                break;
            case 'motion_sensor':
            case 'contact_sensor':
            case 'temperature_sensor':
            case 'humidity_sensor':
            case 'smoke_sensor':
            case 'gas_sensor':
            case 'leak_sensor':
                new SensorAccessory(this, accessory, device);
                break;
            default:
                this.log.warn(`Unknown device type: ${deviceType}`);
        }
        this.log.debug(`Created ${deviceType} accessory for device: ${device.name}`);
    }
    /**
     * Removes accessories that no longer exist in the device list
     */
    removeStaleAccessories(currentDeviceUuids) {
        const stalAccessories = [];
        this.accessories.forEach((accessory, uuid) => {
            if (!currentDeviceUuids.has(uuid)) {
                this.log.info(`Removing stale accessory: ${accessory.displayName}`);
                stalAccessories.push(accessory);
                this.accessories.delete(uuid);
            }
        });
        if (stalAccessories.length > 0) {
            this.api.unregisterPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, stalAccessories);
        }
    }
    /**
     * Sets up MQTT connection for real-time device updates
     */
    async setupMqtt() {
        this.log.info('Setting up MQTT connection...');
        try {
            const mqttConfig = await this.tuyaApi.getMqttConfig();
            this.tuyaMqtt = new TuyaMqtt(mqttConfig, this.config.debug ? this.log : undefined);
            this.tuyaMqtt.on('deviceStatusUpdate', (deviceId, status) => {
                this.log.debug(`MQTT update received for device: ${deviceId}`);
                this.emit('deviceStatusUpdate', deviceId, status);
            });
            this.tuyaMqtt.on('connectionLost', () => {
                this.log.warn('MQTT connection lost, starting polling fallback');
                this.startPolling();
            });
            await this.tuyaMqtt.connect();
            this.log.info('MQTT connection established');
        }
        catch (error) {
            this.log.error('Failed to set up MQTT:', error);
            throw error;
        }
    }
    /**
     * Starts polling for device status updates
     */
    startPolling() {
        if (this.pollingInterval) {
            this.log.warn('Polling already active');
            return;
        }
        const pollingInterval = this.config.pollingInterval ?? POLLING_CONFIG.DEFAULT_INTERVAL;
        // Validate polling interval
        const validatedInterval = Math.max(POLLING_CONFIG.MIN_INTERVAL, Math.min(pollingInterval, POLLING_CONFIG.MAX_INTERVAL));
        if (validatedInterval !== pollingInterval) {
            this.log.warn(`Polling interval adjusted to ${validatedInterval}ms (was ${pollingInterval}ms)`);
        }
        this.log.info(`Starting polling with interval: ${validatedInterval}ms`);
        this.pollingInterval = setInterval(() => {
            this.pollDevices().catch((error) => {
                this.log.error('Error during polling:', error);
            });
        }, validatedInterval);
    }
    /**
     * Polls all devices for status updates
     */
    async pollDevices() {
        if (this.isShuttingDown || this.isPolling) {
            return;
        }
        this.isPolling = true;
        try {
            const devices = await this.tuyaApi.getDevices();
            for (const device of devices) {
                if (device.status && device.status.length > 0) {
                    this.emit('deviceStatusUpdate', device.id, device.status);
                }
            }
        }
        catch (error) {
            this.log.error('Error polling devices:', error);
        }
        finally {
            this.isPolling = false;
        }
    }
    /**
     * Stops polling
     */
    stopPolling() {
        if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
            this.pollingInterval = null;
            this.log.info('Polling stopped');
        }
    }
    /**
     * Handles platform shutdown
     */
    async onShutdown() {
        this.isShuttingDown = true;
        this.log.info('Platform shutting down...');
        try {
            // Stop polling
            this.stopPolling();
            // Disconnect MQTT
            if (this.tuyaMqtt) {
                try {
                    this.tuyaMqtt.disconnect();
                    this.log.info('MQTT disconnected');
                }
                catch (error) {
                    this.log.error('Error disconnecting MQTT:', error);
                }
            }
            this.log.info('Platform shutdown completed');
        }
        catch (error) {
            this.log.error('Error during platform shutdown:', error);
        }
    }
}
