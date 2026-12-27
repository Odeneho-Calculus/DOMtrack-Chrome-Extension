/**
 * DOMtrack - Diff Computation Web Worker
 * Phase 5: High-performance diff computation in background thread
 */

// Import required modules (will need to be loaded via importScripts in actual worker)
let DomDiffer, AdvancedDomDiffer;

/**
 * Web Worker message handler
 */
self.addEventListener('message', function (e) {
    const { type, data, id } = e.data;

    try {
        switch (type) {
            case 'INIT':
                handleInit(data, id);
                break;

            case 'COMPUTE_DIFF':
                handleComputeDiff(data, id);
                break;

            case 'BATCH_DIFF':
                handleBatchDiff(data, id);
                break;

            case 'TERMINATE':
                handleTerminate(data, id);
                break;

            default:
                postMessage({
                    type: 'ERROR',
                    id,
                    error: `Unknown message type: ${type}`
                });
        }
    } catch (error) {
        postMessage({
            type: 'ERROR',
            id,
            error: error.message,
            stack: error.stack
        });
    }
});

/**
 * Initialize worker with required modules
 */
function handleInit(data, id) {
    const { scriptsPath } = data;

    try {
        // Import required scripts
        if (typeof importScripts !== 'undefined') {
            importScripts(
                `${scriptsPath}/dom-differ.js`,
                `${scriptsPath}/advanced-dom-differ.js`
            );
        }

        // Initialize differ instances
        if (typeof DomDiffer !== 'undefined') {
            // Classes should be available from imported scripts
            postMessage({
                type: 'INIT_SUCCESS',
                id,
                capabilities: {
                    basicDiff: true,
                    advancedDiff: typeof AdvancedDomDiffer !== 'undefined',
                    batchProcessing: true,
                    performanceMetrics: true
                }
            });
        } else {
            throw new Error('Required diff modules not available');
        }

    } catch (error) {
        postMessage({
            type: 'INIT_ERROR',
            id,
            error: error.message
        });
    }
}

/**
 * Compute diff between two DOM snapshots
 */
function handleComputeDiff(data, id) {
    const {
        beforeSnapshot,
        afterSnapshot,
        options = {},
        useAdvanced = true,
        includeMetrics = false
    } = data;

    const startTime = performance.now();

    try {
        let differ, result;

        if (useAdvanced && typeof AdvancedDomDiffer !== 'undefined') {
            // Use advanced differ with optimization
            differ = new AdvancedDomDiffer({
                algorithm: 'myers',
                enableLCS: true,
                maxDepth: options.maxDepth || 20,
                threshold: options.threshold || 1000,
                enableFiltering: options.enableFiltering !== false,
                ...options
            });
        } else {
            // Fallback to basic differ
            differ = new DomDiffer({
                maxDepth: options.maxDepth || 10,
                ignoreWhitespace: options.ignoreWhitespace !== false,
                ...options
            });
        }

        // Compute the diff
        result = differ.computeDiff(beforeSnapshot, afterSnapshot);

        const endTime = performance.now();
        const duration = endTime - startTime;

        // Add performance metrics if requested
        if (includeMetrics) {
            result.metrics = {
                computationTime: duration,
                workerThread: true,
                algorithm: useAdvanced ? 'advanced' : 'basic',
                beforeNodes: countNodes(beforeSnapshot),
                afterNodes: countNodes(afterSnapshot),
                changeCount: result.changes ? result.changes.length : 0
            };
        }

        postMessage({
            type: 'DIFF_COMPUTED',
            id,
            result,
            duration
        });

    } catch (error) {
        postMessage({
            type: 'DIFF_ERROR',
            id,
            error: error.message,
            duration: performance.now() - startTime
        });
    }
}

/**
 * Process multiple diffs in batch
 */
function handleBatchDiff(data, id) {
    const {
        snapshots,
        options = {},
        maxConcurrency = 2,
        includeMetrics = false
    } = data;

    const startTime = performance.now();
    const results = [];
    const errors = [];

    try {
        // Process snapshots in batches
        const batches = createBatches(snapshots, maxConcurrency);
        let processedCount = 0;

        for (const batch of batches) {
            const batchPromises = batch.map(async (snapshotPair, index) => {
                try {
                    const batchStartTime = performance.now();

                    // Create differ for this computation
                    const differ = new (typeof AdvancedDomDiffer !== 'undefined' ? AdvancedDomDiffer : DomDiffer)({
                        maxDepth: options.maxDepth || 15,
                        enableFiltering: options.enableFiltering !== false,
                        ...options
                    });

                    const result = differ.computeDiff(snapshotPair.before, snapshotPair.after);

                    const batchDuration = performance.now() - batchStartTime;

                    results[snapshotPair.index] = {
                        ...result,
                        index: snapshotPair.index,
                        duration: batchDuration
                    };

                    processedCount++;

                    // Send progress update
                    postMessage({
                        type: 'BATCH_PROGRESS',
                        id,
                        progress: {
                            completed: processedCount,
                            total: snapshots.length,
                            percentage: Math.round((processedCount / snapshots.length) * 100)
                        }
                    });

                } catch (error) {
                    errors.push({
                        index: snapshotPair.index,
                        error: error.message
                    });
                }
            });

            // Wait for current batch to complete
            await Promise.all(batchPromises);
        }

        const totalDuration = performance.now() - startTime;

        postMessage({
            type: 'BATCH_COMPLETED',
            id,
            results: results.filter(r => r), // Remove empty slots
            errors,
            metrics: includeMetrics ? {
                totalDuration,
                averageDuration: totalDuration / snapshots.length,
                successCount: results.filter(r => r).length,
                errorCount: errors.length
            } : null
        });

    } catch (error) {
        postMessage({
            type: 'BATCH_ERROR',
            id,
            error: error.message,
            duration: performance.now() - startTime
        });
    }
}

/**
 * Handle worker termination
 */
function handleTerminate(data, id) {
    postMessage({
        type: 'TERMINATED',
        id
    });

    // Clean up resources
    if (typeof close === 'function') {
        close();
    }
}

/**
 * Utility functions
 */

/**
 * Count nodes in a DOM tree
 */
function countNodes(node, count = 0) {
    if (!node) return count;

    count++;
    if (node.children && Array.isArray(node.children)) {
        for (const child of node.children) {
            count = countNodes(child, count);
        }
    }

    return count;
}

/**
 * Create batches for parallel processing
 */
function createBatches(snapshots, batchSize) {
    const batches = [];

    for (let i = 0; i < snapshots.length; i += batchSize) {
        const batch = snapshots.slice(i, i + batchSize).map((pair, batchIndex) => ({
            ...pair,
            index: i + batchIndex
        }));
        batches.push(batch);
    }

    return batches;
}

/**
 * Error handling for async operations
 */
function handleAsyncError(error, context) {
    return {
        error: error.message,
        stack: error.stack,
        context,
        timestamp: Date.now()
    };
}

/**
 * Memory usage monitoring
 */
function getMemoryUsage() {
    if (typeof performance !== 'undefined' && performance.memory) {
        return {
            used: performance.memory.usedJSHeapSize,
            total: performance.memory.totalJSHeapSize,
            limit: performance.memory.jsHeapSizeLimit
        };
    }
    return null;
}

/**
 * Performance monitoring
 */
function measurePerformance(operation, fn) {
    const startTime = performance.now();
    const startMemory = getMemoryUsage();

    try {
        const result = fn();

        const endTime = performance.now();
        const endMemory = getMemoryUsage();

        const metrics = {
            operation,
            duration: endTime - startTime,
            memory: startMemory && endMemory ? {
                start: startMemory.used,
                end: endMemory.used,
                delta: endMemory.used - startMemory.used
            } : null
        };

        return { result, metrics };

    } catch (error) {
        const endTime = performance.now();

        return {
            error: error.message,
            metrics: {
                operation,
                duration: endTime - startTime,
                failed: true
            }
        };
    }
}

// Polyfill for older browsers
if (typeof performance === 'undefined') {
    self.performance = {
        now: function () {
            return Date.now();
        },
        memory: null
    };
}

/**
 * DomDiffer and AdvancedDomDiffer class stubs for when scripts aren't loaded
 * These will be replaced by the actual classes when scripts are imported
 */
if (typeof DomDiffer === 'undefined') {
    self.DomDiffer = class DomDiffer {
        constructor(options = {}) {
            this.options = options;
        }

        computeDiff(before, after) {
            throw new Error('DomDiffer not properly loaded');
        }
    };
}

if (typeof AdvancedDomDiffer === 'undefined') {
    self.AdvancedDomDiffer = class AdvancedDomDiffer {
        constructor(options = {}) {
            this.options = options;
        }

        computeDiff(before, after) {
            throw new Error('AdvancedDomDiffer not properly loaded');
        }
    };
}