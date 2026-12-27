/**
 * DOMtrack - Advanced Features Integration Module
 * Integration of advanced features and optimization with existing DevTools panel
 */

class AdvancedFeaturesIntegration {
    constructor(panelContext) {
        this.panel = panelContext;
        this.options = {
            enablePerformanceMonitoring: true,
            enableVirtualScrolling: true,
            enableWebWorkers: true,
            enableAdvancedFiltering: true,
            enableExport: true,
            optimizationLevel: 0 // 0-3: none, basic, aggressive, emergency
        };

        // AdvancedFeatures components
        this.performanceMonitor = null;
        this.virtualScrollManager = null;
        this.exportManager = null;
        this.advancedFilter = null;
        this.diffWorker = null;

        // Worker management
        this.workerQueue = [];
        this.activeWorkers = new Map();
        this.maxWorkers = 2;

        // Performance state
        this.performanceMetrics = new Map();
        this.optimizationHistory = [];

        this.initialize();
    }

    /**
     * Initialize AdvancedFeatures components
     */
    async initialize() {
        console.log('Initializing AdvancedFeatures integration...');

        try {
            await this.initializePerformanceMonitor();
            await this.initializeAdvancedFilter();
            await this.initializeExportManager();
            await this.initializeVirtualScrolling();
            await this.initializeWebWorkers();

            this.setupOptimizationHandlers();
            this.setupExportHandlers();
            this.setupPerformanceHandlers();

            console.log('AdvancedFeatures integration complete');

        } catch (error) {
            console.error('AdvancedFeatures initialization failed:', error);
            // Graceful degradation - panel should still work without AdvancedFeatures
        }
    }

    /**
     * Initialize performance monitoring
     */
    async initializePerformanceMonitor() {
        if (!this.options.enablePerformanceMonitoring || typeof PerformanceMonitor === 'undefined') {
            console.warn('Performance monitoring not available');
            return;
        }

        this.performanceMonitor = new PerformanceMonitor({
            enableProfiling: true,
            memoryThreshold: 50 * 1024 * 1024, // 50MB
            renderBudget: 16.67, // 60fps
            autoOptimize: true
        });

        // Listen for optimization events
        window.addEventListener('domtrack:optimization', (event) => {
            this.handleOptimizationEvent(event.detail);
        });

        console.log('Performance monitor initialized');
    }

    /**
     * Initialize advanced filtering engine
     */
    async initializeAdvancedFilter() {
        if (!this.options.enableAdvancedFiltering || typeof AdvancedFilterEngine === 'undefined') {
            console.warn('Advanced filtering not available');
            return;
        }

        this.advancedFilter = new AdvancedFilterEngine({
            enableRegex: true,
            enableXPath: true,
            enableCSSSelector: true,
            maxSearchHistory: 50,
            autoComplete: true
        });

        console.log('Advanced filter engine initialized');
    }

    /**
     * Initialize export manager
     */
    async initializeExportManager() {
        if (!this.options.enableExport || typeof ExportManager === 'undefined') {
            console.warn('Export manager not available');
            return;
        }

        this.exportManager = new ExportManager({
            formats: ['html', 'json', 'png'],
            compression: true,
            includeStyles: true,
            maxImageWidth: 1920,
            maxImageHeight: 1080
        });

        console.log('Export manager initialized');
    }

    /**
     * Initialize virtual scrolling for large DOM trees
     */
    async initializeVirtualScrolling() {
        if (!this.options.enableVirtualScrolling || typeof VirtualScrollManager === 'undefined') {
            console.warn('Virtual scrolling not available');
            return;
        }

        // Find diff viewer container
        const diffContainer = document.getElementById('diff-viewer');
        if (!diffContainer) {
            console.warn('Diff viewer container not found for virtual scrolling');
            return;
        }

        // Create virtual scroll container
        const scrollContainer = document.createElement('div');
        scrollContainer.className = 'virtual-scroll-wrapper';
        scrollContainer.style.cssText = `
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            overflow: hidden;
        `;

        diffContainer.appendChild(scrollContainer);

        this.virtualScrollManager = new VirtualScrollManager(scrollContainer, {
            itemHeight: 24,
            bufferSize: 10,
            maxVisibleItems: 200,
            enableEstimation: true,
            debounceScroll: 16
        });

        // Setup callbacks
        this.virtualScrollManager.setCallback('renderItem', (data) => {
            this.renderVirtualItem(data);
        });

        this.virtualScrollManager.setCallback('scroll', (data) => {
            this.handleVirtualScroll(data);
        });

        console.log('Virtual scrolling initialized');
    }

    /**
     * Initialize web workers for diff computation
     */
    async initializeWebWorkers() {
        if (!this.options.enableWebWorkers || typeof Worker === 'undefined') {
            console.warn('Web workers not available');
            return;
        }

        try {
            // Create worker pool
            for (let i = 0; i < this.maxWorkers; i++) {
                const worker = new Worker('lib/diff-worker.js');

                worker.onmessage = (e) => {
                    this.handleWorkerMessage(e.data, worker);
                };

                worker.onerror = (error) => {
                    console.error('Worker error:', error);
                };

                // Initialize worker
                const initPromise = new Promise((resolve, reject) => {
                    const initId = Date.now() + i;

                    worker.postMessage({
                        type: 'INIT',
                        id: initId,
                        data: {
                            scriptsPath: 'lib'
                        }
                    });

                    const timeout = setTimeout(() => {
                        reject(new Error('Worker initialization timeout'));
                    }, 5000);

                    const messageHandler = (e) => {
                        const { type, id } = e.data;

                        if (id === initId) {
                            clearTimeout(timeout);
                            worker.removeEventListener('message', messageHandler);

                            if (type === 'INIT_SUCCESS') {
                                resolve(worker);
                            } else {
                                reject(new Error(e.data.error || 'Worker initialization failed'));
                            }
                        }
                    };

                    worker.addEventListener('message', messageHandler);
                });

                const initializedWorker = await initPromise;
                this.activeWorkers.set(initializedWorker, { busy: false, id: i });
            }

            console.log(`Web worker pool initialized with ${this.maxWorkers} workers`);

        } catch (error) {
            console.error('Failed to initialize web workers:', error);
        }
    }

    /**
     * Setup optimization event handlers
     */
    setupOptimizationHandlers() {
        // Listen for performance degradation
        if (this.performanceMonitor) {
            setInterval(() => {
                const stats = this.performanceMonitor.getStats();
                this.checkPerformanceThresholds(stats);
            }, 5000);
        }
    }

    /**
     * Setup export handlers
     */
    setupExportHandlers() {
        if (!this.exportManager) return;

        // Add export buttons to toolbar if they don't exist
        const toolbar = document.querySelector('.toolbar');
        if (toolbar && !document.getElementById('export-options')) {
            const exportGroup = document.createElement('div');
            exportGroup.className = 'toolbar-group export-group';
            exportGroup.innerHTML = `
                <label>Export:</label>
                <select id="export-format" class="toolbar-select">
                    <option value="json">JSON</option>
                    <option value="html">HTML</option>
                    <option value="png">PNG</option>
                </select>
                <button id="export-snapshot" class="toolbar-button" title="Export Current Snapshot">
                    Export Snapshot
                </button>
                <button id="export-diff" class="toolbar-button" title="Export Current Diff">
                    Export Diff
                </button>
            `;

            toolbar.appendChild(exportGroup);

            // Setup event listeners
            document.getElementById('export-snapshot').addEventListener('click', () => {
                this.handleExportSnapshot();
            });

            document.getElementById('export-diff').addEventListener('click', () => {
                this.handleExportDiff();
            });
        }
    }

    /**
     * Setup performance monitoring handlers
     */
    setupPerformanceHandlers() {
        if (!this.performanceMonitor) return;

        // Add performance indicator to status bar
        const statusBar = document.querySelector('.status-bar');
        if (statusBar && !document.getElementById('performance-indicator')) {
            const perfIndicator = document.createElement('div');
            perfIndicator.id = 'performance-indicator';
            perfIndicator.className = 'status-item performance-indicator';
            perfIndicator.innerHTML = `
                <span class="perf-label">Performance:</span>
                <span class="perf-value" id="perf-status">Good</span>
                <span class="perf-details" id="perf-memory"></span>
            `;

            statusBar.appendChild(perfIndicator);

            // Update performance indicator periodically
            setInterval(() => {
                this.updatePerformanceIndicator();
            }, 2000);
        }
    }

    /**
     * Handle optimization events
     */
    handleOptimizationEvent(detail) {
        const { type, data, level } = detail;

        console.log(`Applying optimization: ${type}`, data);

        this.optimizationHistory.push({
            timestamp: Date.now(),
            type,
            data,
            level
        });

        // Apply specific optimizations
        switch (type) {
            case 'capture.reduceFrequency':
                this.applyCaptureOptimization(data);
                break;

            case 'diff.useWebWorker':
                this.options.enableWebWorkers = data.enabled;
                break;

            case 'render.enableVirtualScrolling':
                this.toggleVirtualScrolling(data.enabled);
                break;

            case 'render.reduceVisible':
                this.setMaxVisibleItems(data.maxVisible);
                break;
        }

        // Update optimization level
        this.options.optimizationLevel = level;
        this.updateOptimizationIndicator(level);
    }

    /**
     * Enhanced diff computation with AdvancedFeatures
     */
    async computeDiffEnhanced(beforeSnapshot, afterSnapshot, options = {}) {
        const computeOptions = {
            useAdvanced: true,
            includeMetrics: true,
            enableFiltering: true,
            ...options
        };

        // Use web worker if available and performance is degraded
        if (this.options.enableWebWorkers && this.activeWorkers.size > 0 && this.options.optimizationLevel >= 2) {
            return this.computeDiffWithWorker(beforeSnapshot, afterSnapshot, computeOptions);
        }

        // Use performance monitoring for local computation
        if (this.performanceMonitor) {
            return this.performanceMonitor.measureOperation('diff', async () => {
                return this.computeDiffLocal(beforeSnapshot, afterSnapshot, computeOptions);
            });
        }

        return this.computeDiffLocal(beforeSnapshot, afterSnapshot, computeOptions);
    }

    /**
     * Compute diff using web worker
     */
    async computeDiffWithWorker(beforeSnapshot, afterSnapshot, options) {
        const availableWorker = this.getAvailableWorker();

        if (!availableWorker) {
            console.warn('No available workers, falling back to local computation');
            return this.computeDiffLocal(beforeSnapshot, afterSnapshot, options);
        }

        return new Promise((resolve, reject) => {
            const taskId = Date.now() + Math.random();

            // Mark worker as busy
            this.activeWorkers.set(availableWorker, {
                ...this.activeWorkers.get(availableWorker),
                busy: true,
                taskId
            });

            // Set timeout for worker task
            const timeout = setTimeout(() => {
                this.releaseWorker(availableWorker);
                reject(new Error('Worker computation timeout'));
            }, 30000); // 30 second timeout

            // Handle worker response
            const messageHandler = (e) => {
                const { type, id, result, error, duration } = e.data;

                if (id === taskId) {
                    clearTimeout(timeout);
                    this.releaseWorker(availableWorker);

                    if (type === 'DIFF_COMPUTED') {
                        resolve({
                            result,
                            metrics: {
                                duration,
                                workerComputed: true
                            }
                        });
                    } else if (type === 'DIFF_ERROR') {
                        reject(new Error(error));
                    }
                }
            };

            availableWorker.addEventListener('message', messageHandler);

            // Send task to worker
            availableWorker.postMessage({
                type: 'COMPUTE_DIFF',
                id: taskId,
                data: {
                    beforeSnapshot,
                    afterSnapshot,
                    options,
                    useAdvanced: true,
                    includeMetrics: true
                }
            });
        });
    }

    /**
     * Compute diff locally with performance monitoring
     */
    async computeDiffLocal(beforeSnapshot, afterSnapshot, options) {
        // Use advanced differ if available
        if (typeof AdvancedDomDiffer !== 'undefined') {
            const differ = new AdvancedDomDiffer({
                algorithm: 'myers',
                enableLCS: true,
                maxDepth: options.maxDepth || 20,
                ...options
            });

            return differ.computeDiff(beforeSnapshot, afterSnapshot);
        }

        // Fallback to basic differ
        if (typeof DomDiffer !== 'undefined') {
            const differ = new DomDiffer(options);
            return differ.computeDiff(beforeSnapshot, afterSnapshot);
        }

        throw new Error('No diff engine available');
    }

    /**
     * Enhanced filtering with advanced filter engine
     */
    applyAdvancedFilters(changes, searchCriteria) {
        if (!this.advancedFilter || !changes) {
            return changes;
        }

        return this.advancedFilter.advancedSearch(changes, searchCriteria);
    }

    /**
     * Export functionality
     */
    async handleExportSnapshot() {
        if (!this.exportManager || !this.panel.panelState.snapshots.length) {
            this.panel.showNotification('No snapshots to export', 'warning');
            return;
        }

        const format = document.getElementById('export-format')?.value || 'json';
        const latestSnapshot = this.panel.panelState.snapshots[this.panel.panelState.snapshots.length - 1];

        try {
            const exportData = await this.exportManager.exportSnapshot(latestSnapshot, format);
            this.downloadFile(exportData);
            this.panel.showNotification(`Snapshot exported as ${format.toUpperCase()}`, 'success');

        } catch (error) {
            console.error('Export failed:', error);
            this.panel.showNotification('Export failed: ' + error.message, 'error');
        }
    }

    async handleExportDiff() {
        if (!this.exportManager || !this.panel.panelState.currentDiff) {
            this.panel.showNotification('No diff to export', 'warning');
            return;
        }

        const format = document.getElementById('export-format')?.value || 'html';
        const { selectedBefore, selectedAfter, currentDiff } = this.panel.panelState;

        if (!selectedBefore || !selectedAfter) {
            this.panel.showNotification('Both snapshots must be selected', 'warning');
            return;
        }

        try {
            const exportData = await this.exportManager.exportDiff(
                selectedBefore,
                selectedAfter,
                currentDiff,
                format
            );

            this.downloadFile(exportData);
            this.panel.showNotification(`Diff exported as ${format.toUpperCase()}`, 'success');

        } catch (error) {
            console.error('Diff export failed:', error);
            this.panel.showNotification('Export failed: ' + error.message, 'error');
        }
    }

    /**
     * Utility methods
     */
    getAvailableWorker() {
        for (const [worker, info] of this.activeWorkers) {
            if (!info.busy) {
                return worker;
            }
        }
        return null;
    }

    releaseWorker(worker) {
        if (this.activeWorkers.has(worker)) {
            this.activeWorkers.set(worker, {
                ...this.activeWorkers.get(worker),
                busy: false,
                taskId: null
            });
        }
    }

    handleWorkerMessage(data, worker) {
        // Worker message handling is done in the promise handlers
        // This is for general worker lifecycle management
        if (data.type === 'ERROR') {
            console.error('Worker error:', data.error);
        }
    }

    checkPerformanceThresholds(stats) {
        let issueCount = 0;

        Object.values(stats).forEach(stat => {
            if (stat.avg > 50) issueCount++; // 50ms threshold
            if (stat.trend === 'degrading') issueCount++;
        });

        if (issueCount > 2 && this.options.optimizationLevel < 2) {
            console.warn('Performance issues detected, escalating optimization');
            if (this.performanceMonitor) {
                this.performanceMonitor.escalateOptimization();
            }
        }
    }

    updatePerformanceIndicator() {
        if (!this.performanceMonitor) return;

        const stats = this.performanceMonitor.getStats();
        const memoryStats = this.performanceMonitor.getMemoryStats();

        const statusElement = document.getElementById('perf-status');
        const memoryElement = document.getElementById('perf-memory');

        if (statusElement) {
            let status = 'Good';
            let className = 'perf-good';

            if (this.options.optimizationLevel >= 2) {
                status = 'Poor';
                className = 'perf-poor';
            } else if (this.options.optimizationLevel >= 1) {
                status = 'Fair';
                className = 'perf-fair';
            }

            statusElement.textContent = status;
            statusElement.className = `perf-value ${className}`;
        }

        if (memoryElement && memoryStats.available) {
            memoryElement.textContent = `Memory: ${memoryStats.current.utilization}`;
        }
    }

    updateOptimizationIndicator(level) {
        const indicator = document.getElementById('perf-status');
        if (indicator) {
            indicator.dataset.optimizationLevel = level;
        }
    }

    renderVirtualItem(data) {
        const { element, item, index } = data;

        // Render diff change item in virtual scroll
        element.innerHTML = `
            <div class="diff-change-virtual" data-index="${index}">
                <div class="change-type-indicator ${item.type.toLowerCase()}"></div>
                <div class="change-path">${item.path || 'Unknown'}</div>
                <div class="change-summary">${item.type}: ${this.getChangeSummary(item)}</div>
            </div>
        `;
    }

    getChangeSummary(change) {
        switch (change.type) {
            case 'ADDED':
                return `Added element`;
            case 'REMOVED':
                return `Removed element`;
            case 'MODIFIED':
                return `Modified ${Object.keys(change.attributes || {}).length} attributes`;
            case 'MOVED':
                return `Moved element`;
            default:
                return 'Changed';
        }
    }

    handleVirtualScroll(data) {
        // Handle virtual scroll events
        if (this.performanceMonitor) {
            this.performanceMonitor.recordMetric('virtual-scroll', Date.now());
        }
    }

    toggleVirtualScrolling(enabled) {
        if (this.virtualScrollManager) {
            // Implementation would depend on virtual scroll manager API
            console.log(`Virtual scrolling ${enabled ? 'enabled' : 'disabled'}`);
        }
    }

    setMaxVisibleItems(maxVisible) {
        if (this.virtualScrollManager) {
            // Update virtual scroll options
            this.virtualScrollManager.options.maxVisibleItems = maxVisible;
        }
    }

    applyCaptureOptimization(data) {
        // Communicate optimization to content script
        if (this.panel.messageBridge) {
            this.panel.messageBridge.sendMessage('OPTIMIZE_CAPTURE', data);
        }
    }

    downloadFile(exportData) {
        const { data, filename, mimeType } = exportData;

        const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.style.display = 'none';

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);
    }

    /**
     * Get advanced features metrics
     */
    getMetrics() {
        return {
            performance: this.performanceMonitor ? this.performanceMonitor.getStats() : null,
            workers: {
                active: this.activeWorkers.size,
                available: Array.from(this.activeWorkers.values()).filter(w => !w.busy).length
            },
            virtualScroll: this.virtualScrollManager ? this.virtualScrollManager.getMetrics() : null,
            filtering: this.advancedFilter ? this.advancedFilter.getStats() : null,
            optimization: {
                level: this.options.optimizationLevel,
                history: this.optimizationHistory.slice(-10)
            }
        };
    }

    /**
     * Destroy advanced features integration
     */
    destroy() {
        // Terminate workers
        this.activeWorkers.forEach((info, worker) => {
            worker.postMessage({ type: 'TERMINATE', id: Date.now() });
            worker.terminate();
        });
        this.activeWorkers.clear();

        // Destroy components
        if (this.performanceMonitor) {
            this.performanceMonitor.destroy();
        }

        if (this.virtualScrollManager) {
            this.virtualScrollManager.destroy();
        }

        if (this.exportManager) {
            this.exportManager.destroy();
        }

        if (this.advancedFilter) {
            this.advancedFilter.destroy();
        }

        // Clear data
        this.optimizationHistory.length = 0;
        this.performanceMetrics.clear();
    }
}

// Export for use in panel
if (typeof window !== 'undefined') {
    window.AdvancedFeaturesIntegration = AdvancedFeaturesIntegration;
}