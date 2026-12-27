/**
 * DOMtrack - Intelligent Snapshot Manager
 * Manages DOM snapshots with automatic triggers and performance optimization
 */

class SnapshotManager {
    constructor(options = {}) {
        this.options = {
            maxSnapshots: 100,
            autoSnapshot: true,
            snapshotInterval: 30000, // 30 seconds
            interactionDelay: 500, // Delay after interaction before snapshot
            significantChangeThreshold: 0.1, // 10% of DOM must change
            performanceMode: 'balanced',
            compression: true,
            storageType: 'memory', // 'memory' | 'indexeddb' | 'chrome-storage'
            ...options
        };

        this.snapshots = new Map();
        this.currentSnapshot = null;
        this.snapshotCounter = 0;
        this.isCapturing = false;
        this.pendingInteractions = new Set();

        // Dependencies - will be injected
        this.domSerializer = null;
        this.mutationManager = null;

        // Timers and intervals
        this.autoSnapshotTimer = null;
        this.interactionTimer = null;

        // Performance tracking
        this.stats = {
            totalSnapshots: 0,
            averageCaptureTime: 0,
            averageSnapshotSize: 0,
            lastCaptureTime: 0,
            compressionRatio: 1.0
        };

        // Event callbacks
        this.onSnapshot = null;
        this.onError = null;
        this.onPerformanceWarning = null;

        this._setupAutomaticCapture();
    }

    /**
     * Initialize with dependencies
     * @param {DOMSerializer} domSerializer
     * @param {MutationObserverManager} mutationManager
     */
    initialize(domSerializer, mutationManager) {
        this.domSerializer = domSerializer;
        this.mutationManager = mutationManager;

        // Set up mutation and interaction callbacks
        if (this.mutationManager) {
            this.mutationManager.setMutationCallback(
                (mutationBatch) => this._handleMutationBatch(mutationBatch)
            );

            this.mutationManager.setInteractionCallback(
                (interaction) => this._handleUserInteraction(interaction)
            );
        }

        console.log('SnapshotManager initialized with dependencies');
        return this;
    }

    /**
     * Start automatic snapshot capture
     */
    start() {
        if (!this.domSerializer) {
            throw new Error('SnapshotManager not initialized with dependencies');
        }

        // Take initial snapshot
        this.captureSnapshot('initial')
            .then(snapshot => {
                console.log('Initial snapshot captured:', snapshot.id);
            })
            .catch(error => {
                console.error('Failed to capture initial snapshot:', error);
            });

        // Start automatic interval snapshots
        if (this.options.autoSnapshot) {
            this._startAutoSnapshots();
        }

        console.log('SnapshotManager started');
        return this;
    }

    /**
     * Stop all snapshot capture
     */
    stop() {
        this._stopAutoSnapshots();
        this._clearPendingTimers();

        console.log('SnapshotManager stopped');
        return this;
    }

    /**
     * Capture DOM snapshot with specified trigger
     * @param {string} trigger - Trigger type ('manual', 'auto', 'mutation', 'interaction')
     * @param {Object} metadata - Additional metadata
     * @returns {Promise<Object>} Snapshot object
     */
    async captureSnapshot(trigger = 'manual', metadata = {}) {
        if (this.isCapturing) {
            console.warn('Snapshot capture already in progress');
            return null;
        }

        this.isCapturing = true;
        const startTime = performance.now();
        const snapshotId = `snapshot_${++this.snapshotCounter}_${Date.now()}`;

        try {
            console.log(`Capturing snapshot: ${snapshotId} (trigger: ${trigger})`);

            // Serialize DOM
            const serializedDOM = await this._serializeWithPerformanceMonitoring();

            if (!serializedDOM) {
                throw new Error('DOM serialization failed');
            }

            const captureTime = performance.now() - startTime;

            // Create snapshot object
            const snapshot = {
                id: snapshotId,
                timestamp: Date.now(),
                trigger,
                url: window.location.href,
                title: document.title,
                dom: serializedDOM,
                metadata: {
                    captureTime,
                    nodeCount: serializedDOM.metadata?.nodeCount || 0,
                    viewport: {
                        width: window.innerWidth,
                        height: window.innerHeight,
                        scrollX: window.scrollX,
                        scrollY: window.scrollY
                    },
                    userAgent: navigator.userAgent,
                    ...metadata
                }
            };

            // Apply compression if enabled
            if (this.options.compression) {
                snapshot.compressed = await this._compressSnapshot(snapshot);
                if (snapshot.compressed) {
                    const originalSize = JSON.stringify(snapshot.dom).length;
                    const compressedSize = snapshot.compressed.length;
                    snapshot.compressionRatio = compressedSize / originalSize;

                    // Update stats
                    this.stats.compressionRatio =
                        (this.stats.compressionRatio + snapshot.compressionRatio) / 2;
                }
            }

            // Store snapshot
            await this._storeSnapshot(snapshot);

            // Update current snapshot reference
            this.currentSnapshot = snapshot;

            // Update statistics
            this._updateStats(snapshot, captureTime);

            // Cleanup old snapshots if needed
            await this._cleanupOldSnapshots();

            // Trigger callback
            if (this.onSnapshot) {
                this.onSnapshot(snapshot);
            }

            console.log(
                `Snapshot ${snapshotId} captured in ${captureTime.toFixed(2)}ms ` +
                `(${snapshot.metadata.nodeCount} nodes)`
            );

            return snapshot;

        } catch (error) {
            console.error(`Failed to capture snapshot ${snapshotId}:`, error);

            if (this.onError) {
                this.onError(error, { snapshotId, trigger });
            }

            throw error;

        } finally {
            this.isCapturing = false;
        }
    }

    /**
     * Get snapshot by ID
     * @param {string} snapshotId
     * @returns {Promise<Object|null>}
     */
    async getSnapshot(snapshotId) {
        if (this.options.storageType === 'memory') {
            return this.snapshots.get(snapshotId) || null;
        } else {
            return await this._loadSnapshotFromStorage(snapshotId);
        }
    }

    /**
     * Get all snapshots with optional filtering
     * @param {Object} filter - Filter criteria
     * @returns {Promise<Array>}
     */
    async getAllSnapshots(filter = {}) {
        let snapshots;

        if (this.options.storageType === 'memory') {
            snapshots = Array.from(this.snapshots.values());
        } else {
            snapshots = await this._loadAllSnapshotsFromStorage();
        }

        // Apply filters
        return this._filterSnapshots(snapshots, filter);
    }

    /**
     * Delete snapshot by ID
     * @param {string} snapshotId
     */
    async deleteSnapshot(snapshotId) {
        if (this.options.storageType === 'memory') {
            return this.snapshots.delete(snapshotId);
        } else {
            return await this._deleteSnapshotFromStorage(snapshotId);
        }
    }

    /**
     * Clear all snapshots
     */
    async clearSnapshots() {
        if (this.options.storageType === 'memory') {
            this.snapshots.clear();
        } else {
            await this._clearStorageSnapshots();
        }

        this.currentSnapshot = null;
        this.snapshotCounter = 0;

        console.log('All snapshots cleared');
    }

    /**
     * Get manager statistics
     */
    getStats() {
        return {
            ...this.stats,
            totalStored: this.snapshots.size,
            isCapturing: this.isCapturing,
            currentSnapshot: this.currentSnapshot?.id || null,
            storageType: this.options.storageType
        };
    }

    /**
     * Set snapshot callback
     * @param {Function} callback
     */
    setSnapshotCallback(callback) {
        this.onSnapshot = callback;
    }

    /**
     * Set error callback
     * @param {Function} callback
     */
    setErrorCallback(callback) {
        this.onError = callback;
    }

    /**
     * Handle mutation batch from MutationObserverManager
     * @private
     */
    _handleMutationBatch(mutationBatch) {
        if (!this.options.autoSnapshot) {
            return;
        }

        // Calculate significance of changes
        const significance = this._calculateMutationSignificance(mutationBatch);

        console.log(`Mutation batch significance: ${significance.toFixed(3)}`);

        // Trigger snapshot if changes are significant
        if (significance >= this.options.significantChangeThreshold) {
            console.log('Significant DOM changes detected, scheduling snapshot');

            // Debounce multiple rapid changes
            clearTimeout(this.interactionTimer);
            this.interactionTimer = setTimeout(() => {
                this.captureSnapshot('mutation', {
                    mutationBatch: {
                        id: mutationBatch.id,
                        totalMutations: mutationBatch.totalMutations,
                        sources: mutationBatch.sources,
                        significance
                    }
                });
            }, this.options.interactionDelay);
        }
    }

    /**
     * Handle user interaction from MutationObserverManager
     * @private
     */
    _handleUserInteraction(interaction) {
        if (!this.options.autoSnapshot) {
            return;
        }

        // Add to pending interactions
        this.pendingInteractions.add(interaction);

        // Schedule snapshot after interaction delay
        clearTimeout(this.interactionTimer);
        this.interactionTimer = setTimeout(() => {
            const interactions = Array.from(this.pendingInteractions);
            this.pendingInteractions.clear();

            console.log(`Capturing snapshot after ${interactions.length} user interactions`);

            this.captureSnapshot('interaction', {
                interactions,
                lastInteraction: interactions[interactions.length - 1]
            });
        }, this.options.interactionDelay);
    }

    /**
     * Calculate significance of mutations
     * @private
     */
    _calculateMutationSignificance(mutationBatch) {
        if (!this.currentSnapshot) {
            return 1.0; // First snapshot after initial
        }

        const totalMutations = mutationBatch.totalMutations;
        const currentNodeCount = this.currentSnapshot.metadata?.nodeCount || 1000;

        // Simple heuristic: mutations as percentage of total nodes
        let significance = totalMutations / currentNodeCount;

        // Weight different types of mutations
        mutationBatch.mutations.forEach(batch => {
            batch.mutations.forEach(mutation => {
                switch (mutation.type) {
                    case 'childList':
                        if (mutation.addedNodes.length > 0) {
                            significance += 0.1; // Adding nodes is significant
                        }
                        if (mutation.removedNodes.length > 0) {
                            significance += 0.1; // Removing nodes is significant
                        }
                        break;
                    case 'attributes':
                        significance += 0.02; // Attribute changes are less significant
                        break;
                    case 'characterData':
                        significance += 0.01; // Text changes are least significant
                        break;
                }
            });
        });

        return Math.min(significance, 1.0);
    }

    /**
     * Setup automatic capture features
     * @private
     */
    _setupAutomaticCapture() {
        // Handle page visibility changes
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && this.options.autoSnapshot) {
                console.log('Page became visible, checking for snapshot');
                setTimeout(() => {
                    this.captureSnapshot('visibility', {
                        reason: 'page_visible'
                    });
                }, 1000);
            }
        });

        // Handle page unload
        window.addEventListener('beforeunload', () => {
            if (this.options.autoSnapshot && this.currentSnapshot) {
                console.log('Page unloading, capturing final snapshot');
                try {
                    this.captureSnapshot('unload', {
                        reason: 'page_unload'
                    });
                } catch (error) {
                    console.error('Failed to capture unload snapshot:', error);
                }
            }
        });
    }

    /**
     * Start automatic interval snapshots
     * @private
     */
    _startAutoSnapshots() {
        if (this.autoSnapshotTimer) {
            return;
        }

        this.autoSnapshotTimer = setInterval(() => {
            console.log('Auto-snapshot interval triggered');
            this.captureSnapshot('auto', {
                reason: 'interval',
                interval: this.options.snapshotInterval
            });
        }, this.options.snapshotInterval);

        console.log(`Auto-snapshots started (interval: ${this.options.snapshotInterval}ms)`);
    }

    /**
     * Stop automatic interval snapshots
     * @private
     */
    _stopAutoSnapshots() {
        if (this.autoSnapshotTimer) {
            clearInterval(this.autoSnapshotTimer);
            this.autoSnapshotTimer = null;
            console.log('Auto-snapshots stopped');
        }
    }

    /**
     * Clear pending timers
     * @private
     */
    _clearPendingTimers() {
        clearTimeout(this.interactionTimer);
        this.interactionTimer = null;
    }

    /**
     * Serialize DOM with performance monitoring
     * @private
     */
    async _serializeWithPerformanceMonitoring() {
        const startTime = performance.now();

        try {
            const serialized = this.domSerializer.serialize(document.documentElement);
            const serializationTime = performance.now() - startTime;

            // Warn if serialization is slow
            if (serializationTime > 100) {
                console.warn(`Slow DOM serialization: ${serializationTime.toFixed(2)}ms`);

                if (this.onPerformanceWarning) {
                    this.onPerformanceWarning({
                        type: 'slow_serialization',
                        time: serializationTime,
                        threshold: 100
                    });
                }
            }

            return serialized;

        } catch (error) {
            console.error('DOM serialization failed:', error);
            throw error;
        }
    }

    /**
     * Compress snapshot data
     * @private
     */
    async _compressSnapshot(snapshot) {
        try {
            // Simple JSON compression (in real implementation, use actual compression library)
            const jsonString = JSON.stringify(snapshot.dom);

            // Placeholder for actual compression
            // In real implementation, use libraries like pako, lz-string, etc.
            return btoa(jsonString); // Base64 encoding as placeholder

        } catch (error) {
            console.warn('Snapshot compression failed:', error);
            return null;
        }
    }

    /**
     * Store snapshot based on storage type
     * @private
     */
    async _storeSnapshot(snapshot) {
        switch (this.options.storageType) {
            case 'memory':
                this.snapshots.set(snapshot.id, snapshot);
                break;

            case 'indexeddb':
                await this._storeInIndexedDB(snapshot);
                break;

            case 'chrome-storage':
                await this._storeInChromeStorage(snapshot);
                break;

            default:
                throw new Error(`Unknown storage type: ${this.options.storageType}`);
        }
    }

    /**
     * Store snapshot in IndexedDB (placeholder implementation)
     * @private
     */
    async _storeInIndexedDB(snapshot) {
        // Placeholder for IndexedDB implementation
        console.log('Storing in IndexedDB:', snapshot.id);
        return Promise.resolve();
    }

    /**
     * Store snapshot in Chrome Storage (placeholder implementation)
     * @private
     */
    async _storeInChromeStorage(snapshot) {
        // Placeholder for Chrome Storage implementation
        console.log('Storing in Chrome Storage:', snapshot.id);
        return Promise.resolve();
    }

    /**
     * Update statistics
     * @private
     */
    _updateStats(snapshot, captureTime) {
        this.stats.totalSnapshots++;
        this.stats.lastCaptureTime = captureTime;

        // Update averages
        this.stats.averageCaptureTime =
            (this.stats.averageCaptureTime * (this.stats.totalSnapshots - 1) + captureTime) /
            this.stats.totalSnapshots;

        const snapshotSize = JSON.stringify(snapshot.dom).length;
        this.stats.averageSnapshotSize =
            (this.stats.averageSnapshotSize * (this.stats.totalSnapshots - 1) + snapshotSize) /
            this.stats.totalSnapshots;
    }

    /**
     * Cleanup old snapshots to maintain size limits
     * @private
     */
    async _cleanupOldSnapshots() {
        if (this.snapshots.size <= this.options.maxSnapshots) {
            return;
        }

        const sortedSnapshots = Array.from(this.snapshots.entries())
            .sort((a, b) => a[1].timestamp - b[1].timestamp);

        const toRemove = sortedSnapshots.slice(0, sortedSnapshots.length - this.options.maxSnapshots);

        for (const [id] of toRemove) {
            await this.deleteSnapshot(id);
        }

        console.log(`Cleaned up ${toRemove.length} old snapshots`);
    }

    /**
     * Filter snapshots based on criteria
     * @private
     */
    _filterSnapshots(snapshots, filter) {
        return snapshots.filter(snapshot => {
            if (filter.trigger && snapshot.trigger !== filter.trigger) {
                return false;
            }

            if (filter.minTimestamp && snapshot.timestamp < filter.minTimestamp) {
                return false;
            }

            if (filter.maxTimestamp && snapshot.timestamp > filter.maxTimestamp) {
                return false;
            }

            if (filter.url && snapshot.url !== filter.url) {
                return false;
            }

            return true;
        });
    }

    /**
     * Destroy manager and clean up resources
     */
    destroy() {
        this.stop();
        this.clearSnapshots();

        this.onSnapshot = null;
        this.onError = null;
        this.onPerformanceWarning = null;
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SnapshotManager;
} else if (typeof window !== 'undefined') {
    window.SnapshotManager = SnapshotManager;
}