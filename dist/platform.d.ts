import { EventEmitter } from 'events';
import { API, DynamicPlatformPlugin, Logger, PlatformAccessory, Service, Characteristic } from 'homebridge';
import { type TuyaSmartPlatformConfig } from './types.js';
import { TuyaApi } from './api/tuyaApi.js';
/**
 * Homebridge Tuya Smart Platform Plugin
 * Manages device discovery, registration, and communication with Tuya Cloud API
 */
export declare class TuyaPlatform extends EventEmitter implements DynamicPlatformPlugin {
    readonly log: Logger;
    private readonly config;
    private readonly api;
    readonly Service: typeof Service;
    readonly Characteristic: typeof Characteristic;
    private readonly accessories;
    tuyaApi: TuyaApi;
    private tuyaMqtt;
    private pollingInterval;
    private isPolling;
    private isShuttingDown;
    constructor(log: Logger, config: TuyaSmartPlatformConfig, api: API);
    /**
     * Validates required configuration fields
     */
    private validateConfig;
    /**
     * Homebridge calls this when it is finished launching
     */
    onDidFinishLaunching(): Promise<void>;
    /**
     * Handles Homebridge accessory cache restoration
     */
    configureAccessory(accessory: PlatformAccessory): void;
    /**
     * Discovers devices from Tuya API and registers them
     */
    private discoverDevices;
    /**
     * Determines device type from category or device overrides
     */
    private determineDeviceType;
    /**
     * Checks if device is excluded via config
     */
    private isDeviceExcluded;
    /**
     * Registers or updates an accessory
     */
    private registerAccessory;
    /**
     * Creates the appropriate accessory class instance
     */
    private createAccessory;
    /**
     * Removes accessories that no longer exist in the device list
     */
    private removeStaleAccessories;
    /**
     * Sets up MQTT connection for real-time device updates
     */
    private setupMqtt;
    /**
     * Starts polling for device status updates
     */
    private startPolling;
    /**
     * Polls all devices for status updates
     */
    private pollDevices;
    /**
     * Stops polling
     */
    private stopPolling;
    /**
     * Handles platform shutdown
     */
    onShutdown(): Promise<void>;
}
