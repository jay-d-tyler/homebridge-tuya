'use strict';
import { EventEmitter } from 'events';
import mqtt from 'mqtt';
import { MQTT_CONFIG } from '../settings.js';
/**
 * Tuya MQTT real-time client for Homebridge plugin
 * Connects to Tuya's MQTT broker and handles device status updates
 */
export class TuyaMqtt extends EventEmitter {
    client = null;
    config;
    logger;
    reconnectAttempts = 0;
    reconnectTimer = null;
    isConnecting = false;
    constructor(config, logger) {
        super();
        if (!config.url || !config.client_id || !config.username || !config.password) {
            throw new Error('Invalid MQTT configuration: missing required fields (url, client_id, username, password)');
        }
        this.config = config;
        this.logger = logger;
    }
    /**
     * Connect to the MQTT broker and subscribe to source topics
     */
    async connect() {
        if (this.isConnecting || this.isConnected) {
            return;
        }
        this.isConnecting = true;
        try {
            this.logger?.debug(`[TuyaMqtt] Connecting to MQTT broker at ${this.config.url}`);
            this.client = mqtt.connect(this.config.url, {
                clientId: this.config.client_id,
                username: this.config.username,
                password: this.config.password,
                keepalive: MQTT_CONFIG.KEEP_ALIVE,
                reconnectPeriod: 0, // Disable auto-reconnect; we'll handle it manually
                protocolVersion: 4,
            });
            // Set up event handlers
            this.client.on('connect', this.onConnect.bind(this));
            this.client.on('message', this.onMessage.bind(this));
            this.client.on('error', this.onError.bind(this));
            this.client.on('close', this.onClose.bind(this));
            this.client.on('offline', this.onOffline.bind(this));
            // Wait for connection to be established
            await new Promise((resolve, reject) => {
                const timeout = setTimeout(() => {
                    reject(new Error('MQTT connection timeout'));
                }, 10000);
                const onConnect = () => {
                    clearTimeout(timeout);
                    this.client?.removeListener('error', onError);
                    resolve();
                };
                const onError = (err) => {
                    clearTimeout(timeout);
                    this.client?.removeListener('connect', onConnect);
                    reject(err);
                };
                this.client.once('connect', onConnect);
                this.client.once('error', onError);
            });
            this.reconnectAttempts = 0;
            this.isConnecting = false;
            this.logger?.info('[TuyaMqtt] Successfully connected to MQTT broker');
        }
        catch (error) {
            this.isConnecting = false;
            this.logger?.error(`[TuyaMqtt] Failed to connect: ${error instanceof Error ? error.message : String(error)}`);
            throw error;
        }
    }
    /**
     * Disconnect from the MQTT broker
     */
    async disconnect() {
        // Clear any pending reconnect timer
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
        if (!this.client) {
            return;
        }
        return new Promise((resolve) => {
            this.client.end(true, () => {
                this.client = null;
                this.isConnecting = false;
                this.reconnectAttempts = 0;
                this.logger?.info('[TuyaMqtt] Disconnected from MQTT broker');
                resolve();
            });
        });
    }
    /**
     * Get connection state
     */
    get isConnected() {
        return this.client !== null && this.client.connected;
    }
    /**
     * Handle MQTT connection established
     */
    onConnect() {
        this.logger?.info('[TuyaMqtt] MQTT connection established');
        try {
            // Subscribe to all source topics
            const topics = Object.values(this.config.source_topic);
            if (topics.length > 0) {
                this.client?.subscribe(topics, (err) => {
                    if (err) {
                        this.logger?.error(`[TuyaMqtt] Subscription error: ${err.message}`);
                    }
                    else {
                        this.logger?.debug(`[TuyaMqtt] Subscribed to ${topics.length} topic(s)`);
                    }
                });
            }
            this.emit('connected');
        }
        catch (error) {
            this.logger?.error(`[TuyaMqtt] Error in onConnect: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Handle incoming MQTT messages
     */
    onMessage(topic, payload) {
        try {
            this.logger?.debug(`[TuyaMqtt] Message received on topic: ${topic}`);
            // Parse payload - could be JSON or base64 encoded
            let message;
            const payloadStr = payload.toString('utf8');
            try {
                message = JSON.parse(payloadStr);
            }
            catch {
                // Try base64 decoding
                try {
                    const decodedStr = Buffer.from(payloadStr, 'base64').toString('utf8');
                    message = JSON.parse(decodedStr);
                }
                catch {
                    this.logger?.warn(`[TuyaMqtt] Failed to parse message on topic ${topic}`);
                    return;
                }
            }
            // Extract device status from message
            if (!message || typeof message !== 'object') {
                this.logger?.warn('[TuyaMqtt] Invalid message structure');
                return;
            }
            // Handle nested data structure
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const messageData = message.data || message;
            const devId = messageData.devId || messageData.id;
            const status = messageData.status;
            if (!devId || !Array.isArray(status)) {
                this.logger?.warn(`[TuyaMqtt] Invalid message: missing devId or status array`);
                return;
            }
            this.logger?.debug(`[TuyaMqtt] Device ${devId} status update: ${JSON.stringify(status)}`);
            // Emit device status update event
            this.emit('deviceStatusUpdate', devId, status);
        }
        catch (error) {
            this.logger?.error(`[TuyaMqtt] Error processing message: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Handle MQTT errors
     */
    onError(error) {
        this.logger?.error(`[TuyaMqtt] MQTT error: ${error.message || String(error)}`);
        // Error events typically precede close/offline, so we don't reconnect here
    }
    /**
     * Handle MQTT connection close
     */
    onClose() {
        this.logger?.debug('[TuyaMqtt] MQTT connection closed');
        this.attemptReconnect();
    }
    /**
     * Handle MQTT connection offline
     */
    onOffline() {
        this.logger?.debug('[TuyaMqtt] MQTT connection offline');
        this.attemptReconnect();
    }
    /**
     * Attempt to reconnect with exponential backoff
     */
    attemptReconnect() {
        if (this.isConnecting || this.reconnectTimer) {
            return;
        }
        if (this.reconnectAttempts >= MQTT_CONFIG.MAX_RECONNECT_ATTEMPTS) {
            this.logger?.error(`[TuyaMqtt] Max reconnection attempts (${MQTT_CONFIG.MAX_RECONNECT_ATTEMPTS}) reached`);
            this.emit('connectionLost');
            return;
        }
        this.reconnectAttempts++;
        // Exponential backoff: 5s * 2^(attempts-1)
        const delay = MQTT_CONFIG.RECONNECT_DELAY * Math.pow(2, this.reconnectAttempts - 1);
        this.logger?.info(`[TuyaMqtt] Reconnect attempt ${this.reconnectAttempts}/${MQTT_CONFIG.MAX_RECONNECT_ATTEMPTS} in ${delay}ms`);
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.connect().catch((error) => {
                this.logger?.debug(`[TuyaMqtt] Reconnection failed: ${error instanceof Error ? error.message : String(error)}`);
            });
        }, delay);
    }
}
