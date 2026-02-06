export const PLATFORM_NAME = 'Tuya';
export const PLUGIN_NAME = '@jay-d-tyler/homebridge-tuya';

/**
 * Supported Tuya app platforms.
 * Smart Life is the most widely used Tuya-based app globally.
 * Each app operates on the same Tuya Cloud but with separate user/device data.
 */
export const APP_SCHEMAS: Record<string, string> = {
  smartlife: 'smartlife',
  tuyasmart: 'tuyasmart',
};

export type AppType = 'smartlife' | 'tuyasmart';

/**
 * Tuya Open API base URLs per data center region.
 */
export const TUYA_API_REGIONS: Record<string, string> = {
  us: 'https://openapi.tuyaus.com',
  eu: 'https://openapi.tuyaeu.com',
  cn: 'https://openapi.tuyacn.com',
  in: 'https://openapi.tuyain.com',
  ueaz: 'https://openapi-ueaz.tuyaus.com',
  weaz: 'https://openapi-weaz.tuyaeu.com',
};

/**
 * Tuya MQTT broker URLs per data center region.
 */
export const TUYA_MQTT_REGIONS: Record<string, string> = {
  us: 'wss://mqe.tuyaus.com:8285',
  eu: 'wss://mqe.tuyaeu.com:8285',
  cn: 'wss://mqe.tuyacn.com:8285',
  in: 'wss://mqe.tuyain.com:8285',
  ueaz: 'wss://mqe-ueaz.tuyaus.com:8285',
  weaz: 'wss://mqe-weaz.tuyaeu.com:8285',
};

export const API_CONFIG = {
  /** Tuya access tokens are valid for 2 hours (7200 seconds). Refresh 5 min early. */
  TOKEN_EXPIRY_BUFFER_MS: 5 * 60 * 1000,
  /** Default request timeout in ms. */
  TIMEOUT: 10_000,
  /** Number of retries for failed requests. */
  MAX_RETRIES: 3,
  /** API version prefix. */
  API_VERSION: 'v2.0',
};

export const POLLING_CONFIG = {
  DEFAULT_INTERVAL: 60_000,
  MIN_INTERVAL: 30_000,
  MAX_INTERVAL: 300_000,
};

export const MQTT_CONFIG = {
  /** Reconnect delay in ms. */
  RECONNECT_DELAY: 5_000,
  /** Max reconnect attempts before falling back to polling. */
  MAX_RECONNECT_ATTEMPTS: 10,
  /** Keep-alive interval in seconds. */
  KEEP_ALIVE: 60,
};

/**
 * Tuya device category codes mapped to our internal device types.
 * See: https://developer.tuya.com/en/docs/iot/standarddescription
 */
export const TUYA_CATEGORY_MAP: Record<string, string> = {
  // Lights
  dj: 'light',       // Light
  dd: 'light',       // Light strip
  fwl: 'light',      // Ambient light
  dc: 'light',       // Light string
  xdd: 'light',      // Ceiling light
  fsd: 'light',      // Ceiling fan light
  tgq: 'light',      // Dimmer switch
  tgkg: 'light',     // Dimmer

  // Switches
  kg: 'switch',      // Switch
  tdq: 'switch',     // Switch
  pc: 'switch',      // Power strip

  // Outlets
  cz: 'outlet',      // Outlet
  wkcz: 'outlet',    // Wall outlet

  // Fans
  fs: 'fan',         // Fan
  fsd_fan: 'fan',    // Ceiling fan (fan part)

  // Covers
  cl: 'cover',       // Curtain
  clkg: 'cover',     // Curtain switch
  jdcljqr: 'cover',  // Curtain motor

  // Sensors
  pir: 'motion_sensor',       // Motion sensor
  mcs: 'contact_sensor',      // Door/window sensor
  wsdcg: 'temperature_sensor', // Temp & humidity sensor
  ldcg: 'humidity_sensor',    // Humidity sensor
  ywbj: 'smoke_sensor',       // Smoke sensor
  rqbj: 'gas_sensor',         // Gas sensor
  sj: 'leak_sensor',          // Water leak sensor
};

/**
 * Supported device types for this plugin.
 */
export type DeviceType =
  | 'light'
  | 'switch'
  | 'outlet'
  | 'fan'
  | 'cover'
  | 'motion_sensor'
  | 'contact_sensor'
  | 'temperature_sensor'
  | 'humidity_sensor'
  | 'smoke_sensor'
  | 'gas_sensor'
  | 'leak_sensor';
