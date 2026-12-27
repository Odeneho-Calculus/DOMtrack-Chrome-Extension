/**
 * DOMtrack Content Script - Enhanced with DOM Capture Engine
 * Injected into web pages to capture DOM snapshots and track mutations
 */

// Core components
let messageBridge;
let domCaptureEngine;
let isLegacyMode = false;

// Legacy components (fallback)
let currentSnapshot = null;
let mutationObserver = null;
let isTracking = false;
let snapshotId = 0;

// Configuration
const CONFIG = {
    maxDepth: 50,
    maxNodes: 10000,
    debounceDelay: 100,
    ignoreAttributes: new Set([
        'data-timestamp',
        'data-random',
        'data-analytics'
    ]),
    ignoreElements: new Set([
        'script',
        'style',
        'noscript'
    ])
};

// Message types
const MESSAGE_TYPES = {
    DEVTOOLS_INIT: 'devtools_init',
    DEVTOOLS_REQUEST: 'devtools_request',
    DEVTOOLS_RESPONSE: 'devtools_response',
    CONTENT_READY: 'content_ready',
    CONTENT_SNAPSHOT: 'content_snapshot',
    CONTENT_MUTATION: 'content_mutation'
};

/**
 * Initialize content script
 */
function initialize() {
    console.log('DOMtrack content script initializing...');

    // Wait for DOM to be ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', setupContentScript);
    } else {
        setupContentScript();
    }
}

/**
 * Set up content script functionality
 */
async function setupContentScript() {
    try {
        // Create message bridge
        messageBridge = createSimpleMessageBridge('content-script');

        // Load DOMCapture dependencies
        await loadDOMCaptureDependencies();

        // Try to initialize DOMCapture Engine
        const domCaptureInitialized = await initializeDOMCaptureEngine();

        if (!domCaptureInitialized) {
            console.log('DOMCapture engine initialization failed, using legacy mode');
            isLegacyMode = true;
        }

        // Set up message listeners
        setupMessageListeners();

        // Notify service worker that content script is ready
        chrome.runtime.sendMessage({
            type: MESSAGE_TYPES.CONTENT_READY,
            data: {
                url: window.location.href,
                title: document.title,
                ready: true,
                domCaptureEnabled: !isLegacyMode,
                capabilities: getCapabilities()
            }
        }).catch(() => {
            console.log('Service worker not available yet');
        });

        console.log(`DOMtrack content script ready (${isLegacyMode ? 'Legacy' : 'DOMCapture'} mode)`);

    } catch (error) {
        console.error('Failed to setup content script:', error);
        isLegacyMode = true; // Fallback to legacy mode
    }
}

/**
 * Simple message bridge for content script context
 */
function createSimpleMessageBridge(context) {
    const listeners = new Map();

    // Set up runtime message listener
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (!message || !message.type) {
            return false;
        }

        const typeListeners = listeners.get(message.type);
        if (typeListeners) {
            typeListeners.forEach(handler => {
                try {
                    const result = handler(message, sender);
                    if (result instanceof Promise) {
                        result.then(sendResponse).catch(error => {
                            console.error('Async handler error:', error);
                            sendResponse({ error: error.message });
                        });
                        return true; // Async response
                    } else if (result !== undefined) {
                        sendResponse(result);
                    }
                } catch (error) {
                    console.error('Message handler error:', error);
                    sendResponse({ error: error.message });
                }
            });
            return true;
        }

        return false;
    });

    return {
        addListener(type, handler) {
            if (!listeners.has(type)) {
                listeners.set(type, new Set());
            }
            listeners.get(type).add(handler);
        },

        sendMessage(type, data = {}) {
            return chrome.runtime.sendMessage({
                type,
                data,
                source: context,
                timestamp: Date.now()
            });
        }
    };
}

/**
 * Load DOMCapture dependencies
 * Dependencies are now loaded directly via manifest.json content_scripts
 */
async function loadDOMCaptureDependencies() {
    console.log('DOMCapture dependencies already loaded via manifest');
    return true;
}

/**
 * Initialize DOMCapture Engine
 */
async function initializeDOMCaptureEngine() {
    try {
        if (typeof DOMCaptureEngine === 'undefined') {
            throw new Error('DOMCaptureEngine not available');
        }

        domCaptureEngine = new DOMCaptureEngine({
            autoStart: true,
            enableMutationTracking: true,
            enableSnapshotManagement: true,
            performanceMode: 'balanced',
            maxSnapshots: 50,
            snapshotInterval: 30000
        });

        // Set up engine callbacks
        domCaptureEngine.onSnapshot = (snapshot) => {
            console.log('Engine snapshot captured:', snapshot.id);
            messageBridge.sendMessage(MESSAGE_TYPES.CONTENT_SNAPSHOT, {
                snapshot,
                metadata: snapshot.metadata
            });
        };

        domCaptureEngine.onError = (error, context) => {
            console.error('Engine error:', error, context);
        };

        // Initialize the engine
        const initialized = await domCaptureEngine.initialize(messageBridge);

        if (initialized) {
            console.log('DOMCapture Engine initialized successfully');
            return true;
        } else {
            throw new Error('Engine initialization returned false');
        }

    } catch (error) {
        console.error('Failed to initialize DOMCapture engine:', error);
        return false;
    }
}

/**
 * Get current capabilities
 */
function getCapabilities() {
    const capabilities = {
        legacyMode: isLegacyMode,
        domCaptureEngine: !isLegacyMode && !!domCaptureEngine,
        features: []
    };

    if (!isLegacyMode) {
        capabilities.features = [
            'advanced_mutation_tracking',
            'intelligent_batching',
            'automatic_snapshots',
            'performance_optimization',
            'interaction_triggers',
            'framework_detection'
        ];
    } else {
        capabilities.features = [
            'basic_mutation_tracking',
            'manual_snapshots',
            'simple_dom_serialization'
        ];
    }

    return capabilities;
}

/**
 * Set up message listeners
 */
function setupMessageListeners() {
    messageBridge.addListener(MESSAGE_TYPES.DEVTOOLS_REQUEST, handleDevToolsRequest);
    messageBridge.addListener(MESSAGE_TYPES.CONTENT_READY, handleContentReady);
}

/**
 * Handle DevTools requests
 */
async function handleDevToolsRequest(message, sender) {
    console.log('DevTools request:', message.data?.action);

    const action = message.data?.action;
    const data = message.data?.data || {};

    // Route to DOMCapture engine if available
    if (!isLegacyMode && domCaptureEngine) {
        return await handleDOMCaptureRequest(action, data);
    }

    // Fallback to legacy handlers
    return await handleLegacyRequest(action, data);
}

/**
 * Handle DOMCapture engine requests
 */
async function handleDOMCaptureRequest(action, data) {
    try {
        switch (action) {
            case 'capture_snapshot':
                const snapshot = await domCaptureEngine.captureSnapshot('manual', data);
                return {
                    success: true,
                    data: {
                        snapshotId: snapshot?.id,
                        metadata: snapshot?.metadata
                    }
                };

            case 'start_tracking':
                const started = await domCaptureEngine.start();
                return {
                    success: started,
                    message: started ? 'Phase 2 engine started' : 'Failed to start engine'
                };

            case 'stop_tracking':
                const stopped = domCaptureEngine.stop();
                return {
                    success: stopped,
                    message: stopped ? 'Phase 2 engine stopped' : 'Engine not running'
                };

            case 'get_page_info':
                return {
                    success: true,
                    data: domCaptureEngine.getPageInfo()
                };

            case 'get_all_snapshots':
                const snapshots = await domCaptureEngine.getAllSnapshots(data.filter);
                return {
                    success: true,
                    data: { snapshots }
                };

            case 'get_snapshot':
                const retrievedSnapshot = await domCaptureEngine.getSnapshot(data.snapshotId);
                return {
                    success: !!retrievedSnapshot,
                    data: { snapshot: retrievedSnapshot }
                };

            case 'get_stats':
                return {
                    success: true,
                    data: domCaptureEngine.getStats()
                };

            case 'update_options':
                domCaptureEngine.updateOptions(data.options);
                return { success: true, message: 'Options updated' };

            default:
                console.warn('Unknown DOMCapture action:', action);
                return { success: false, error: 'Unknown action' };
        }
    } catch (error) {
        console.error('DOMCapture request error:', error);
        return { success: false, error: error.message };
    }
}

/**
 * Handle legacy requests (fallback)
 */
async function handleLegacyRequest(action, data) {
    switch (action) {
        case 'capture_snapshot':
            return await captureSnapshot();

        case 'start_tracking':
            return startMutationTracking();

        case 'stop_tracking':
            return stopMutationTracking();

        case 'get_page_info':
            return getPageInfo();

        default:
            console.warn('Unknown legacy action:', action);
            return { error: 'Unknown action' };
    }
}

/**
 * Handle content ready requests
 */
function handleContentReady(message, sender) {
    return {
        success: true,
        data: {
            url: window.location.href,
            title: document.title,
            ready: true
        }
    };
}

/**
 * Capture DOM snapshot
 */
async function captureSnapshot() {
    try {
        console.log('Capturing DOM snapshot...');
        const startTime = performance.now();

        const snapshot = {
            id: ++snapshotId,
            timestamp: Date.now(),
            url: window.location.href,
            title: document.title,
            dom: serializeDOM(document.documentElement)
        };

        const metadata = {
            nodeCount: countNodes(snapshot.dom),
            captureTime: performance.now() - startTime,
            viewport: {
                width: window.innerWidth,
                height: window.innerHeight
            },
            scroll: {
                x: window.scrollX,
                y: window.scrollY
            }
        };

        currentSnapshot = snapshot;

        // Send to service worker
        messageBridge.sendMessage(MESSAGE_TYPES.CONTENT_SNAPSHOT, {
            snapshot,
            metadata
        });

        console.log(`Snapshot captured in ${metadata.captureTime.toFixed(2)}ms`);

        return {
            success: true,
            data: { snapshotId: snapshot.id, metadata }
        };

    } catch (error) {
        console.error('Failed to capture snapshot:', error);
        return { error: error.message };
    }
}

/**
 * Serialize DOM element to lightweight JSON structure
 */
function serializeDOM(element, depth = 0) {
    if (depth > CONFIG.maxDepth) {
        return { type: 'truncated', reason: 'max_depth' };
    }

    if (CONFIG.ignoreElements.has(element.tagName?.toLowerCase())) {
        return null;
    }

    const node = {
        type: element.nodeType,
        tagName: element.tagName?.toLowerCase(),
        id: element.id || undefined,
        className: element.className || undefined,
        attributes: {},
        children: []
    };

    // Serialize attributes
    if (element.attributes) {
        for (const attr of element.attributes) {
            if (!CONFIG.ignoreAttributes.has(attr.name)) {
                node.attributes[attr.name] = attr.value;
            }
        }
    }

    // Handle text nodes
    if (element.nodeType === Node.TEXT_NODE) {
        const text = element.textContent?.trim();
        if (text) {
            return {
                type: 'text',
                content: text
            };
        }
        return null;
    }

    // Serialize children
    if (element.childNodes) {
        for (const child of element.childNodes) {
            if (child.nodeType === Node.TEXT_NODE) {
                const text = child.textContent?.trim();
                if (text) {
                    node.children.push({
                        type: 'text',
                        content: text
                    });
                }
            } else if (child.nodeType === Node.ELEMENT_NODE) {
                const childNode = serializeDOM(child, depth + 1);
                if (childNode) {
                    node.children.push(childNode);
                }
            }
        }
    }

    // Add computed styles for important elements
    if (element.nodeType === Node.ELEMENT_NODE &&
        ['div', 'span', 'button', 'input', 'form'].includes(node.tagName)) {

        try {
            const computedStyle = window.getComputedStyle(element);
            node.computedStyle = {
                display: computedStyle.display,
                position: computedStyle.position,
                visibility: computedStyle.visibility,
                opacity: computedStyle.opacity
            };
        } catch (error) {
            // Ignore style computation errors
        }
    }

    return node;
}

/**
 * Count total nodes in serialized DOM
 */
function countNodes(node) {
    if (!node || typeof node !== 'object') {
        return 0;
    }

    let count = 1;

    if (node.children && Array.isArray(node.children)) {
        for (const child of node.children) {
            count += countNodes(child);
        }
    }

    return count;
}

/**
 * Start mutation tracking
 */
function startMutationTracking() {
    if (isTracking) {
        return { success: true, message: 'Already tracking' };
    }

    try {
        mutationObserver = new MutationObserver(handleMutations);

        mutationObserver.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeOldValue: true,
            characterData: true,
            characterDataOldValue: true
        });

        isTracking = true;

        console.log('Started mutation tracking');
        return { success: true, message: 'Tracking started' };

    } catch (error) {
        console.error('Failed to start mutation tracking:', error);
        return { error: error.message };
    }
}

/**
 * Stop mutation tracking
 */
function stopMutationTracking() {
    if (!isTracking) {
        return { success: true, message: 'Not tracking' };
    }

    if (mutationObserver) {
        mutationObserver.disconnect();
        mutationObserver = null;
    }

    isTracking = false;

    console.log('Stopped mutation tracking');
    return { success: true, message: 'Tracking stopped' };
}

/**
 * Handle DOM mutations with debouncing
 */
let mutationTimeout = null;
let pendingMutations = [];

function handleMutations(mutations) {
    pendingMutations.push(...mutations);

    // Debounce mutations to avoid excessive processing
    clearTimeout(mutationTimeout);
    mutationTimeout = setTimeout(processPendingMutations, CONFIG.debounceDelay);
}

/**
 * Process accumulated mutations
 */
function processPendingMutations() {
    if (pendingMutations.length === 0) {
        return;
    }

    const processedMutations = pendingMutations.map(mutation => ({
        type: mutation.type,
        target: getElementSelector(mutation.target),
        addedNodes: Array.from(mutation.addedNodes).map(node =>
            node.nodeType === Node.ELEMENT_NODE ? getElementSelector(node) : node.textContent?.trim()
        ).filter(Boolean),
        removedNodes: Array.from(mutation.removedNodes).map(node =>
            node.nodeType === Node.ELEMENT_NODE ? getElementSelector(node) : node.textContent?.trim()
        ).filter(Boolean),
        attributeName: mutation.attributeName,
        oldValue: mutation.oldValue,
        newValue: mutation.target.getAttribute?.(mutation.attributeName)
    }));

    // Send mutations to service worker
    messageBridge.sendMessage(MESSAGE_TYPES.CONTENT_MUTATION, {
        mutations: processedMutations,
        timestamp: Date.now(),
        count: pendingMutations.length
    });

    pendingMutations = [];
    console.log(`Processed ${processedMutations.length} mutations`);
}

/**
 * Get CSS selector for an element
 */
function getElementSelector(element) {
    if (!element || element.nodeType !== Node.ELEMENT_NODE) {
        return null;
    }

    // Try ID first
    if (element.id) {
        return `#${element.id}`;
    }

    // Build path using tag names and classes
    const path = [];
    let current = element;

    while (current && current !== document.documentElement) {
        let selector = current.tagName.toLowerCase();

        if (current.className && typeof current.className === 'string') {
            const classes = current.className.trim().split(/\s+/).slice(0, 2); // Limit classes
            if (classes.length > 0 && classes[0]) {
                selector += '.' + classes.join('.');
            }
        }

        path.unshift(selector);
        current = current.parentElement;

        // Limit path depth
        if (path.length > 5) {
            break;
        }
    }

    return path.join(' > ');
}

/**
 * Get page information
 */
function getPageInfo() {
    return {
        success: true,
        data: {
            url: window.location.href,
            title: document.title,
            readyState: document.readyState,
            nodeCount: document.querySelectorAll('*').length,
            viewport: {
                width: window.innerWidth,
                height: window.innerHeight
            },
            scroll: {
                x: window.scrollX,
                y: window.scrollY
            },
            isTracking,
            currentSnapshotId: currentSnapshot?.id
        }
    };
}

/**
 * Clean up resources when page unloads
 */
window.addEventListener('beforeunload', () => {
    stopMutationTracking();
});

// Handle dynamic page changes (SPA navigation)
let lastUrl = window.location.href;
setInterval(() => {
    if (window.location.href !== lastUrl) {
        lastUrl = window.location.href;
        console.log('URL changed, notifying service worker');

        messageBridge.sendMessage(MESSAGE_TYPES.CONTENT_READY, {
            url: window.location.href,
            title: document.title,
            urlChanged: true
        });
    }
}, 1000);

// Initialize the content script
initialize();