/**
 * DOMtrack Popup JavaScript
 * Handles popup UI interactions and communication with background script
 */

// Popup state
let popupState = {
    connected: false,
    isTracking: false,
    snapshotCount: 0,
    lastSnapshot: null,
    pageInfo: null
};

// DOM elements
let elements = {};

/**
 * Initialize popup when DOM is ready
 */
document.addEventListener('DOMContentLoaded', initializePopup);

/**
 * Initialize popup functionality
 */
async function initializePopup() {
    console.log('Initializing DOMtrack popup...');

    // Cache DOM elements
    cacheElements();

    // Set up event listeners
    setupEventListeners();

    // Load initial state
    await loadPopupState();

    // Update UI
    updateUI();

    console.log('Popup initialized');
}

/**
 * Cache frequently used DOM elements
 */
function cacheElements() {
    elements = {
        // Status elements
        connectionIndicator: document.getElementById('connection-indicator'),
        connectionText: document.getElementById('connection-text'),
        pageTitle: document.getElementById('page-title'),

        // Action buttons
        captureSnapshot: document.getElementById('capture-snapshot'),
        autoCaptureToggle: document.getElementById('auto-capture-toggle'),
        openDevTools: document.getElementById('open-devtools'),
        clearHistory: document.getElementById('clear-history'),
        retryConnection: document.getElementById('retry-connection'),

        // Statistics
        snapshotCount: document.getElementById('snapshot-count'),
        lastCapture: document.getElementById('last-capture'),

        // Error handling
        errorSection: document.getElementById('error-section'),
        errorMessage: document.getElementById('error-message'),

        // Links
        helpLink: document.getElementById('help-link'),
        feedbackLink: document.getElementById('feedback-link')
    };
}

/**
 * Set up event listeners
 */
function setupEventListeners() {
    // Action buttons
    elements.captureSnapshot.addEventListener('click', handleCaptureSnapshot);
    elements.autoCaptureToggle.addEventListener('change', handleAutoCapture);
    elements.openDevTools.addEventListener('click', handleOpenDevTools);
    elements.clearHistory.addEventListener('click', handleClearHistory);
    elements.retryConnection.addEventListener('click', handleRetryConnection);

    // Links
    elements.helpLink.addEventListener('click', handleHelpClick);
    elements.feedbackLink.addEventListener('click', handleFeedbackClick);

    // Listen for storage changes
    chrome.storage.onChanged.addListener(handleStorageChange);
}

/**
 * Load popup state from background script and storage
 */
async function loadPopupState() {
    try {
        // Get current tab
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        if (!tab) {
            showError('No active tab found');
            return;
        }

        // Get page info
        popupState.pageInfo = {
            url: tab.url,
            title: tab.title,
            tabId: tab.id
        };

        // Get extension status from background script
        const response = await chrome.runtime.sendMessage({
            type: 'popup_status',
            tabId: tab.id
        });

        if (response?.success) {
            popupState.connected = true;
            popupState.isTracking = response.data.isTracking;
            popupState.snapshotCount = response.data.snapshotCount;
            popupState.lastSnapshot = response.data.lastSnapshot;
        } else {
            popupState.connected = false;
        }

        // Load settings
        const settings = await chrome.storage.local.get(['settings']);
        if (settings.settings) {
            elements.autoCaptureToggle.checked = settings.settings.autoCapture || false;
        }

    } catch (error) {
        console.error('Failed to load popup state:', error);
        showError('Failed to load extension state');
    }
}

/**
 * Update popup UI based on current state
 */
function updateUI() {
    // Update connection status
    updateConnectionStatus();

    // Update page info
    updatePageInfo();

    // Update statistics
    updateStatistics();

    // Update controls
    updateControls();

    // Show/hide error section
    if (popupState.connected) {
        elements.errorSection.style.display = 'none';
    }
}

/**
 * Update connection status indicator
 */
function updateConnectionStatus() {
    const indicator = elements.connectionIndicator;
    const text = elements.connectionText;

    if (popupState.connected) {
        indicator.className = 'status-indicator connected';
        text.textContent = 'Connected to page';
    } else {
        indicator.className = 'status-indicator error';
        text.textContent = 'Not connected';
    }
}

/**
 * Update page information display
 */
function updatePageInfo() {
    if (popupState.pageInfo) {
        try {
            const url = new URL(popupState.pageInfo.url);
            elements.pageTitle.textContent = url.hostname;
        } catch (error) {
            elements.pageTitle.textContent = popupState.pageInfo.title || 'Unknown page';
        }
    }
}

/**
 * Update statistics display
 */
function updateStatistics() {
    elements.snapshotCount.textContent = popupState.snapshotCount.toString();

    if (popupState.lastSnapshot) {
        const lastTime = new Date(popupState.lastSnapshot);
        elements.lastCapture.textContent = formatRelativeTime(lastTime);
    } else {
        elements.lastCapture.textContent = 'Never';
    }
}

/**
 * Update control states
 */
function updateControls() {
    elements.captureSnapshot.disabled = !popupState.connected;
    elements.clearHistory.disabled = !popupState.connected || popupState.snapshotCount === 0;
}

/**
 * Event Handlers
 */
async function handleCaptureSnapshot() {
    if (!popupState.connected) {
        showError('Not connected to page');
        return;
    }

    try {
        // Disable button temporarily
        elements.captureSnapshot.disabled = true;
        elements.captureSnapshot.classList.add('loading');

        // Send capture request
        const response = await chrome.runtime.sendMessage({
            type: 'popup_control',
            action: 'capture_snapshot',
            tabId: popupState.pageInfo.tabId
        });

        if (response?.success) {
            showSuccess('Snapshot captured');

            // Update state
            popupState.snapshotCount++;
            popupState.lastSnapshot = Date.now();
            updateUI();

        } else {
            showError('Failed to capture snapshot');
        }

    } catch (error) {
        console.error('Capture snapshot error:', error);
        showError('Capture failed');

    } finally {
        // Re-enable button
        elements.captureSnapshot.disabled = false;
        elements.captureSnapshot.classList.remove('loading');
    }
}

async function handleAutoCapture(event) {
    const enabled = event.target.checked;

    try {
        // Update settings
        const settings = await chrome.storage.local.get(['settings']);
        const newSettings = {
            ...settings.settings,
            autoCapture: enabled
        };

        await chrome.storage.local.set({ settings: newSettings });

        // Send control message
        await chrome.runtime.sendMessage({
            type: 'popup_control',
            action: enabled ? 'start_tracking' : 'stop_tracking',
            tabId: popupState.pageInfo.tabId
        });

        popupState.isTracking = enabled;

        showSuccess(enabled ? 'Auto-capture enabled' : 'Auto-capture disabled');

    } catch (error) {
        console.error('Auto-capture toggle error:', error);
        showError('Failed to update auto-capture setting');

        // Revert toggle
        event.target.checked = !enabled;
    }
}

function handleOpenDevTools() {
    // This will open DevTools to the last panel used
    chrome.devtools?.panels?.create || window.close();

    // Show instruction to user
    showInfo('Open DevTools and navigate to the DOMtrack panel');
}

async function handleClearHistory() {
    if (!confirm('Clear all snapshot history? This cannot be undone.')) {
        return;
    }

    try {
        await chrome.runtime.sendMessage({
            type: 'popup_control',
            action: 'clear_snapshots',
            tabId: popupState.pageInfo.tabId
        });

        popupState.snapshotCount = 0;
        popupState.lastSnapshot = null;

        updateUI();
        showSuccess('History cleared');

    } catch (error) {
        console.error('Clear history error:', error);
        showError('Failed to clear history');
    }
}

async function handleRetryConnection() {
    showInfo('Retrying connection...');
    elements.connectionIndicator.className = 'status-indicator loading';
    elements.connectionText.textContent = 'Connecting...';

    // Wait a moment then reload state
    setTimeout(async () => {
        await loadPopupState();
        updateUI();
    }, 1000);
}

function handleHelpClick(event) {
    event.preventDefault();
    chrome.tabs.create({
        url: 'https://github.com/yourusername/domtrack#readme'
    });
}

function handleFeedbackClick(event) {
    event.preventDefault();
    chrome.tabs.create({
        url: 'https://github.com/yourusername/domtrack/issues/new'
    });
}

/**
 * Handle storage changes
 */
function handleStorageChange(changes, namespace) {
    if (namespace === 'local') {
        // Reload state if settings changed
        if (changes.settings) {
            loadPopupState();
        }
    }
}

/**
 * Notification Functions
 */
function showSuccess(message) {
    showNotification(message, 'success');
}

function showError(message) {
    showNotification(message, 'error');
    elements.errorSection.style.display = 'block';
    elements.errorMessage.textContent = message;
}

function showInfo(message) {
    showNotification(message, 'info');
}

function showNotification(message, type) {
    console.log(`[${type.toUpperCase()}] ${message}`);

    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;

    // Add notification styles
    Object.assign(notification.style, {
        position: 'fixed',
        top: '10px',
        right: '10px',
        padding: '8px 12px',
        borderRadius: '4px',
        fontSize: '12px',
        fontWeight: '500',
        color: 'white',
        backgroundColor: type === 'success' ? '#4caf50' :
            type === 'error' ? '#f44336' : '#2196f3',
        boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
        zIndex: '1000',
        animation: 'slideIn 200ms ease-out'
    });

    // Add animation styles if not already added
    if (!document.querySelector('#notification-styles')) {
        const style = document.createElement('style');
        style.id = 'notification-styles';
        style.textContent = `
      @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
      @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
      }
    `;
        document.head.appendChild(style);
    }

    document.body.appendChild(notification);

    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 200ms ease-in';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 200);
    }, 3000);
}

/**
 * Utility Functions
 */
function formatRelativeTime(date) {
    const now = new Date();
    const diff = now - date;
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
        return `${days}d ago`;
    } else if (hours > 0) {
        return `${hours}h ago`;
    } else if (minutes > 0) {
        return `${minutes}m ago`;
    } else {
        return 'Just now';
    }
}

// Handle popup close
window.addEventListener('beforeunload', () => {
    console.log('Popup closing');
});