/**
 * DOMtrack DevTools Panel JavaScript
 * Main panel logic and UI interactions
 */

// Panel state
let panelState = {
    connected: false,
    snapshots: [],
    currentDiff: null,
    selectedBefore: null,
    selectedAfter: null,
    autoCapture: false,
    isTracking: false
};

// Message bridge instance
let messageBridge = null;

// DOM elements
let elements = {};

// UI Components
let diffViewer = null;
let timelineManager = null;
let filterPanel = null;

// Advanced Features Integration
let advancedFeaturesIntegration = null;

/**
 * Initialize the panel when shown
 */
function initializePanel() {
    console.log('Initializing DOMtrack panel...');

    // Cache DOM elements
    cacheElements();

    // Set up event listeners
    setupEventListeners();

    // Initialize message bridge
    setupMessageBridge();

    // Initialize UI components
    initializeUIComponents();

    // Initialize Advanced Features
    initializeAdvancedFeatures();

    console.log('Panel initialized with all components');
}

/**
 * Cache frequently used DOM elements
 */
function cacheElements() {
    elements = {
        // Loading and states
        loading: document.getElementById('loading'),
        mainInterface: document.getElementById('main-interface'),
        errorState: document.getElementById('error-state'),
        welcomeScreen: document.getElementById('welcome-screen'),
        contentArea: document.getElementById('content-area'),

        // Toolbar controls
        captureSnapshot: document.getElementById('capture-snapshot'),
        autoCapture: document.getElementById('auto-capture'),
        clearHistory: document.getElementById('clear-history'),
        snapshotBefore: document.getElementById('snapshot-before'),
        snapshotAfter: document.getElementById('snapshot-after'),
        searchFilter: document.getElementById('search-filter'),
        exportDiff: document.getElementById('export-diff'),
        welcomeCapture: document.getElementById('welcome-capture'),

        // Status bar
        connectionStatus: document.getElementById('connection-status'),
        statusText: document.getElementById('status-text'),
        pageInfo: document.getElementById('page-info'),
        pageUrl: document.getElementById('page-url'),
        snapshotInfo: document.getElementById('snapshot-info'),
        snapshotCount: document.getElementById('snapshot-count'),

        // Main content
        timeline: document.getElementById('timeline'),
        diffViewer: document.getElementById('diff-viewer'),
        diffTitle: document.getElementById('diff-title'),
        diffSummary: document.getElementById('diff-summary'),

        // View controls
        viewSide: document.getElementById('view-side'),
        viewUnified: document.getElementById('view-unified'),
        expandAll: document.getElementById('expand-all'),
        collapseAll: document.getElementById('collapse-all'),

        // Info panel
        addedCount: document.getElementById('added-count'),
        removedCount: document.getElementById('removed-count'),
        modifiedCount: document.getElementById('modified-count'),

        // Error handling
        errorMessage: document.getElementById('error-message'),
        retryConnection: document.getElementById('retry-connection')
    };
}

/**
 * Set up event listeners
 */
function setupEventListeners() {
    // Toolbar controls
    elements.captureSnapshot.addEventListener('click', handleCaptureSnapshot);
    elements.welcomeCapture.addEventListener('click', handleCaptureSnapshot);
    elements.autoCapture.addEventListener('change', handleAutoCapture);
    elements.clearHistory.addEventListener('click', handleClearHistory);

    // Snapshot selectors
    elements.snapshotBefore.addEventListener('change', handleSnapshotSelection);
    elements.snapshotAfter.addEventListener('change', handleSnapshotSelection);

    // Search and filter
    elements.searchFilter.addEventListener('input', debounce(handleSearch, 300));

    // Export
    elements.exportDiff.addEventListener('click', handleExport);

    // View mode
    elements.viewSide.addEventListener('change', handleViewModeChange);
    elements.viewUnified.addEventListener('change', handleViewModeChange);

    // Diff controls
    elements.expandAll.addEventListener('click', handleExpandAll);
    elements.collapseAll.addEventListener('click', handleCollapseAll);

    // Error handling
    elements.retryConnection.addEventListener('click', handleRetryConnection);

    // Keyboard shortcuts
    document.addEventListener('keydown', handleKeyboardShortcuts);
}

/**
 * Set up message bridge for communication
 */
function setupMessageBridge() {
    try {
        // Create message bridge instance
        messageBridge = new MessageBridge('devtools-panel');

        // Connect to service worker
        const connected = messageBridge.connectPort('devtools-panel');

        if (connected) {
            // Set up message listeners
            messageBridge.addListener(MESSAGE_TYPES.DEVTOOLS_RESPONSE, handleServiceWorkerMessage);
            messageBridge.addListener('port_disconnect', handlePortDisconnect);

            // Initialize connection
            messageBridge.sendPortMessage(MESSAGE_TYPES.DEVTOOLS_INIT, {
                tabId: chrome.devtools.inspectedWindow.tabId
            });

            updateConnectionStatus('connecting', 'Connecting...');

        } else {
            showErrorState('Failed to establish connection');
        }

    } catch (error) {
        console.error('Failed to setup message bridge:', error);
        showErrorState('Connection setup failed');
    }
}

/**
 * Handle service worker messages
 */
function handleServiceWorkerMessage(message) {
    console.log('Service worker message:', message.data?.action);

    switch (message.data?.action) {
        case 'init':
            handleInitializationResponse(message.data);
            break;

        case 'content_ready':
            handleContentReady(message.data);
            break;

        case 'snapshot_captured':
            handleSnapshotCaptured(message.data);
            break;

        case 'mutations_detected':
            handleMutationsDetected(message.data);
            break;

        case 'state_updated':
            handleStateUpdated(message.data);
            break;

        case 'error':
            handleServiceWorkerError(message.data);
            break;

        default:
            console.warn('Unknown service worker action:', message.data?.action);
    }
}

/**
 * Handle initialization response
 */
function handleInitializationResponse(data) {
    console.log('Panel initialized with data:', data);

    panelState.connected = true;
    panelState.isTracking = data.state?.isTracking || false;

    updateConnectionStatus('connected', 'Connected');
    showMainInterface();

    // Request page info
    requestPageInfo();
}

/**
 * Handle content script ready
 */
function handleContentReady(data) {
    console.log('Content script ready');
    updatePageInfo(data);
}

/**
 * Handle snapshot captured
 */
function handleSnapshotCaptured(data) {
    console.log('Snapshot captured:', data);

    const snapshot = {
        id: Date.now(),
        timestamp: data.timestamp,
        metadata: data.metadata,
        data: data.snapshot
    };

    addSnapshot(snapshot);
    updateUI();

    // Show success feedback
    showNotification('Snapshot captured successfully', 'success');
}

/**
 * Handle mutations detected
 */
function handleMutationsDetected(data) {
    console.log('Mutations detected:', data.mutations?.length);

    if (panelState.autoCapture && data.mutations?.length > 0) {
        // Auto-capture after mutations
        setTimeout(() => {
            handleCaptureSnapshot();
        }, 1000);
    }
}

/**
 * Handle state updated
 */
function handleStateUpdated(data) {
    panelState.isTracking = data.isTracking;
    panelState.snapshotCount = data.snapshotCount;
    updateUI();
}

/**
 * Handle service worker errors
 */
function handleServiceWorkerError(data) {
    console.error('Service worker error:', data.error);
    showNotification(data.error, 'error');
}

/**
 * Handle port disconnect
 */
function handlePortDisconnect() {
    console.log('Port disconnected');
    panelState.connected = false;
    updateConnectionStatus('disconnected', 'Disconnected');
    showErrorState('Connection lost');
}

/**
 * Initialize UI Components
 */
function initializeUIComponents() {
    try {
        // Initialize Timeline Manager in sidebar
        const timelineContainer = document.querySelector('.timeline');
        if (timelineContainer && window.TimelineManager) {
            timelineManager = new TimelineManager(timelineContainer, {
                maxSnapshots: 100,
                autoScroll: true,
                showThumbnails: false, // Disable thumbnails for DevTools context
                enableLabeling: true,
                enableBookmarks: true
            });

            // Setup timeline callbacks
            timelineManager.setEventCallback('onSnapshotSelect', handleTimelineSnapshotSelect);
            timelineManager.setEventCallback('onSnapshotCompare', handleTimelineSnapshotCompare);
        }

        // Initialize Diff Viewer in main content area
        const diffContainer = document.querySelector('#diff-viewer');
        if (diffContainer && window.DiffViewer) {
            diffViewer = new DiffViewer(diffContainer, {
                viewMode: 'side-by-side',
                enableVirtualScrolling: true,
                maxVisibleNodes: 1000,
                expandDepth: 3,
                accessibility: {
                    announceChanges: true,
                    highContrastMode: window.matchMedia('(prefers-contrast: high)').matches
                }
            });
        }

        // Initialize Filter Panel (create container if needed)
        let filterContainer = document.querySelector('#filter-panel');
        if (!filterContainer) {
            // Create filter panel in sidebar if not exists
            const sidebar = document.querySelector('.sidebar');
            if (sidebar) {
                filterContainer = document.createElement('div');
                filterContainer.id = 'filter-panel';
                filterContainer.style.marginTop = '16px';
                sidebar.appendChild(filterContainer);
            }
        }

        if (filterContainer && window.FilterPanel) {
            filterPanel = new FilterPanel(filterContainer, {
                enableRegex: true,
                enableXPath: true,
                enableCSS: true,
                maxSearchHistory: 20,
                autoComplete: true
            });

            // Setup filter callbacks
            filterPanel.setCallback('onSearchExecute', handleFilterSearch);
            filterPanel.setCallback('onFilterChange', handleFilterChange);
            filterPanel.setCallback('onFilterReset', handleFilterReset);
        }

        console.log('Phase 4 components initialized:', {
            timelineManager: !!timelineManager,
            diffViewer: !!diffViewer,
            filterPanel: !!filterPanel
        });

        // Setup component integration
        setupComponentIntegration();

    } catch (error) {
        console.error('Failed to initialize Phase 4 components:', error);
        // Graceful fallback - panel still works without advanced components
    }
}

/**
 * Setup integration between Phase 4 components
 */
function setupComponentIntegration() {
    // View mode synchronization
    const viewModeInputs = document.querySelectorAll('input[name="view-mode"]');
    viewModeInputs.forEach(input => {
        input.addEventListener('change', (e) => {
            if (e.target.checked && diffViewer) {
                diffViewer.setViewMode(e.target.value);
            }
        });
    });

    // Expand/Collapse all controls
    const expandAllBtn = document.getElementById('expand-all');
    const collapseAllBtn = document.getElementById('collapse-all');

    if (expandAllBtn && diffViewer) {
        expandAllBtn.addEventListener('click', () => diffViewer.expandAll());
    }

    if (collapseAllBtn && diffViewer) {
        collapseAllBtn.addEventListener('click', () => diffViewer.collapseAll());
    }

    // Search filter integration
    const searchInput = document.getElementById('search-filter');
    if (searchInput && filterPanel) {
        searchInput.addEventListener('input', (e) => {
            // Sync with filter panel search
            if (filterPanel.elements && filterPanel.elements.searchInput) {
                filterPanel.elements.searchInput.value = e.target.value;
            }
        });
    }
}

/**
 * Initialize Advanced Features
 */
function initializeAdvancedFeatures() {
    try {
        if (typeof AdvancedFeaturesIntegration !== 'undefined') {
            advancedFeaturesIntegration = new AdvancedFeaturesIntegration({
                panelState,
                messageBridge,
                showNotification,
                elements
            });

            console.log('Advanced Features integration initialized successfully');
        } else {
            console.warn('AdvancedFeaturesIntegration not available - running without advanced features');
        }
    } catch (error) {
        console.error('Failed to initialize Advanced Features:', error);
        // Graceful degradation - panel continues to work without advanced features
    }
}

/**
 * Phase 4 Event Handlers
 */
function handleTimelineSnapshotSelect(slot, snapshot) {
    console.log(`Timeline snapshot selected for ${slot}:`, snapshot.id);

    // Update snapshot selectors in toolbar
    const beforeSelect = elements.snapshotBefore;
    const afterSelect = elements.snapshotAfter;

    if (slot === 'before' && beforeSelect) {
        beforeSelect.value = snapshot.id;
    } else if (slot === 'after' && afterSelect) {
        afterSelect.value = snapshot.id;
    }

    // Update panel state
    panelState.selectedBefore = slot === 'before' ? snapshot : panelState.selectedBefore;
    panelState.selectedAfter = slot === 'after' ? snapshot : panelState.selectedAfter;

    // Trigger comparison if both are selected
    if (panelState.selectedBefore && panelState.selectedAfter) {
        requestDiffComparison(panelState.selectedBefore, panelState.selectedAfter);
    }
}

function handleTimelineSnapshotCompare(beforeSnapshot, afterSnapshot) {
    console.log('Timeline triggered comparison:', beforeSnapshot.id, 'vs', afterSnapshot.id);

    // Update panel state
    panelState.selectedBefore = beforeSnapshot;
    panelState.selectedAfter = afterSnapshot;

    // Update UI selectors
    if (elements.snapshotBefore) {
        elements.snapshotBefore.value = beforeSnapshot.id;
    }
    if (elements.snapshotAfter) {
        elements.snapshotAfter.value = afterSnapshot.id;
    }

    // Request diff computation
    requestDiffComparison(beforeSnapshot, afterSnapshot);
}

function handleFilterSearch(searchCriteria) {
    console.log('Filter search executed:', searchCriteria);

    if (!panelState.currentDiff) {
        showNotification('No diff data to filter', 'warning');
        return [];
    }

    // Apply filters to current diff data
    const filteredResults = applyFiltersToSnippets(panelState.currentDiff, searchCriteria);

    // Update diff viewer with filtered results
    if (diffViewer) {
        const filteredDiff = {
            ...panelState.currentDiff,
            changes: filteredResults
        };
        diffViewer.setDiff(filteredDiff);
    }

    return filteredResults;
}

function handleFilterChange(searchCriteria) {
    // Real-time filter updates
    if (panelState.currentDiff) {
        handleFilterSearch(searchCriteria);
    }
}

function handleFilterReset() {
    console.log('Filters reset');

    // Reset diff viewer to show all changes
    if (diffViewer && panelState.currentDiff) {
        diffViewer.setDiff(panelState.currentDiff);
    }
}

/**
 * Request diff comparison using Phase 3-5 enhanced engine
 */
async function requestDiffComparison(beforeSnapshot, afterSnapshot) {
    if (!messageBridge || !beforeSnapshot || !afterSnapshot) {
        console.warn('Cannot request diff - missing data or bridge');
        return;
    }

    try {
        // Show loading state
        if (diffViewer) {
            diffViewer.showLoading();
        }

        showNotification('Computing differences...', 'info');

        let response;

        // Use advanced features enhanced diff computation if available
        if (advancedFeaturesIntegration) {
            try {
                const result = await advancedFeaturesIntegration.computeDiffEnhanced(beforeSnapshot, afterSnapshot, {
                    frameworkAware: true,
                    enableCache: true,
                    performanceMode: 'balanced',
                    maxDepth: 15,
                    enableFiltering: true
                });

                response = {
                    success: true,
                    diff: result.result || result,
                    metrics: result.metrics
                };

                // Log performance metrics
                if (result.metrics) {
                    console.log('Diff computation metrics:', result.metrics);
                }

            } catch (error) {
                console.warn('Advanced features diff computation failed, falling back to Phase 3:', error);
                response = await requestLegacyDiffComparison(beforeSnapshot, afterSnapshot);
            }
        } else {
            // Fallback to Phase 3 engine
            response = await requestLegacyDiffComparison(beforeSnapshot, afterSnapshot);
        }

        if (response.success && response.diff) {
            // Store current diff
            panelState.currentDiff = response.diff;

            // Update diff viewer
            if (diffViewer) {
                diffViewer.setDiff(response.diff);
            }

            // Update summary displays
            updateDiffSummary(response.diff);

            // Hide welcome screen, show content
            if (elements.welcomeScreen) {
                elements.welcomeScreen.style.display = 'none';
            }
            if (elements.contentArea) {
                elements.contentArea.style.display = 'flex';
            }

            showNotification('Diff computed successfully', 'success');

        } else {
            throw new Error(response.error || 'Failed to compute diff');
        }

    } catch (error) {
        console.error('Diff computation failed:', error);
        showNotification(`Diff computation failed: ${error.message}`, 'error');

        if (diffViewer) {
            diffViewer.hideLoading();
        }
    }
}

/**
 * Legacy diff computation using Phase 3 engine (fallback)
 */
async function requestLegacyDiffComparison(beforeSnapshot, afterSnapshot) {
    return await messageBridge.sendMessage({
        action: 'compute_diff',
        data: {
            oldSnapshotId: beforeSnapshot.id,
            newSnapshotId: afterSnapshot.id,
            options: {
                frameworkAware: true,
                enableCache: true,
                performanceMode: 'balanced'
            }
        }
    });
}

/**
 * Apply search filters to diff results (Enhanced with Phase 5)
 */
function applyFiltersToSnippets(diffResult, searchCriteria) {
    if (!diffResult || !diffResult.changes) {
        return [];
    }

    // Use advanced features filtering if available
    if (advancedFeaturesIntegration && advancedFeaturesIntegration.advancedFilter) {
        try {
            const result = advancedFeaturesIntegration.applyAdvancedFilters(diffResult.changes, searchCriteria);
            return result.results || result;
        } catch (error) {
            console.warn('Advanced features filtering failed, using legacy filters:', error);
        }
    }

    // Legacy filtering
    let filteredChanges = [...diffResult.changes];

    // Apply change type filters
    if (searchCriteria.filters.changeTypes.length > 0) {
        filteredChanges = filteredChanges.filter(change =>
            searchCriteria.filters.changeTypes.includes(change.type.toLowerCase())
        );
    }

    // Apply element type filters
    if (searchCriteria.filters.elementTypes.length > 0) {
        filteredChanges = filteredChanges.filter(change =>
            searchCriteria.filters.elementTypes.some(type =>
                change.newNode?.tagName?.toLowerCase() === type.toLowerCase() ||
                change.oldNode?.tagName?.toLowerCase() === type.toLowerCase()
            )
        );
    }

    // Apply text search
    if (searchCriteria.query) {
        const query = searchCriteria.options.caseSensitive
            ? searchCriteria.query
            : searchCriteria.query.toLowerCase();

        filteredChanges = filteredChanges.filter(change => {
            const searchText = searchCriteria.options.caseSensitive
                ? JSON.stringify(change)
                : JSON.stringify(change).toLowerCase();

            switch (searchCriteria.mode) {
                case 'regex':
                    try {
                        const regex = new RegExp(query, searchCriteria.options.caseSensitive ? 'g' : 'gi');
                        return regex.test(searchText);
                    } catch {
                        return false;
                    }
                case 'text':
                default:
                    return searchText.includes(query);
            }
        });
    }

    // Apply depth filters
    filteredChanges = filteredChanges.filter(change => {
        const depth = change.path ? change.path.length : 0;
        return depth >= searchCriteria.filters.depth.min &&
            depth <= searchCriteria.filters.depth.max;
    });

    return filteredChanges;
}

/**
 * Update diff summary displays
 */
function updateDiffSummary(diffResult) {
    if (!diffResult || !diffResult.summary) return;

    // Update toolbar summary
    const diffTitle = document.getElementById('diff-title');
    const diffSummary = document.getElementById('diff-summary');

    if (diffTitle) {
        const before = new Date(diffResult.metadata.oldSnapshot.timestamp).toLocaleTimeString();
        const after = new Date(diffResult.metadata.newSnapshot.timestamp).toLocaleTimeString();
        diffTitle.textContent = `${before} vs ${after}`;
    }

    if (diffSummary) {
        const { added = 0, removed = 0, modified = 0, moved = 0 } = diffResult.summary;
        diffSummary.textContent = `${added + removed + modified + moved} changes`;
    }

    // Update footer counts
    if (elements.addedCount) elements.addedCount.textContent = diffResult.summary.added || 0;
    if (elements.removedCount) elements.removedCount.textContent = diffResult.summary.removed || 0;
    if (elements.modifiedCount) elements.modifiedCount.textContent = diffResult.summary.modified || 0;
}

/**
 * UI Event Handlers
 */
function handleCaptureSnapshot() {
    if (!panelState.connected) {
        showNotification('Not connected to page', 'error');
        return;
    }

    elements.captureSnapshot.disabled = true;
    elements.welcomeCapture.disabled = true;

    messageBridge.sendPortMessage(MESSAGE_TYPES.DEVTOOLS_REQUEST, {
        action: 'capture_snapshot'
    });

    setTimeout(() => {
        elements.captureSnapshot.disabled = false;
        elements.welcomeCapture.disabled = false;
    }, 1000);
}

function handleAutoCapture(event) {
    panelState.autoCapture = event.target.checked;

    if (panelState.autoCapture) {
        messageBridge.sendPortMessage(MESSAGE_TYPES.DEVTOOLS_REQUEST, {
            action: 'start_tracking'
        });
    } else {
        messageBridge.sendPortMessage(MESSAGE_TYPES.DEVTOOLS_REQUEST, {
            action: 'stop_tracking'
        });
    }
}

function handleClearHistory() {
    if (confirm('Clear all snapshot history? This cannot be undone.')) {
        panelState.snapshots = [];
        panelState.selectedBefore = null;
        panelState.selectedAfter = null;
        panelState.currentDiff = null;

        updateUI();
        showWelcomeScreen();

        messageBridge.sendPortMessage(MESSAGE_TYPES.DEVTOOLS_REQUEST, {
            action: 'clear_snapshots'
        });

        showNotification('History cleared', 'info');
    }
}

function handleSnapshotSelection() {
    const beforeId = elements.snapshotBefore.value;
    const afterId = elements.snapshotAfter.value;

    panelState.selectedBefore = beforeId ? panelState.snapshots.find(s => s.id == beforeId) : null;
    panelState.selectedAfter = afterId ? panelState.snapshots.find(s => s.id == afterId) : null;

    if (panelState.selectedBefore && panelState.selectedAfter) {
        generateDiff();
    } else {
        clearDiff();
    }
}

function handleSearch(event) {
    const query = event.target.value.trim();
    console.log('Search query:', query);
    // TODO: Implement search functionality
}

function handleExport() {
    if (!panelState.currentDiff) {
        showNotification('No diff to export', 'warning');
        return;
    }

    // TODO: Implement export functionality
    console.log('Exporting diff:', panelState.currentDiff);
    showNotification('Export functionality coming soon', 'info');
}

function handleViewModeChange(event) {
    const mode = event.target.value;
    console.log('View mode changed to:', mode);

    if (panelState.currentDiff) {
        renderDiff(panelState.currentDiff, mode);
    }
}

function handleExpandAll() {
    // TODO: Implement expand all functionality
    console.log('Expand all');
}

function handleCollapseAll() {
    // TODO: Implement collapse all functionality
    console.log('Collapse all');
}

function handleRetryConnection() {
    setupMessageBridge();
}

function handleKeyboardShortcuts(event) {
    if (event.ctrlKey || event.metaKey) {
        switch (event.key) {
            case 'k':
                event.preventDefault();
                elements.searchFilter.focus();
                break;
            case 's':
                event.preventDefault();
                handleCaptureSnapshot();
                break;
            case 'e':
                event.preventDefault();
                handleExport();
                break;
        }
    }
}

/**
 * UI State Management
 */
function showMainInterface() {
    elements.loading.style.display = 'none';
    elements.errorState.style.display = 'none';
    elements.mainInterface.style.display = 'block';

    if (panelState.snapshots.length === 0) {
        showWelcomeScreen();
    } else {
        showContentArea();
    }
}

function showWelcomeScreen() {
    elements.welcomeScreen.style.display = 'block';
    elements.contentArea.style.display = 'none';
}

function showContentArea() {
    elements.welcomeScreen.style.display = 'none';
    elements.contentArea.style.display = 'flex';
}

function showErrorState(message) {
    elements.loading.style.display = 'none';
    elements.mainInterface.style.display = 'none';
    elements.errorState.style.display = 'flex';
    elements.errorMessage.textContent = message;
}

function updateConnectionStatus(status, text) {
    const indicator = elements.connectionStatus.querySelector('.status-indicator');
    indicator.className = `status-indicator status-${status}`;
    elements.statusText.textContent = text;
}

function updatePageInfo(data) {
    if (data?.url) {
        elements.pageUrl.textContent = new URL(data.url).hostname;
    }
}

function updateUI() {
    // Update snapshot count
    elements.snapshotCount.textContent = `${panelState.snapshots.length} snapshots`;

    // Update snapshot selectors
    updateSnapshotSelectors();

    // Show/hide content areas
    if (panelState.snapshots.length > 0) {
        showContentArea();
        updateTimeline();
    } else {
        showWelcomeScreen();
    }
}

function updateSnapshotSelectors() {
    const beforeSelect = elements.snapshotBefore;
    const afterSelect = elements.snapshotAfter;

    // Clear options
    beforeSelect.innerHTML = '<option value="">Select before snapshot</option>';
    afterSelect.innerHTML = '<option value="">Select after snapshot</option>';

    // Add snapshot options
    panelState.snapshots.forEach(snapshot => {
        const option1 = new Option(formatSnapshotLabel(snapshot), snapshot.id);
        const option2 = new Option(formatSnapshotLabel(snapshot), snapshot.id);

        beforeSelect.appendChild(option1);
        afterSelect.appendChild(option2);
    });

    // Auto-select for comparison if we have at least 2 snapshots
    if (panelState.snapshots.length >= 2) {
        const latest = panelState.snapshots[panelState.snapshots.length - 1];
        const previous = panelState.snapshots[panelState.snapshots.length - 2];

        if (!panelState.selectedBefore && !panelState.selectedAfter) {
            beforeSelect.value = previous.id;
            afterSelect.value = latest.id;
            handleSnapshotSelection();
        }
    }
}

function updateTimeline() {
    elements.timeline.innerHTML = '';

    panelState.snapshots.forEach((snapshot, index) => {
        const timelineItem = createTimelineItem(snapshot, index);
        elements.timeline.appendChild(timelineItem);
    });
}

function createTimelineItem(snapshot, index) {
    const item = document.createElement('div');
    item.className = 'timeline-item';
    item.dataset.snapshotId = snapshot.id;

    item.innerHTML = `
    <div class="timeline-marker"></div>
    <div class="timeline-content">
      <div class="timeline-label">Snapshot ${index + 1}</div>
      <div class="timeline-time">${formatTimestamp(snapshot.timestamp)}</div>
      <div class="timeline-meta">
        ${snapshot.metadata?.nodeCount || 0} nodes
        ${snapshot.metadata?.captureTime ? `• ${Math.round(snapshot.metadata.captureTime)}ms` : ''}
      </div>
    </div>
  `;

    item.addEventListener('click', () => {
        console.log('Timeline item clicked:', snapshot.id);
    });

    return item;
}

/**
 * Diff Generation and Rendering
 */
function generateDiff() {
    if (!panelState.selectedBefore || !panelState.selectedAfter) {
        return;
    }

    console.log('Generating diff...');

    // Simple diff for now (will be replaced with proper algorithm)
    const diff = {
        before: panelState.selectedBefore,
        after: panelState.selectedAfter,
        changes: {
            added: 0,
            removed: 0,
            modified: 0
        },
        timestamp: Date.now()
    };

    panelState.currentDiff = diff;
    renderDiff(diff);
    updateDiffSummary(diff);
}

function renderDiff(diff, viewMode = 'side-by-side') {
    console.log('Rendering diff:', viewMode);

    elements.diffViewer.innerHTML = `
    <div class="diff-content ${viewMode}">
      <div class="diff-placeholder">
        <p>Diff visualization will be implemented in Phase 3</p>
        <small>Before: ${formatSnapshotLabel(diff.before)}</small>
        <small>After: ${formatSnapshotLabel(diff.after)}</small>
      </div>
    </div>
  `;
}

function clearDiff() {
    elements.diffViewer.innerHTML = `
    <div class="diff-placeholder">
      <svg class="icon icon-large" viewBox="0 0 24 24">
        <path d="M13 9h5.5L13 3.5V9M6 2h8l6 6v12c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2zm9 16v-2h-2v2h2zm-2-3h2c0-.8-.3-1.5-.9-2.1L15 12h-2v1zm0-2.5h2L13 10v2.5z"/>
      </svg>
      <p>Select two snapshots to view differences</p>
    </div>
  `;

    updateDiffSummary(null);
}

function updateDiffSummary(diff) {
    if (!diff) {
        elements.diffTitle.textContent = 'No diff selected';
        elements.diffSummary.textContent = 'Select two snapshots to see changes';
        elements.addedCount.textContent = '0';
        elements.removedCount.textContent = '0';
        elements.modifiedCount.textContent = '0';
        return;
    }

    const beforeLabel = formatSnapshotLabel(diff.before);
    const afterLabel = formatSnapshotLabel(diff.after);

    elements.diffTitle.textContent = `${beforeLabel} → ${afterLabel}`;
    elements.diffSummary.textContent = `Comparing snapshots from ${formatTimestamp(diff.before.timestamp)} to ${formatTimestamp(diff.after.timestamp)}`;

    elements.addedCount.textContent = diff.changes.added;
    elements.removedCount.textContent = diff.changes.removed;
    elements.modifiedCount.textContent = diff.changes.modified;
}

/**
 * Utility Functions
 */
function addSnapshot(snapshot) {
    panelState.snapshots.push(snapshot);

    // Add to timeline manager
    if (timelineManager) {
        timelineManager.addSnapshot({
            id: snapshot.id,
            timestamp: snapshot.timestamp,
            url: window.location.href,
            title: document.title,
            nodeCount: snapshot.metadata?.nodeCount || 0,
            framework: snapshot.metadata?.framework || null,
            data: snapshot.data
        });
    }

    // Update UI
    updateSnapshotSelectors();
    updateSnapshotCount();

    if (panelState.snapshots.length === 1) {
        showContentArea();
    }

    // Limit snapshot history
    const maxSnapshots = 100;
    if (panelState.snapshots.length > maxSnapshots) {
        panelState.snapshots = panelState.snapshots.slice(-maxSnapshots);
    }
}

function updateSnapshotCount() {
    if (elements.snapshotCount) {
        const count = panelState.snapshots.length;
        elements.snapshotCount.textContent = `${count} snapshot${count === 1 ? '' : 's'}`;
    }
}

function formatSnapshotLabel(snapshot) {
    const date = new Date(snapshot.timestamp);
    return `Snapshot ${date.toLocaleTimeString()}`;
}

function formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleString();
}

function requestPageInfo() {
    messageBridge.sendPortMessage(MESSAGE_TYPES.DEVTOOLS_REQUEST, {
        action: 'get_page_info'
    });
}

function showNotification(message, type = 'info') {
    console.log(`[${type.toUpperCase()}] ${message}`);

    // TODO: Implement proper notification system
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;

    document.body.appendChild(notification);

    setTimeout(() => {
        document.body.removeChild(notification);
    }, 3000);
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Make functions available globally for DevTools
window.initializePanel = initializePanel;
window.panelState = panelState;

// Initialize if already shown
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        setTimeout(initializePanel, 100);
    });
} else {
    setTimeout(initializePanel, 100);
}