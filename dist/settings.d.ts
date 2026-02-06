export declare const PLATFORM_NAME = "Tuya";
export declare const PLUGIN_NAME = "@jay-d-tyler/homebridge-tuya";
/**
 * Supported Tuya app platforms.
 * Smart Life is the most widely used Tuya-based app globally.
 * Each app operates on the same Tuya Cloud but with separate user/device data.
 */
export declare const APP_SCHEMAS: Record<string, string>;
export type AppType = 'smartlife' | 'tuyasmart';
/**
 * Tuya Open API base URLs per data center region.
 */
export declare const TUYA_API_REGIONS: Record<string, string>;
/**
 * Tuya MQTT broker URLs per data center region.
 */
export declare const TUYA_MQTT_REGIONS: Record<string, string>;
export declare const API_CONFIG: {
    /** Tuya access tokens are valid for 2 hours (7200 seconds). Refresh 5 min early. */
    TOKEN_EXPIRY_BUFFER_MS: number;
    /** Default request timeout in ms. */
    TIMEOUT: number;
    /** Number of retries for failed requests. */
    MAX_RETRIES: number;
    /** API version prefix. */
    API_VERSION: string;
};
export declare const POLLING_CONFIG: {
    DEFAULT_INTERVAL: number;
    MIN_INTERVAL: number;
    MAX_INTERVAL: number;
};
export declare const MQTT_CONFIG: {
    /** Reconnect delay in ms. */
    RECONNECT_DELAY: number;
    /** Max reconnect attempts before falling back to polling. */
    MAX_RECONNECT_ATTEMPTS: number;
    /** Keep-alive interval in seconds. */
    KEEP_ALIVE: number;
};
/**
 * Tuya device category codes mapped to our internal device types.
 * See: https://developer.tuya.com/en/docs/iot/standarddescription
 */
export declare const TUYA_CATEGORY_MAP: Record<string, string>;
/**
 * Supported device types for this plugin.
 */
export type DeviceType = 'light' | 'switch' | 'outlet' | 'fan' | 'cover' | 'motion_sensor' | 'contact_sensor' | 'temperature_sensor' | 'humidity_sensor' | 'smoke_sensor' | 'gas_sensor' | 'leak_sensor';
