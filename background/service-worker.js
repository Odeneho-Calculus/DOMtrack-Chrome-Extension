/**
 * DOMtrack Service Worker - Background Script
 * Handles communication routing between DevTools, Content Scripts, and Popup
 */

// Message types for structured communication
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

// Active connections registry
const connections = new Map();
const tabStates = new Map();

/**
 * Extension installation and startup
 */
chrome.runtime.onInstalled.addListener((details) => {
    console.log('DOMtrack installed:', details.reason);

    // Initialize default settings
    chrome.storage.local.set({
        settings: {
            autoCapture: false,
            captureDepth: 50,
            ignoreAttributes: ['data-timestamp', 'data-random'],
            maxSnapshots: 100
        }
    });
});

/**
 * Handle connections from DevTools panels
 */
chrome.runtime.onConnect.addListener((port) => {
    console.log('Connection established:', port.name);

    if (port.name === 'devtools-panel') {
        const tabId = port.sender?.tab?.id;

        if (tabId) {
            connections.set(tabId, port);

            // Initialize tab state
            tabStates.set(tabId, {
                isTracking: false,
                snapshotCount: 0,
                lastSnapshot: null
            });

            port.onDisconnect.addListener(() => {
                connections.delete(tabId);
                tabStates.delete(tabId);
                console.log('DevTools panel disconnected for tab:', tabId);
            });

            port.onMessage.addListener((message) => {
                handleDevToolsMessage(message, tabId, port);
            });
        }
    }
});

/**
 * Handle messages from content scripts and other parts of the extension
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const tabId = sender.tab?.id;

    switch (message.type) {
        case MESSAGE_TYPES.CONTENT_READY:
            handleContentReady(message, tabId, sendResponse);
            break;

        case MESSAGE_TYPES.CONTENT_SNAPSHOT:
            handleContentSnapshot(message, tabId);
            break;

        case MESSAGE_TYPES.CONTENT_MUTATION:
            handleContentMutation(message, tabId);
            break;

        case MESSAGE_TYPES.POPUP_STATUS:
            handlePopupStatus(message, tabId, sendResponse);
            break;

        case MESSAGE_TYPES.POPUP_CONTROL:
            handlePopupControl(message, tabId);
            break;

        case MESSAGE_TYPES.STORAGE_SAVE:
            handleStorageSave(message, sendResponse);
            break;

        case MESSAGE_TYPES.STORAGE_LOAD:
            handleStorageLoad(message, sendResponse);
            break;

        case MESSAGE_TYPES.STORAGE_CLEAR:
            handleStorageClear(message, sendResponse);
            break;

        default:
            console.warn('Unknown message type:', message.type);
    }

    // Return true to indicate async response
    return true;
});

/**
 * Handle DevTools panel messages
 */
function handleDevToolsMessage(message, tabId, port) {
    console.log('DevTools message:', message.type, 'for tab:', tabId);

    switch (message.type) {
        case MESSAGE_TYPES.DEVTOOLS_INIT:
            initializeDevTools(tabId, port);
            break;

        case MESSAGE_TYPES.DEVTOOLS_REQUEST:
            forwardToContentScript(message, tabId);
            break;

        default:
            console.warn('Unknown DevTools message type:', message.type);
    }
}

/**
 * Initialize DevTools panel connection
 */
function initializeDevTools(tabId, port) {
    const tabState = tabStates.get(tabId);

    port.postMessage({
        type: MESSAGE_TYPES.DEVTOOLS_RESPONSE,
        action: 'init',
        data: {
            tabId,
            state: tabState,
            connected: true
        }
    });

    // Ping content script to ensure it's ready
    chrome.tabs.sendMessage(tabId, {
        type: MESSAGE_TYPES.CONTENT_READY,
        source: 'service-worker'
    }).catch(() => {
        console.log('Content script not ready for tab:', tabId);
    });
}

/**
 * Handle content script ready state
 */
function handleContentReady(message, tabId, sendResponse) {
    console.log('Content script ready for tab:', tabId);

    const connection = connections.get(tabId);
    if (connection) {
        connection.postMessage({
            type: MESSAGE_TYPES.DEVTOOLS_RESPONSE,
            action: 'content_ready',
            data: { tabId, ready: true }
        });
    }

    sendResponse({ success: true });
}

/**
 * Handle DOM snapshot from content script
 */
function handleContentSnapshot(message, tabId) {
    const connection = connections.get(tabId);
    const tabState = tabStates.get(tabId);

    if (connection && tabState) {
        tabState.snapshotCount++;
        tabState.lastSnapshot = Date.now();

        connection.postMessage({
            type: MESSAGE_TYPES.DEVTOOLS_RESPONSE,
            action: 'snapshot_captured',
            data: {
                snapshot: message.snapshot,
                timestamp: message.timestamp,
                metadata: message.metadata
            }
        });

        // Store snapshot in background for persistence
        storeSnapshot(tabId, message.snapshot, message.metadata);
    }
}

/**
 * Handle DOM mutations from content script
 */
function handleContentMutation(message, tabId) {
    const connection = connections.get(tabId);

    if (connection) {
        connection.postMessage({
            type: MESSAGE_TYPES.DEVTOOLS_RESPONSE,
            action: 'mutations_detected',
            data: {
                mutations: message.mutations,
                timestamp: message.timestamp
            }
        });
    }
}

/**
 * Handle popup status requests
 */
function handlePopupStatus(message, tabId, sendResponse) {
    const tabState = tabStates.get(tabId);

    sendResponse({
        success: true,
        data: {
            isTracking: tabState?.isTracking || false,
            snapshotCount: tabState?.snapshotCount || 0,
            lastSnapshot: tabState?.lastSnapshot
        }
    });
}

/**
 * Handle popup control commands
 */
function handlePopupControl(message, tabId) {
    const tabState = tabStates.get(tabId);
    const connection = connections.get(tabId);

    if (tabState) {
        switch (message.action) {
            case 'start_tracking':
                tabState.isTracking = true;
                break;

            case 'stop_tracking':
                tabState.isTracking = false;
                break;

            case 'capture_snapshot':
                // Forward to content script
                forwardToContentScript({
                    type: MESSAGE_TYPES.DEVTOOLS_REQUEST,
                    action: 'capture_snapshot'
                }, tabId);
                break;

            case 'clear_snapshots':
                tabState.snapshotCount = 0;
                tabState.lastSnapshot = null;
                clearTabSnapshots(tabId);
                break;
        }

        // Notify DevTools panel of state change
        if (connection) {
            connection.postMessage({
                type: MESSAGE_TYPES.DEVTOOLS_RESPONSE,
                action: 'state_updated',
                data: tabState
            });
        }
    }
}

/**
 * Forward messages to content script
 */
function forwardToContentScript(message, tabId) {
    chrome.tabs.sendMessage(tabId, message).catch((error) => {
        console.error('Failed to send message to content script:', error);

        const connection = connections.get(tabId);
        if (connection) {
            connection.postMessage({
                type: MESSAGE_TYPES.DEVTOOLS_RESPONSE,
                action: 'error',
                data: { error: 'Content script not available' }
            });
        }
    });
}

/**
 * Storage management functions
 */
function handleStorageSave(message, sendResponse) {
    chrome.storage.local.set(message.data)
        .then(() => sendResponse({ success: true }))
        .catch((error) => sendResponse({ success: false, error: error.message }));
}

function handleStorageLoad(message, sendResponse) {
    chrome.storage.local.get(message.keys)
        .then((data) => sendResponse({ success: true, data }))
        .catch((error) => sendResponse({ success: false, error: error.message }));
}

function handleStorageClear(message, sendResponse) {
    chrome.storage.local.clear()
        .then(() => sendResponse({ success: true }))
        .catch((error) => sendResponse({ success: false, error: error.message }));
}

/**
 * Store snapshot with metadata
 */
async function storeSnapshot(tabId, snapshot, metadata) {
    try {
        const key = `snapshot_${tabId}_${Date.now()}`;
        const data = {
            [key]: {
                snapshot,
                metadata,
                timestamp: Date.now(),
                tabId
            }
        };

        await chrome.storage.local.set(data);
        console.log('Snapshot stored:', key);

        // Clean up old snapshots if needed
        await cleanupOldSnapshots(tabId);

    } catch (error) {
        console.error('Failed to store snapshot:', error);
    }
}

/**
 * Clean up old snapshots to manage storage space
 */
async function cleanupOldSnapshots(tabId) {
    try {
        const { settings } = await chrome.storage.local.get(['settings']);
        const maxSnapshots = settings?.maxSnapshots || 100;

        const allData = await chrome.storage.local.get();
        const snapshotKeys = Object.keys(allData)
            .filter(key => key.startsWith(`snapshot_${tabId}_`))
            .sort();

        if (snapshotKeys.length > maxSnapshots) {
            const keysToRemove = snapshotKeys.slice(0, snapshotKeys.length - maxSnapshots);
            await chrome.storage.local.remove(keysToRemove);
            console.log('Cleaned up old snapshots:', keysToRemove.length);
        }
    } catch (error) {
        console.error('Failed to cleanup snapshots:', error);
    }
}

/**
 * Clear all snapshots for a specific tab
 */
async function clearTabSnapshots(tabId) {
    try {
        const allData = await chrome.storage.local.get();
        const snapshotKeys = Object.keys(allData)
            .filter(key => key.startsWith(`snapshot_${tabId}_`));

        if (snapshotKeys.length > 0) {
            await chrome.storage.local.remove(snapshotKeys);
            console.log('Cleared tab snapshots:', snapshotKeys.length);
        }
    } catch (error) {
        console.error('Failed to clear tab snapshots:', error);
    }
}

/**
 * Handle tab events
 */
chrome.tabs.onRemoved.addListener((tabId) => {
    connections.delete(tabId);
    tabStates.delete(tabId);
    clearTabSnapshots(tabId);
    console.log('Tab removed, cleaned up data for tab:', tabId);
});

// Export message types for use by other parts of the extension
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { MESSAGE_TYPES };
}