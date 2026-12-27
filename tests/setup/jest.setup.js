/**
 * Jest Setup Configuration for DOMtrack Chrome Extension
 * Provides mocks and test environment setup for Chrome APIs and browser environment
 */

// Mock Chrome Extension APIs
global.chrome = {
    // Runtime API
    runtime: {
        sendMessage: jest.fn(),
        onMessage: {
            addListener: jest.fn(),
            removeListener: jest.fn(),
            hasListener: jest.fn()
        },
        connect: jest.fn(),
        onConnect: {
            addListener: jest.fn()
        },
        getURL: jest.fn((path) => `chrome-extension://test/${path}`),
        id: 'test-extension-id'
    },

    // Storage API
    storage: {
        local: {
            get: jest.fn(),
            set: jest.fn(),
            remove: jest.fn(),
            clear: jest.fn()
        },
        sync: {
            get: jest.fn(),
            set: jest.fn(),
            remove: jest.fn(),
            clear: jest.fn()
        }
    },

    // DevTools API
    devtools: {
        panels: {
            create: jest.fn()
        },
        inspectedWindow: {
            tabId: 1,
            eval: jest.fn()
        }
    },

    // Tabs API
    tabs: {
        query: jest.fn(),
        sendMessage: jest.fn(),
        onUpdated: {
            addListener: jest.fn()
        }
    }
};

// Mock Performance API
global.Performance = class Performance {
    now() {
        return Date.now();
    }

    mark(name) {
        return { name, startTime: Date.now() };
    }

    measure(name, startMark, endMark) {
        return { name, duration: 100 };
    }
};

global.performance = new Performance();

// Mock PerformanceObserver
global.PerformanceObserver = class PerformanceObserver {
    constructor(callback) {
        this.callback = callback;
    }

    observe() { }
    disconnect() { }
};

// Mock IndexedDB
const mockIDBDatabase = {
    transaction: jest.fn(() => ({
        objectStore: jest.fn(() => ({
            add: jest.fn(),
            put: jest.fn(),
            get: jest.fn(),
            delete: jest.fn(),
            getAll: jest.fn()
        }))
    })),
    close: jest.fn()
};

global.indexedDB = {
    open: jest.fn(() => Promise.resolve(mockIDBDatabase)),
    deleteDatabase: jest.fn(() => Promise.resolve())
};

// Mock MutationObserver
global.MutationObserver = class MutationObserver {
    constructor(callback) {
        this.callback = callback;
    }

    observe() { }
    disconnect() { }
    takeRecords() {
        return [];
    }
};

// Mock IntersectionObserver
global.IntersectionObserver = class IntersectionObserver {
    constructor(callback) {
        this.callback = callback;
    }

    observe() { }
    unobserve() { }
    disconnect() { }
};

// Mock Worker
global.Worker = class Worker {
    constructor(scriptURL) {
        this.url = scriptURL;
    }

    postMessage() { }
    terminate() { }
    addEventListener() { }
    removeEventListener() { }
};

// Mock canvas for export functionality
global.HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
    fillRect: jest.fn(),
    clearRect: jest.fn(),
    getImageData: jest.fn(),
    putImageData: jest.fn(),
    createImageData: jest.fn(),
    setTransform: jest.fn(),
    drawImage: jest.fn(),
    save: jest.fn(),
    fillText: jest.fn(),
    restore: jest.fn(),
    beginPath: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    closePath: jest.fn(),
    stroke: jest.fn(),
    translate: jest.fn(),
    scale: jest.fn(),
    rotate: jest.fn(),
    arc: jest.fn(),
    fill: jest.fn(),
    measureText: jest.fn(() => ({ width: 100 })),
    transform: jest.fn(),
    rect: jest.fn(),
    clip: jest.fn()
}));

global.HTMLCanvasElement.prototype.toDataURL = jest.fn(() =>
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
);

// Console methods for better test output
const originalError = console.error;
console.error = (...args) => {
    if (args[0] && args[0].includes && args[0].includes('Warning:')) {
        return;
    }
    originalError.call(console, ...args);
};

// Test utilities
global.testUtils = {
    createMockDOM: () => {
        const mockElement = {
            tagName: 'DIV',
            id: 'test',
            className: 'test-class',
            children: [],
            attributes: new Map(),
            textContent: 'test content'
        };
        return mockElement;
    },

    createMockSnapshot: () => ({
        id: 'test-snapshot',
        timestamp: Date.now(),
        nodes: [global.testUtils.createMockDOM()],
        metadata: {
            url: 'http://test.com',
            userAgent: 'test-agent'
        }
    }),

    createMockDiff: () => ({
        added: [{ id: 'added-1', type: 'ADDED' }],
        removed: [{ id: 'removed-1', type: 'REMOVED' }],
        modified: [{ id: 'modified-1', type: 'MODIFIED' }],
        moved: []
    })
};

// Setup DOM environment
document.body.innerHTML = '<div id="root"></div>';

// Suppress specific warnings during tests
const originalWarn = console.warn;
console.warn = (...args) => {
    const suppressWarnings = [
        'React.createFactory',
        'componentWillMount',
        'componentWillReceiveProps'
    ];

    if (!suppressWarnings.some(warning => args[0] && args[0].includes(warning))) {
        originalWarn.call(console, ...args);
    }
};