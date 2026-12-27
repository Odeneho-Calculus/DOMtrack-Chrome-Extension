/**
 * DOMtrack - Integrated Diff Engine (Phase 3)
 * Combines advanced diffing algorithms with framework-aware detection
 * Orchestrates the complete diff computation pipeline
 */

class DiffEngine {
    constructor(options = {}) {
        this.options = {
            // Core engine options
            enableFrameworkDetection: true,
            enableAdvancedDiff: true,
            cacheResults: true,
            maxCacheSize: 100,

            // Performance options
            enableParallelProcessing: false, // Future: Web Workers
            batchSize: 1000,
            timeoutMs: 30000, // 30 second timeout

            // Diff algorithm options
            useMyersAlgorithm: true,
            enableLCSOptimization: true,
            earlyExitThreshold: 0.8,

            // Framework options
            frameworkAware: true,
            detectAllFrameworks: true,

            ...options
        };

        // Core components
        this.advancedDiffer = null;
        this.frameworkDetector = null;
        this.legacyDiffer = null; // Fallback

        // State management
        this.isInitialized = false;
        this.currentFrameworkContext = null;
        this.diffCache = new Map();

        // Performance tracking
        this.stats = {
            totalDiffs: 0,
            averageDiffTime: 0,
            cacheHits: 0,
            frameworkDiffs: 0,
            legacyFallbacks: 0,
            largestDiff: 0,
            lastDiffTime: 0
        };

        // Error handling
        this.errorHandler = null;
        this.onProgress = null;
    }

    /**
     * Initialize the diff engine with dependencies
     * @param {Object} dependencies - Required dependencies
     * @returns {Promise<boolean>}
     */
    async initialize(dependencies = {}) {
        if (this.isInitialized) {
            console.warn('DiffEngine already initialized');
            return true;
        }

        try {
            console.log('Initializing Diff Engine...');
            const initStart = performance.now();

            // Initialize Advanced DOM Differ
            if (typeof AdvancedDOMDiffer !== 'undefined') {
                this.advancedDiffer = new AdvancedDOMDiffer({
                    enableLCS: this.options.enableLCSOptimization,
                    earlyExit: this.options.earlyExitThreshold > 0,
                    changeThreshold: this.options.earlyExitThreshold,
                    frameworkAware: this.options.frameworkAware,
                    enableCache: this.options.cacheResults
                });
                console.log('Advanced DOM Differ initialized');
            } else {
                console.warn('AdvancedDOMDiffer not available');
            }

            // Initialize Framework Detector
            if (this.options.enableFrameworkDetection && typeof FrameworkDetector !== 'undefined') {
                this.frameworkDetector = new FrameworkDetector({
                    detectReact: this.options.detectAllFrameworks,
                    detectVue: this.options.detectAllFrameworks,
                    detectAngular: this.options.detectAllFrameworks,
                    cacheResults: this.options.cacheResults
                });
                console.log('Framework Detector initialized');
            }

            // Initialize legacy fallback if needed
            if (typeof DOMDiffer !== 'undefined') {
                this.legacyDiffer = new DOMDiffer();
                console.log('Legacy DOM Differ initialized as fallback');
            }

            // Perform initial framework detection
            if (this.frameworkDetector) {
                await this._performInitialFrameworkDetection();
            }

            this.isInitialized = true;
            const initTime = performance.now() - initStart;

            console.log(`Diff Engine initialized in ${initTime.toFixed(2)}ms`);
            return true;

        } catch (error) {
            console.error('Failed to initialize Diff Engine:', error);
            this._handleError(error, 'initialization');
            return false;
        }
    }

    /**
     * Compute diff between two DOM snapshots
     * @param {Object} oldSnapshot - Previous snapshot
     * @param {Object} newSnapshot - Current snapshot
     * @param {Object} options - Diff options
     * @returns {Promise<Object>} Diff result
     */
    async computeDiff(oldSnapshot, newSnapshot, options = {}) {
        if (!this.isInitialized) {
            throw new Error('DiffEngine not initialized');
        }

        const diffId = this._generateDiffId(oldSnapshot, newSnapshot);
        const mergedOptions = { ...this.options, ...options };

        // Check cache first
        if (this.options.cacheResults && this.diffCache.has(diffId)) {
            this.stats.cacheHits++;
            console.log('Diff result served from cache:', diffId);
            return this.diffCache.get(diffId);
        }

        const diffStart = performance.now();
        let result = null;

        try {
            console.log(`Computing diff ${diffId}...`);

            // Validate snapshots
            this._validateSnapshots(oldSnapshot, newSnapshot);

            // Update framework context if needed
            await this._updateFrameworkContext(oldSnapshot, newSnapshot);

            // Choose diff algorithm
            const algorithm = this._selectDiffAlgorithm(oldSnapshot, newSnapshot, mergedOptions);

            // Compute diff based on selected algorithm
            result = await this._computeDiffWithAlgorithm(
                algorithm,
                oldSnapshot,
                newSnapshot,
                mergedOptions
            );

            // Post-process result
            result = await this._postProcessDiffResult(result, oldSnapshot, newSnapshot);

            // Cache result
            if (this.options.cacheResults) {
                this._cacheResult(diffId, result);
            }

            // Update statistics
            const diffTime = performance.now() - diffStart;
            this._updateDiffStats(result, diffTime);

            console.log(
                `Diff ${diffId} completed in ${diffTime.toFixed(2)}ms ` +
                `(${result.changes?.length || 0} changes, ${algorithm} algorithm)`
            );

            return result;

        } catch (error) {
            const diffTime = performance.now() - diffStart;
            console.error(`Diff ${diffId} failed after ${diffTime.toFixed(2)}ms:`, error);

            this._handleError(error, 'diff_computation', { diffId, diffTime });

            // Return error result
            return this._createErrorDiffResult(error, oldSnapshot, newSnapshot);
        }
    }

    /**
     * Compute diff with specific algorithm
     * @private
     */
    async _computeDiffWithAlgorithm(algorithm, oldSnapshot, newSnapshot, options) {
        switch (algorithm) {
            case 'advanced':
                if (!this.advancedDiffer) {
                    throw new Error('Advanced differ not available');
                }

                // Enhanced options for advanced algorithm
                const advancedOptions = {
                    ...options,
                    frameworkContext: this.currentFrameworkContext
                };

                return this.advancedDiffer.diff(oldSnapshot, newSnapshot, advancedOptions);

            case 'legacy':
                if (!this.legacyDiffer) {
                    throw new Error('Legacy differ not available');
                }

                this.stats.legacyFallbacks++;
                return this.legacyDiffer.diff(oldSnapshot, newSnapshot, options);

            case 'hybrid':
                // Use both algorithms and compare results
                return await this._computeHybridDiff(oldSnapshot, newSnapshot, options);

            default:
                throw new Error(`Unknown algorithm: ${algorithm}`);
        }
    }

    /**
     * Select optimal diff algorithm based on snapshot characteristics
     * @private
     */
    _selectDiffAlgorithm(oldSnapshot, newSnapshot, options) {
        // Force specific algorithm if requested
        if (options.forceAlgorithm) {
            return options.forceAlgorithm;
        }

        const oldSize = oldSnapshot.metadata?.nodeCount || 0;
        const newSize = newSnapshot.metadata?.nodeCount || 0;
        const maxSize = Math.max(oldSize, newSize);

        // Use advanced algorithm for complex scenarios
        if (this.advancedDiffer && (
            maxSize > 1000 || // Large DOM trees
            this.currentFrameworkContext?.detected || // Framework present
            options.enableAdvancedDiff !== false
        )) {
            return 'advanced';
        }

        // Use legacy algorithm for simple scenarios
        if (this.legacyDiffer && maxSize < 500) {
            return 'legacy';
        }

        // Default to advanced if available, otherwise legacy
        return this.advancedDiffer ? 'advanced' : 'legacy';
    }

    /**
     * Compute hybrid diff using multiple algorithms
     * @private
     */
    async _computeHybridDiff(oldSnapshot, newSnapshot, options) {
        const results = [];
        const algorithms = [];

        // Try advanced algorithm
        if (this.advancedDiffer) {
            try {
                const advancedResult = await this.advancedDiffer.diff(oldSnapshot, newSnapshot, options);
                results.push({ algorithm: 'advanced', result: advancedResult });
                algorithms.push('advanced');
            } catch (error) {
                console.warn('Advanced algorithm failed:', error);
            }
        }

        // Try legacy algorithm
        if (this.legacyDiffer && results.length === 0) {
            try {
                const legacyResult = await this.legacyDiffer.diff(oldSnapshot, newSnapshot, options);
                results.push({ algorithm: 'legacy', result: legacyResult });
                algorithms.push('legacy');
            } catch (error) {
                console.warn('Legacy algorithm failed:', error);
            }
        }

        if (results.length === 0) {
            throw new Error('All diff algorithms failed');
        }

        // Return the best result (prefer advanced)
        const bestResult = results.find(r => r.algorithm === 'advanced') || results[0];

        // Enhance result with hybrid metadata
        bestResult.result.metadata = {
            ...bestResult.result.metadata,
            algorithm: 'hybrid',
            algorithmsAttempted: algorithms,
            selectedAlgorithm: bestResult.algorithm
        };

        return bestResult.result;
    }

    /**
     * Post-process diff result with additional analysis
     * @private
     */
    async _postProcessDiffResult(result, oldSnapshot, newSnapshot) {
        if (!result || result.error) {
            return result;
        }

        // Add framework-specific analysis
        if (this.currentFrameworkContext?.detected && result.changes) {
            result.framework = {
                context: this.currentFrameworkContext,
                componentChanges: this._analyzeComponentChanges(result.changes),
                boundaries: this.frameworkDetector?.getComponentBoundaries()
            };

            this.stats.frameworkDiffs++;
        }

        // Add change patterns analysis
        result.patterns = this._analyzeChangePatterns(result.changes);

        // Add performance recommendations
        if (result.metadata?.diffTime > 1000) { // Slow diff
            result.recommendations = this._generatePerformanceRecommendations(result);
        }

        // Add semantic change classification
        result.semantic = this._classifySemanticChanges(result.changes);

        return result;
    }

    /**
     * Analyze component-level changes
     * @private
     */
    _analyzeComponentChanges(changes) {
        const componentChanges = {
            total: 0,
            byFramework: {},
            byType: {
                added: 0,
                removed: 0,
                modified: 0,
                moved: 0
            }
        };

        changes.forEach(change => {
            if (change.framework) {
                componentChanges.total++;

                const fw = change.framework.type;
                if (!componentChanges.byFramework[fw]) {
                    componentChanges.byFramework[fw] = 0;
                }
                componentChanges.byFramework[fw]++;

                if (componentChanges.byType[change.type] !== undefined) {
                    componentChanges.byType[change.type]++;
                }
            }
        });

        return componentChanges;
    }

    /**
     * Analyze change patterns for insights
     * @private
     */
    _analyzeChangePatterns(changes) {
        const patterns = {
            bulk: false,
            cascade: false,
            isolated: false,
            periodic: false
        };

        if (!changes || changes.length === 0) {
            return patterns;
        }

        // Bulk changes: many changes at similar paths
        const pathPrefixes = new Map();
        changes.forEach(change => {
            const prefix = change.path?.slice(0, 2).join('.');
            pathPrefixes.set(prefix, (pathPrefixes.get(prefix) || 0) + 1);
        });

        patterns.bulk = Array.from(pathPrefixes.values()).some(count => count > 10);

        // Cascade changes: changes at increasing depths
        const depths = changes.map(c => c.path?.length || 0).sort((a, b) => a - b);
        patterns.cascade = depths.length > 5 &&
            (depths[depths.length - 1] - depths[0]) > 3;

        // Isolated changes: few, unrelated changes
        patterns.isolated = changes.length < 5 &&
            new Set(changes.map(c => c.path?.[0])).size === changes.length;

        return patterns;
    }

    /**
     * Classify semantic meaning of changes
     * @private
     */
    _classifySemanticChanges(changes) {
        const semantic = {
            structural: 0,
            content: 0,
            style: 0,
            interactive: 0,
            data: 0
        };

        changes.forEach(change => {
            const tagName = change.newNode?.tagName || change.oldNode?.tagName;
            const hasContent = change.newNode?.content || change.oldNode?.content;

            // Structural changes
            if (['div', 'section', 'article', 'header', 'footer'].includes(tagName)) {
                semantic.structural++;
            }

            // Content changes
            if (hasContent || ['p', 'h1', 'h2', 'h3', 'span'].includes(tagName)) {
                semantic.content++;
            }

            // Style changes
            if (change.type === 'style_changed' ||
                (change.newNode?.attributes?.style !== change.oldNode?.attributes?.style)) {
                semantic.style++;
            }

            // Interactive changes
            if (['button', 'input', 'select', 'textarea', 'a'].includes(tagName)) {
                semantic.interactive++;
            }

            // Data attributes
            if (change.newNode?.attributes || change.oldNode?.attributes) {
                const attrs = {
                    ...change.oldNode?.attributes,
                    ...change.newNode?.attributes
                };
                if (Object.keys(attrs).some(key => key.startsWith('data-'))) {
                    semantic.data++;
                }
            }
        });

        return semantic;
    }

    /**
     * Perform initial framework detection
     * @private
     */
    async _performInitialFrameworkDetection() {
        if (!this.frameworkDetector) return;

        try {
            this.currentFrameworkContext = await this.frameworkDetector.detectFrameworks();

            if (this.currentFrameworkContext.detected.length > 0) {
                console.log(
                    'Detected frameworks:',
                    this.currentFrameworkContext.detected.join(', '),
                    `(primary: ${this.currentFrameworkContext.primary})`
                );
            }
        } catch (error) {
            console.warn('Framework detection failed:', error);
        }
    }

    /**
     * Update framework context if needed
     * @private
     */
    async _updateFrameworkContext(oldSnapshot, newSnapshot) {
        if (!this.frameworkDetector) return;

        // Check if URL changed (might indicate new page/app)
        if (oldSnapshot.url !== newSnapshot.url) {
            console.log('URL changed, re-detecting frameworks');
            await this._performInitialFrameworkDetection();
        }
    }

    /**
     * Utility methods
     */
    _generateDiffId(oldSnapshot, newSnapshot) {
        return `${oldSnapshot.id || oldSnapshot.timestamp}_${newSnapshot.id || newSnapshot.timestamp}`;
    }

    _validateSnapshots(oldSnapshot, newSnapshot) {
        if (!oldSnapshot || !newSnapshot) {
            throw new Error('Invalid snapshots: null or undefined');
        }

        if (!oldSnapshot.tree || !newSnapshot.tree) {
            throw new Error('Invalid snapshots: missing tree data');
        }
    }

    _cacheResult(diffId, result) {
        // Implement LRU cache
        if (this.diffCache.size >= this.options.maxCacheSize) {
            const firstKey = this.diffCache.keys().next().value;
            this.diffCache.delete(firstKey);
        }

        this.diffCache.set(diffId, result);
    }

    _updateDiffStats(result, diffTime) {
        this.stats.totalDiffs++;
        this.stats.lastDiffTime = diffTime;
        this.stats.averageDiffTime =
            (this.stats.averageDiffTime * (this.stats.totalDiffs - 1) + diffTime) /
            this.stats.totalDiffs;

        if (diffTime > this.stats.largestDiff) {
            this.stats.largestDiff = diffTime;
        }
    }

    _createErrorDiffResult(error, oldSnapshot, newSnapshot) {
        return {
            error: true,
            message: error.message,
            timestamp: Date.now(),
            metadata: {
                oldSnapshot: { id: oldSnapshot?.id, timestamp: oldSnapshot?.timestamp },
                newSnapshot: { id: newSnapshot?.id, timestamp: newSnapshot?.timestamp },
                algorithm: 'error',
                version: '2.0.0'
            },
            changes: [],
            summary: { total: 0, error: 1 }
        };
    }

    _generatePerformanceRecommendations(result) {
        const recommendations = [];

        if (result.metadata?.diffTime > 2000) {
            recommendations.push('Consider enabling early exit for large changes');
            recommendations.push('Try reducing diff depth or scope');
        }

        if (result.changes?.length > 1000) {
            recommendations.push('Large number of changes detected - consider batching');
        }

        return recommendations;
    }

    _handleError(error, context, metadata = {}) {
        if (this.errorHandler) {
            this.errorHandler(error, context, metadata);
        }
    }

    /**
     * Public API methods
     */

    /**
     * Get diff engine statistics
     */
    getStats() {
        return {
            ...this.stats,
            cacheSize: this.diffCache.size,
            frameworkContext: this.currentFrameworkContext,
            isInitialized: this.isInitialized,
            components: {
                advancedDiffer: !!this.advancedDiffer,
                frameworkDetector: !!this.frameworkDetector,
                legacyDiffer: !!this.legacyDiffer
            }
        };
    }

    /**
     * Set error handler
     */
    setErrorHandler(handler) {
        this.errorHandler = handler;
    }

    /**
     * Set progress callback
     */
    setProgressCallback(callback) {
        this.onProgress = callback;
    }

    /**
     * Clear cache
     */
    clearCache() {
        this.diffCache.clear();

        if (this.advancedDiffer) {
            this.advancedDiffer.reset();
        }

        if (this.frameworkDetector) {
            this.frameworkDetector.reset();
        }
    }

    /**
     * Destroy and cleanup
     */
    destroy() {
        this.clearCache();

        if (this.advancedDiffer) {
            this.advancedDiffer.destroy();
        }

        if (this.frameworkDetector) {
            this.frameworkDetector.destroy();
        }

        this.advancedDiffer = null;
        this.frameworkDetector = null;
        this.legacyDiffer = null;
        this.isInitialized = false;
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DiffEngine;
} else if (typeof window !== 'undefined') {
    window.DiffEngine = DiffEngine;
}