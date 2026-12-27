/**
 * Message Bridge - Cross-context communication utilities
 * Provides a unified interface for communication between extension contexts
 */

// Message types (duplicated for standalone usage)
const MESSAGE_TYPES = {
    // DevTools Panel Messages
    DEVTOOLS_INIT: 'devtools_init',
    DEVTOOLS_REQUEST: 'devtools_request',
    DEVTOOLS_RESPONSE: 'devtools_response',

    // Content Script Messages
    CONTENT_READY: 'content_ready',
    CONTENT_SNAPSHOT: 'content_snapshot',
    CONTENT_MUTATION: 'content_mutation',

    // Popup Messages
    POPUP_STATUS: 'popup_status',
    POPUP_CONTROL: 'popup_control',

    // Storage Messages
    STORAGE_SAVE: 'storage_save',
    STORAGE_LOAD: 'storage_load',
    STORAGE_CLEAR: 'storage_clear'
};

/**
 * Message Bridge Class
 * Handles message passing with retry logic and error handling
 */
class MessageBridge {
    constructor(context = 'unknown') {
        this.context = context;
        this.messageId = 0;
        this.pendingMessages = new Map();
        this.listeners = new Map();
        this.connected = false;
        this.port = null;

        // Bind methods to preserve context
        this.handleMessage = this.handleMessage.bind(this);
        this.handlePortMessage = this.handlePortMessage.bind(this);
        this.handlePortDisconnect = this.handlePortDisconnect.bind(this);
    }

    /**
     * Initialize the message bridge
     */
    initialize() {
        console.log(`MessageBridge initialized for ${this.context}`);

        // Set up runtime message listener
        if (chrome?.runtime?.onMessage) {
            chrome.runtime.onMessage.addListener(this.handleMessage);
        }

        return this;
    }

    /**
     * Connect to service worker via port (for DevTools)
     */
    connectPort(portName) {
        try {
            this.port = chrome.runtime.connect({ name: portName });
            this.port.onMessage.addListener(this.handlePortMessage);
            this.port.onDisconnect.addListener(this.handlePortDisconnect);
            this.connected = true;

            console.log(`Port connected: ${portName}`);
            return true;
        } catch (error) {
            console.error('Failed to connect port:', error);
            return false;
        }
    }

    /**
     * Disconnect port
     */
    disconnectPort() {
        if (this.port) {
            this.port.disconnect();
            this.port = null;
            this.connected = false;
        }
    }

    /**
     * Send message via runtime API
     */
    async sendMessage(type, data = {}, options = {}) {
        const messageId = ++this.messageId;
        const message = {
            id: messageId,
            type,
            data,
            source: this.context,
            timestamp: Date.now(),
            ...options
        };

        try {
            if (options.tabId) {
                // Send to specific tab
                return await chrome.tabs.sendMessage(options.tabId, message);
            } else {
                // Send to service worker
                return await chrome.runtime.sendMessage(message);
            }
        } catch (error) {
            console.error('Failed to send message:', error);
            throw new MessageBridgeError('Send failed', error);
        }
    }

    /**
     * Send message via port (for DevTools communication)
     */
    sendPortMessage(type, data = {}) {
        if (!this.port || !this.connected) {
            throw new MessageBridgeError('Port not connected');
        }

        const messageId = ++this.messageId;
        const message = {
            id: messageId,
            type,
            data,
            source: this.context,
            timestamp: Date.now()
        };

        try {
            this.port.postMessage(message);
            return messageId;
        } catch (error) {
            console.error('Failed to send port message:', error);
            throw new MessageBridgeError('Port send failed', error);
        }
    }

    /**
     * Send message with retry logic
     */
    async sendMessageWithRetry(type, data = {}, options = {}) {
        const maxRetries = options.retries || 3;
        const retryDelay = options.retryDelay || 100;

        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                return await this.sendMessage(type, data, options);
            } catch (error) {
                if (attempt === maxRetries) {
                    throw error;
                }

                console.warn(`Message send failed (attempt ${attempt}/${maxRetries}), retrying...`);
                await this.delay(retryDelay * attempt);
            }
        }
    }

    /**
     * Add message listener
     */
    addListener(type, handler) {
        if (!this.listeners.has(type)) {
            this.listeners.set(type, new Set());
        }

        this.listeners.get(type).add(handler);
        console.log(`Added listener for message type: ${type}`);
    }

    /**
     * Remove message listener
     */
    removeListener(type, handler) {
        const typeListeners = this.listeners.get(type);
        if (typeListeners) {
            typeListeners.delete(handler);
            if (typeListeners.size === 0) {
                this.listeners.delete(type);
            }
        }
    }

    /**
     * Remove all listeners for a type
     */
    removeAllListeners(type) {
        this.listeners.delete(type);
    }

    /**
     * Handle incoming runtime messages
     */
    handleMessage(message, sender, sendResponse) {
        if (!message || !message.type) {
            return false;
        }

        console.log(`Received message: ${message.type} from ${message.source || 'unknown'}`);

        const typeListeners = this.listeners.get(message.type);
        if (typeListeners) {
            let handled = false;

            typeListeners.forEach(handler => {
                try {
                    const result = handler(message, sender);
                    if (result instanceof Promise) {
                        // Handle async response
                        result.then(sendResponse).catch(error => {
                            console.error('Async message handler error:', error);
                            sendResponse({ error: error.message });
                        });
                        handled = true;
                    } else if (result !== undefined) {
                        sendResponse(result);
                        handled = true;
                    }
                } catch (error) {
                    console.error('Message handler error:', error);
                    sendResponse({ error: error.message });
                    handled = true;
                }
            });

            return handled;
        }

        return false;
    }

    /**
     * Handle port messages
     */
    handlePortMessage(message) {
        if (!message || !message.type) {
            return;
        }

        console.log(`Received port message: ${message.type}`);

        const typeListeners = this.listeners.get(message.type);
        if (typeListeners) {
            typeListeners.forEach(handler => {
                try {
                    handler(message, { port: true });
                } catch (error) {
                    console.error('Port message handler error:', error);
                }
            });
        }
    }

    /**
     * Handle port disconnect
     */
    handlePortDisconnect() {
        console.log('Port disconnected');
        this.connected = false;
        this.port = null;

        // Notify listeners
        const disconnectListeners = this.listeners.get('port_disconnect');
        if (disconnectListeners) {
            disconnectListeners.forEach(handler => {
                try {
                    handler();
                } catch (error) {
                    console.error('Port disconnect handler error:', error);
                }
            });
        }
    }

    /**
     * Utility: delay function
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Cleanup resources
     */
    destroy() {
        if (chrome?.runtime?.onMessage) {
            chrome.runtime.onMessage.removeListener(this.handleMessage);
        }

        this.disconnectPort();
        this.listeners.clear();
        this.pendingMessages.clear();

        console.log(`MessageBridge destroyed for ${this.context}`);
    }
}

/**
 * Custom error class for message bridge errors
 */
class MessageBridgeError extends Error {
    constructor(message, cause = null) {
        super(message);
        this.name = 'MessageBridgeError';
        this.cause = cause;
    }
}

/**
 * Factory function to create context-specific message bridges
 */
function createMessageBridge(context) {
    return new MessageBridge(context).initialize();
}

/**
 * Utility functions for common message patterns
 */
const MessageUtils = {
    /**
     * Create standardized request message
     */
    createRequest(type, data = {}, options = {}) {
        return {
            type,
            data,
            requestId: Math.random().toString(36).substr(2, 9),
            timestamp: Date.now(),
            ...options
        };
    },

    /**
     * Create standardized response message
     */
    createResponse(requestId, success = true, data = {}, error = null) {
        return {
            type: MESSAGE_TYPES.DEVTOOLS_RESPONSE,
            requestId,
            success,
            data,
            error,
            timestamp: Date.now()
        };
    },

    /**
     * Validate message format
     */
    validateMessage(message) {
        return message &&
            typeof message === 'object' &&
            typeof message.type === 'string' &&
            message.timestamp &&
            typeof message.timestamp === 'number';
    }
};

// Export for different module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        MessageBridge,
        MessageBridgeError,
        createMessageBridge,
        MessageUtils,
        MESSAGE_TYPES
    };
} else if (typeof window !== 'undefined') {
    window.MessageBridge = MessageBridge;
    window.MessageBridgeError = MessageBridgeError;
    window.createMessageBridge = createMessageBridge;
    window.MessageUtils = MessageUtils;
    window.MESSAGE_TYPES = MESSAGE_TYPES;
}