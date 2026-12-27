/**
 * DOMtrack - DOM Capture Engine
 * Advanced DOM capture system with full integration
 * Integrates serialization, mutation tracking, snapshot management, and diffing
 */

class DOMCaptureEngine {
    constructor(options = {}) {
        this.options = {
            autoStart: true,
            enableMutationTracking: true,
            enableSnapshotManagement: true,
            performanceMode: 'balanced',
            maxSnapshots: 50,
            snapshotInterval: 30000,
            ...options
        };

        // Core components
        this.domSerializer = null;
        this.mutationManager = null;
        this.snapshotManager = null;
        this.diffEngine = null; // DiffComparison addition
        this.messageBridge = null;

        // State
        this.isInitialized = false;
        this.isRunning = false;
        this.currentPageContext = null;

        // Statistics
        this.stats = {
            initTime: 0,
            totalSnapshots: 0,
            totalMutations: 0,
            averageProcessingTime: 0
        };

        // Callbacks
        this.onReady = null;
        this.onSnapshot = null;
        this.onMutation = null;
        this.onError = null;
    }

    /**
     * Initialize the DOM capture engine
     * @param {Object} messageBridge - Message bridge for communication
     * @returns {Promise<boolean>}
     */
    async initialize(messageBridge) {
        if (this.isInitialized) {
            console.warn('DOMCaptureEngine already initialized');
            return false;
        }

        const initStartTime = performance.now();

        try {
            console.log('Initializing DOM Capture Engine...');

            this.messageBridge = messageBridge;

            // Initialize core components
            await this._initializeComponents();

            // Setup inter-component communication
            this._setupComponentCommunication();

            // Setup message handling
            this._setupMessageHandling();

            // Capture current page context
            this._capturePageContext();

            this.isInitialized = true;
            this.stats.initTime = performance.now() - initStartTime;

            console.log(`DOM Capture Engine initialized in ${this.stats.initTime.toFixed(2)}ms`);

            // Auto-start if configured
            if (this.options.autoStart) {
                await this.start();
            }

            // Notify that engine is ready
            if (this.onReady) {
                this.onReady(this);
            }

            return true;

        } catch (error) {
            console.error('Failed to initialize DOM Capture Engine:', error);
            this._notifyError(error, 'initialization');
            return false;
        }
    }

    /**
     * Start DOM capture operations
     * @returns {Promise<boolean>}
     */
    async start() {
        if (!this.isInitialized) {
            throw new Error('Engine not initialized');
        }

        if (this.isRunning) {
            console.warn('DOM Capture Engine already running');
            return false;
        }

        try {
            console.log('Starting DOM Capture Engine...');

            // Start mutation tracking
            if (this.options.enableMutationTracking && this.mutationManager) {
                const started = this.mutationManager.startTracking();
                if (!started) {
                    console.warn('Failed to start mutation tracking');
                }
            }

            // Start snapshot management
            if (this.options.enableSnapshotManagement && this.snapshotManager) {
                this.snapshotManager.start();
            }

            this.isRunning = true;

            // Notify service worker that capture is active
            this._notifyServiceWorker('engine_started', {
                pageContext: this.currentPageContext,
                options: this.options,
                stats: this.getStats()
            });

            console.log('DOM Capture Engine started successfully');
            return true;

        } catch (error) {
            console.error('Failed to start DOM Capture Engine:', error);
            this._notifyError(error, 'start');
            return false;
        }
    }

    /**
     * Stop DOM capture operations
     * @returns {boolean}
     */
    stop() {
        if (!this.isRunning) {
            console.warn('DOM Capture Engine not running');
            return false;
        }

        try {
            console.log('Stopping DOM Capture Engine...');

            // Stop mutation tracking
            if (this.mutationManager) {
                this.mutationManager.stopTracking();
            }

            // Stop snapshot management
            if (this.snapshotManager) {
                this.snapshotManager.stop();
            }

            this.isRunning = false;

            // Notify service worker
            this._notifyServiceWorker('engine_stopped', {
                stats: this.getStats()
            });

            console.log('DOM Capture Engine stopped');
            return true;

        } catch (error) {
            console.error('Failed to stop DOM Capture Engine:', error);
            this._notifyError(error, 'stop');
            return false;
        }
    }

    /**
     * Capture immediate snapshot
     * @param {string} trigger - Trigger reason
     * @param {Object} metadata - Additional metadata
     * @returns {Promise<Object|null>}
     */
    async captureSnapshot(trigger = 'manual', metadata = {}) {
        if (!this.isRunning || !this.snapshotManager) {
            console.warn('Engine not running or snapshot manager not available');
            return null;
        }

        try {
            const snapshot = await this.snapshotManager.captureSnapshot(trigger, metadata);

            if (snapshot) {
                this.stats.totalSnapshots++;

                // Notify service worker
                this._notifyServiceWorker('snapshot_captured', {
                    snapshotId: snapshot.id,
                    trigger,
                    metadata: snapshot.metadata
                });
            }

            return snapshot;

        } catch (error) {
            console.error('Failed to capture snapshot:', error);
            this._notifyError(error, 'snapshot_capture');
            return null;
        }
    }

    /**
     * Get snapshot by ID
     * @param {string} snapshotId
     * @returns {Promise<Object|null>}
     */
    async getSnapshot(snapshotId) {
        if (!this.snapshotManager) {
            return null;
        }

        return await this.snapshotManager.getSnapshot(snapshotId);
    }

    /**
     * Get all snapshots
     * @param {Object} filter - Filter criteria
     * @returns {Promise<Array>}
     */
    async getAllSnapshots(filter = {}) {
        if (!this.snapshotManager) {
            return [];
        }

        return await this.snapshotManager.getAllSnapshots(filter);
    }

    /**
     * Compute diff between two snapshots (DiffComparison)
     * @param {string} oldSnapshotId - Previous snapshot ID
     * @param {string} newSnapshotId - Current snapshot ID
     * @param {Object} options - Diff options
     * @returns {Promise<Object|null>}
     */
    async computeDiff(oldSnapshotId, newSnapshotId, options = {}) {
        if (!this.diffEngine || !this.snapshotManager) {
            console.warn('Diff computation not available (DiffComparison components missing)');
            return null;
        }

        try {
            // Retrieve snapshots
            const oldSnapshot = await this.snapshotManager.getSnapshot(oldSnapshotId);
            const newSnapshot = await this.snapshotManager.getSnapshot(newSnapshotId);

            if (!oldSnapshot || !newSnapshot) {
                throw new Error(`Snapshots not found: ${oldSnapshotId}, ${newSnapshotId}`);
            }

            // Compute diff using DiffComparison engine
            const diffResult = await this.diffEngine.computeDiff(oldSnapshot, newSnapshot, options);

            // Notify service worker of diff computation
            this._notifyServiceWorker('diff_computed', {
                diffId: diffResult.id,
                oldSnapshotId,
                newSnapshotId,
                changeCount: diffResult.changes?.length || 0,
                framework: diffResult.framework?.context
            });

            return diffResult;

        } catch (error) {
            console.error('Failed to compute diff:', error);
            this._notifyError(error, 'diff_computation');
            return null;
        }
    }

    /**
     * Get diff engine statistics (Phase 3)
     * @returns {Object|null}
     */
    getDiffStats() {
        if (!this.diffEngine) {
            return null;
        }

        return this.diffEngine.getStats();
    }

    /**
     * Get current page information
     * @returns {Object}
     */
    getPageInfo() {
        return {
            ...this.currentPageContext,
            isEngineRunning: this.isRunning,
            isInitialized: this.isInitialized,
            components: {
                serializer: !!this.domSerializer,
                mutationManager: !!this.mutationManager,
                snapshotManager: !!this.snapshotManager,
                diffEngine: !!this.diffEngine
            },
            stats: this.getStats()
        };
    }

    /**
     * Get engine statistics
     * @returns {Object}
     */
    getStats() {
        const baseStats = { ...this.stats };

        // Add component-specific stats
        if (this.mutationManager) {
            baseStats.mutationStats = this.mutationManager.getStats();
        }

        if (this.snapshotManager) {
            baseStats.snapshotStats = this.snapshotManager.getStats();
        }

        return baseStats;
    }

    /**
     * Update engine configuration
     * @param {Object} newOptions
     */
    updateOptions(newOptions) {
        this.options = { ...this.options, ...newOptions };

        // Update component options if needed
        if (this.mutationManager && newOptions.performanceMode) {
            this.mutationManager.options.performanceMode = newOptions.performanceMode;
        }

        if (this.snapshotManager) {
            if (newOptions.maxSnapshots) {
                this.snapshotManager.options.maxSnapshots = newOptions.maxSnapshots;
            }
            if (newOptions.snapshotInterval) {
                this.snapshotManager.options.snapshotInterval = newOptions.snapshotInterval;
            }
        }

        console.log('Engine options updated:', newOptions);
    }

    /**
     * Initialize core components
     * @private
     */
    async _initializeComponents() {
        // Initialize DOM Serializer
        if (typeof DOMSerializer !== 'undefined') {
            this.domSerializer = new DOMSerializer({
                performanceMode: this.options.performanceMode
            });
            console.log('DOM Serializer initialized');
        } else {
            console.warn('DOMSerializer not available');
        }

        // Initialize Mutation Observer Manager
        if (typeof MutationObserverManager !== 'undefined') {
            this.mutationManager = new MutationObserverManager({
                performanceMode: this.options.performanceMode,
                interactionTriggers: true
            });
            console.log('Mutation Observer Manager initialized');
        } else {
            console.warn('MutationObserverManager not available');
        }

        // Initialize Snapshot Manager
        if (typeof SnapshotManager !== 'undefined') {
            this.snapshotManager = new SnapshotManager({
                maxSnapshots: this.options.maxSnapshots,
                snapshotInterval: this.options.snapshotInterval,
                performanceMode: this.options.performanceMode
            });

            // Initialize with dependencies
            if (this.domSerializer && this.mutationManager) {
                this.snapshotManager.initialize(this.domSerializer, this.mutationManager);
            }

            console.log('Snapshot Manager initialized');
        } else {
            console.warn('SnapshotManager not available');
        }

        // Initialize DiffComparison Engine
        if (typeof DiffEngine !== 'undefined') {
            this.diffEngine = new DiffEngine({
                enableFrameworkDetection: true,
                enableAdvancedDiff: true,
                cacheResults: true,
                frameworkAware: true,
                performanceMode: this.options.performanceMode
            });

            // Initialize diff engine (async)
            this.diffEngine.initialize().then(() => {
                console.log('DiffComparison Engine initialized');
            }).catch(error => {
                console.warn('Failed to initialize Diff Engine:', error);
            });
        } else {
            console.warn('DiffEngine not available (DiffComparison features disabled)');
        }
    }

    /**
     * Setup communication between components
     * @private
     */
    _setupComponentCommunication() {
        // Connect snapshot manager callbacks
        if (this.snapshotManager) {
            this.snapshotManager.setSnapshotCallback((snapshot) => {
                console.log('Snapshot captured:', snapshot.id);
                this.stats.totalSnapshots++;

                if (this.onSnapshot) {
                    this.onSnapshot(snapshot);
                }
            });

            this.snapshotManager.setErrorCallback((error, context) => {
                console.error('Snapshot error:', error, context);
                this._notifyError(error, 'snapshot');
            });
        }

        // Connect mutation manager callbacks (handled internally by snapshot manager)
        if (this.mutationManager) {
            // Additional mutation handling if needed
            const originalCallback = this.mutationManager.onMutation;
            this.mutationManager.onMutation = (mutationBatch) => {
                this.stats.totalMutations += mutationBatch.totalMutations;

                if (this.onMutation) {
                    this.onMutation(mutationBatch);
                }

                // Call original callback (snapshot manager)
                if (originalCallback) {
                    originalCallback(mutationBatch);
                }
            };
        }
    }

    /**
     * Setup message handling for DevTools communication
     * @private
     */
    _setupMessageHandling() {
        if (!this.messageBridge) {
            return;
        }

        // Handle engine control messages
        this.messageBridge.addListener('engine_command', async (message) => {
            const { action, data = {} } = message.data || {};

            try {
                switch (action) {
                    case 'start':
                        return { success: await this.start() };

                    case 'stop':
                        return { success: this.stop() };

                    case 'capture_snapshot':
                        const snapshot = await this.captureSnapshot('manual', data);
                        return {
                            success: !!snapshot,
                            snapshotId: snapshot?.id
                        };

                    case 'get_snapshot':
                        const retrievedSnapshot = await this.getSnapshot(data.snapshotId);
                        return {
                            success: !!retrievedSnapshot,
                            snapshot: retrievedSnapshot
                        };

                    case 'get_all_snapshots':
                        const snapshots = await this.getAllSnapshots(data.filter);
                        return {
                            success: true,
                            snapshots
                        };

                    case 'get_stats':
                        return {
                            success: true,
                            stats: this.getStats()
                        };

                    case 'get_page_info':
                        return {
                            success: true,
                            pageInfo: this.getPageInfo()
                        };

                    case 'update_options':
                        this.updateOptions(data.options);
                        return { success: true };

                    case 'compute_diff':
                        const diffResult = await this.computeDiff(
                            data.oldSnapshotId,
                            data.newSnapshotId,
                            data.options
                        );
                        return {
                            success: !!diffResult,
                            diff: diffResult
                        };

                    case 'get_diff_stats':
                        const diffStats = this.getDiffStats();
                        return {
                            success: !!diffStats,
                            stats: diffStats
                        };

                    default:
                        console.warn('Unknown engine command:', action);
                        return { success: false, error: 'Unknown command' };
                }

            } catch (error) {
                console.error('Engine command error:', error);
                return { success: false, error: error.message };
            }
        });
    }

    /**
     * Capture current page context
     * @private
     */
    _capturePageContext() {
        this.currentPageContext = {
            url: window.location.href,
            title: document.title,
            domain: window.location.hostname,
            pathname: window.location.pathname,
            readyState: document.readyState,
            nodeCount: document.querySelectorAll('*').length,
            viewport: {
                width: window.innerWidth,
                height: window.innerHeight
            },
            userAgent: navigator.userAgent,
            timestamp: Date.now()
        };

        // Detect framework presence
        this.currentPageContext.frameworks = this._detectFrameworks();
    }

    /**
     * Detect JavaScript frameworks on the page
     * @private
     */
    _detectFrameworks() {
        const frameworks = [];

        // React detection
        if (window.React || document.querySelector('[data-reactroot]')) {
            frameworks.push('React');
        }

        // Vue detection
        if (window.Vue || document.querySelector('[data-v-]')) {
            frameworks.push('Vue');
        }

        // Angular detection
        if (window.angular || document.querySelector('[ng-app], [ng-version]')) {
            frameworks.push('Angular');
        }

        // jQuery detection
        if (window.jQuery || window.$) {
            frameworks.push('jQuery');
        }

        return frameworks;
    }

    /**
     * Notify service worker of events
     * @private
     */
    _notifyServiceWorker(eventType, data) {
        if (!this.messageBridge) {
            return;
        }

        this.messageBridge.sendMessage('engine_event', {
            eventType,
            data,
            timestamp: Date.now(),
            pageContext: {
                url: this.currentPageContext?.url,
                title: this.currentPageContext?.title
            }
        }).catch(error => {
            console.warn('Failed to notify service worker:', error);
        });
    }

    /**
     * Handle and report errors
     * @private
     */
    _notifyError(error, context) {
        const errorInfo = {
            message: error.message,
            stack: error.stack,
            context,
            timestamp: Date.now(),
            pageUrl: window.location.href
        };

        console.error('Engine Error:', errorInfo);

        // Notify callback
        if (this.onError) {
            this.onError(error, context);
        }

        // Notify service worker
        this._notifyServiceWorker('engine_error', errorInfo);
    }

    /**
     * Destroy engine and clean up resources
     */
    destroy() {
        console.log('Destroying DOM Capture Engine...');

        this.stop();

        // Destroy components
        if (this.mutationManager) {
            this.mutationManager.destroy();
            this.mutationManager = null;
        }

        if (this.snapshotManager) {
            this.snapshotManager.destroy();
            this.snapshotManager = null;
        }

        // Clear references
        this.domSerializer = null;
        this.messageBridge = null;
        this.onReady = null;
        this.onSnapshot = null;
        this.onMutation = null;
        this.onError = null;

        this.isInitialized = false;
        this.isRunning = false;

        console.log('DOM Capture Engine destroyed');
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DOMCaptureEngine;
} else if (typeof window !== 'undefined') {
    window.DOMCaptureEngine = DOMCaptureEngine;
}