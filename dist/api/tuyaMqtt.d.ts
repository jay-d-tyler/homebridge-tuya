import { EventEmitter } from 'events';
import type { Logger } from 'homebridge';
import type { TuyaMqttConfig } from '../types.js';
/**
 * Tuya MQTT real-time client for Homebridge plugin
 * Connects to Tuya's MQTT broker and handles device status updates
 */
export declare class TuyaMqtt extends EventEmitter {
    private client;
    private config;
    private logger?;
    private reconnectAttempts;
    private reconnectTimer;
    private isConnecting;
    constructor(config: TuyaMqttConfig, logger?: Logger);
    /**
     * Connect to the MQTT broker and subscribe to source topics
     */
    connect(): Promise<void>;
    /**
     * Disconnect from the MQTT broker
     */
    disconnect(): Promise<void>;
    /**
     * Get connection state
     */
    get isConnected(): boolean;
    /**
     * Handle MQTT connection established
     */
    private onConnect;
    /**
     * Handle incoming MQTT messages
     */
    private onMessage;
    /**
     * Handle MQTT errors
     */
    private onError;
    /**
     * Handle MQTT connection close
     */
    private onClose;
    /**
     * Handle MQTT connection offline
     */
    private onOffline;
    /**
     * Attempt to reconnect with exponential backoff
     */
    private attemptReconnect;
}
