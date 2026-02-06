import type { PlatformConfig } from 'homebridge';
import type { AppType, DeviceType } from './settings.js';
/**
 * Plugin configuration as defined in config.schema.json.
 */
export interface TuyaSmartPlatformConfig extends PlatformConfig {
    accessId: string;
    accessSecret: string;
    region: string;
    userId: string;
    appType?: AppType;
    pollingInterval?: number;
    enableMqtt?: boolean;
    debug?: boolean;
    deviceOverrides?: DeviceOverride[];
}
export interface DeviceOverride {
    deviceId: string;
    name?: string;
    deviceType?: DeviceType | 'auto';
    exclude?: boolean;
}
/**
 * Tuya API token response.
 */
export interface TuyaTokenResponse {
    access_token: string;
    refresh_token: string;
    expire_time: number;
    uid: string;
}
/**
 * Tuya API generic response wrapper.
 */
export interface TuyaApiResponse<T = unknown> {
    success: boolean;
    result: T;
    t: number;
    tid: string;
    code?: number;
    msg?: string;
}
/**
 * A Tuya device as returned by the device list API.
 */
export interface TuyaDevice {
    id: string;
    name: string;
    category: string;
    product_id: string;
    product_name: string;
    online: boolean;
    icon: string;
    ip?: string;
    local_key: string;
    sub: boolean;
    uuid: string;
    owner_id: string;
    status: TuyaDeviceStatus[];
}
/**
 * A single data point status for a Tuya device.
 */
export interface TuyaDeviceStatus {
    code: string;
    value: string | number | boolean;
}
/**
 * Tuya device command for controlling a device.
 */
export interface TuyaDeviceCommand {
    code: string;
    value: string | number | boolean;
}
/**
 * MQTT status message payload.
 */
export interface TuyaMqttMessage {
    devId: string;
    productKey: string;
    status: TuyaDeviceStatus[];
    t?: number;
}
/**
 * MQTT connection configuration returned by the Tuya API.
 */
export interface TuyaMqttConfig {
    url: string;
    client_id: string;
    username: string;
    password: string;
    source_topic: Record<string, string>;
    sink_topic: Record<string, string>;
    expire_time: number;
}
/**
 * Context stored on PlatformAccessory for cache restoration.
 */
export interface TuyaAccessoryContext {
    device: TuyaDevice;
    deviceType: DeviceType;
}
