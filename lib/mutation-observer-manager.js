/**
 * DOMtrack - Advanced MutationObserver Manager
 * Performance-optimized mutation tracking with intelligent batching
 */

class MutationObserverManager {
    constructor(options = {}) {
        this.options = {
            debounceDelay: 100,
            maxBatchSize: 1000,
            maxObservers: 10,
            targetScopes: ['document', 'forms', 'dynamic'],
            interactionTriggers: true,
            performanceMode: 'balanced', // 'performance' | 'balanced' | 'detailed'
            ignoreCosmetic: true,
            ...options
        };

        this.observers = new Map();
        this.mutationQueue = [];
        this.batchTimeout = null;
        this.isTracking = false;
        this.interactionListeners = new Map();

        // Performance monitoring
        this.stats = {
            totalMutations: 0,
            batchCount: 0,
            averageBatchSize: 0,
            lastProcessTime: 0
        };

        this.onMutation = null; // Callback for mutation batches
        this.onInteraction = null; // Callback for user interactions

        this._setupPerformanceOptimizations();
    }

    /**
     * Start mutation tracking with targeted observers
     * @param {Element|Document} rootElement - Root element to observe
     * @param {Object} config - Observer configuration
     */
    startTracking(rootElement = document, config = {}) {
        if (this.isTracking) {
            console.warn('MutationObserver already tracking');
            return false;
        }

        const mergedConfig = { ...this.options, ...config };

        try {
            // Create primary document observer
            this._createDocumentObserver(rootElement, mergedConfig);

            // Create specialized observers based on scope
            if (mergedConfig.targetScopes.includes('forms')) {
                this._createFormObservers(rootElement, mergedConfig);
            }

            if (mergedConfig.targetScopes.includes('dynamic')) {
                this._createDynamicContentObservers(rootElement, mergedConfig);
            }

            // Set up interaction triggers
            if (mergedConfig.interactionTriggers) {
                this._setupInteractionTriggers();
            }

            this.isTracking = true;
            console.log(`Started mutation tracking with ${this.observers.size} observers`);

            return true;

        } catch (error) {
            console.error('Failed to start mutation tracking:', error);
            this.stopTracking();
            return false;
        }
    }

    /**
     * Stop all mutation tracking
     */
    stopTracking() {
        if (!this.isTracking) {
            return false;
        }

        // Disconnect all observers
        for (const [name, observer] of this.observers) {
            observer.disconnect();
        }
        this.observers.clear();

        // Remove interaction listeners
        this._removeInteractionTriggers();

        // Clear pending batches
        clearTimeout(this.batchTimeout);
        this._processPendingMutations();

        this.isTracking = false;
        console.log('Stopped mutation tracking');

        return true;
    }

    /**
     * Set mutation callback
     * @param {Function} callback - Function to handle mutation batches
     */
    setMutationCallback(callback) {
        this.onMutation = callback;
    }

    /**
     * Set interaction callback
     * @param {Function} callback - Function to handle user interactions
     */
    setInteractionCallback(callback) {
        this.onInteraction = callback;
    }

    /**
     * Get tracking statistics
     */
    getStats() {
        return {
            ...this.stats,
            isTracking: this.isTracking,
            observerCount: this.observers.size,
            queueSize: this.mutationQueue.length
        };
    }

    /**
     * Create primary document observer
     * @private
     */
    _createDocumentObserver(rootElement, config) {
        const observer = new MutationObserver((mutations) => {
            this._handleMutations('document', mutations);
        });

        const observerConfig = {
            childList: true,
            subtree: true,
            attributes: true,
            attributeOldValue: true,
            characterData: true,
            characterDataOldValue: true
        };

        // Performance mode adjustments
        if (config.performanceMode === 'performance') {
            observerConfig.attributes = false;
            observerConfig.characterData = false;
        }

        observer.observe(rootElement, observerConfig);
        this.observers.set('document', observer);
    }

    /**
     * Create specialized form observers
     * @private
     */
    _createFormObservers(rootElement, config) {
        const forms = rootElement.querySelectorAll('form, [contenteditable]');

        forms.forEach((form, index) => {
            if (this.observers.size >= config.maxObservers) {
                return;
            }

            const observer = new MutationObserver((mutations) => {
                this._handleMutations(`form-${index}`, mutations);
            });

            observer.observe(form, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['value', 'checked', 'selected', 'disabled'],
                characterData: true
            });

            this.observers.set(`form-${index}`, observer);
        });
    }

    /**
     * Create dynamic content observers for likely changing areas
     * @private
     */
    _createDynamicContentObservers(rootElement, config) {
        // Common selectors for dynamic content
        const dynamicSelectors = [
            '[data-reactroot]',
            '[data-vue-app]',
            '[ng-app]',
            '.loading',
            '.spinner',
            '[aria-live]',
            '[role="alert"]',
            '.notification',
            '.toast'
        ];

        dynamicSelectors.forEach((selector, index) => {
            if (this.observers.size >= config.maxObservers) {
                return;
            }

            const elements = rootElement.querySelectorAll(selector);

            elements.forEach((element, elemIndex) => {
                const observerName = `dynamic-${index}-${elemIndex}`;

                const observer = new MutationObserver((mutations) => {
                    this._handleMutations(observerName, mutations);
                });

                observer.observe(element, {
                    childList: true,
                    subtree: true,
                    attributes: true,
                    attributeFilter: ['class', 'style', 'aria-hidden', 'aria-expanded']
                });

                this.observers.set(observerName, observer);
            });
        });
    }

    /**
     * Set up interaction-based triggers
     * @private
     */
    _setupInteractionTriggers() {
        const interactions = [
            'click', 'dblclick', 'keydown', 'keyup',
            'focus', 'blur', 'change', 'input',
            'submit', 'reset', 'scroll'
        ];

        interactions.forEach(eventType => {
            const handler = this._createInteractionHandler(eventType);
            document.addEventListener(eventType, handler, {
                capture: true,
                passive: true
            });
            this.interactionListeners.set(eventType, handler);
        });

        // Special handling for route changes in SPAs
        this._setupSPADetection();
    }

    /**
     * Remove interaction triggers
     * @private
     */
    _removeInteractionTriggers() {
        for (const [eventType, handler] of this.interactionListeners) {
            document.removeEventListener(eventType, handler, { capture: true });
        }
        this.interactionListeners.clear();
    }

    /**
     * Create interaction handler for specific event type
     * @private
     */
    _createInteractionHandler(eventType) {
        return (event) => {
            const interactionData = {
                type: eventType,
                timestamp: Date.now(),
                target: this._getElementSignature(event.target),
                coordinates: event.clientX !== undefined ? {
                    x: event.clientX,
                    y: event.clientY
                } : null
            };

            // Trigger snapshot for significant interactions
            if (['click', 'submit', 'change', 'input'].includes(eventType)) {
                if (this.onInteraction) {
                    this.onInteraction(interactionData);
                }
            }
        };
    }

    /**
     * Set up SPA route change detection
     * @private
     */
    _setupSPADetection() {
        let lastUrl = window.location.href;
        let lastTitle = document.title;

        const checkForChanges = () => {
            if (window.location.href !== lastUrl || document.title !== lastTitle) {
                const routeChange = {
                    type: 'route_change',
                    timestamp: Date.now(),
                    oldUrl: lastUrl,
                    newUrl: window.location.href,
                    oldTitle: lastTitle,
                    newTitle: document.title
                };

                if (this.onInteraction) {
                    this.onInteraction(routeChange);
                }

                lastUrl = window.location.href;
                lastTitle = document.title;
            }
        };

        // Check every 500ms for SPA route changes
        this.routeCheckInterval = setInterval(checkForChanges, 500);

        // Also listen for popstate events
        const popstateHandler = () => {
            setTimeout(checkForChanges, 10); // Small delay to let URL update
        };

        window.addEventListener('popstate', popstateHandler);
        this.interactionListeners.set('popstate', popstateHandler);
    }

    /**
     * Handle mutations from any observer
     * @private
     */
    _handleMutations(source, mutations) {
        const filteredMutations = this._filterMutations(mutations);

        if (filteredMutations.length === 0) {
            return;
        }

        // Add mutations to queue with metadata
        const mutationBatch = {
            source,
            timestamp: Date.now(),
            mutations: filteredMutations.map(mutation => ({
                type: mutation.type,
                target: this._getElementSignature(mutation.target),
                addedNodes: this._processNodeList(mutation.addedNodes),
                removedNodes: this._processNodeList(mutation.removedNodes),
                attributeName: mutation.attributeName,
                oldValue: mutation.oldValue,
                newValue: mutation.target.getAttribute?.(mutation.attributeName) ||
                    mutation.target[mutation.attributeName]
            }))
        };

        this.mutationQueue.push(mutationBatch);
        this.stats.totalMutations += filteredMutations.length;

        // Batch processing with debouncing
        clearTimeout(this.batchTimeout);
        this.batchTimeout = setTimeout(() => {
            this._processPendingMutations();
        }, this.options.debounceDelay);

        // Process immediately if queue is too large
        if (this.mutationQueue.length >= this.options.maxBatchSize) {
            clearTimeout(this.batchTimeout);
            this._processPendingMutations();
        }
    }

    /**
     * Filter out cosmetic or irrelevant mutations
     * @private
     */
    _filterMutations(mutations) {
        if (!this.options.ignoreCosmetic) {
            return mutations;
        }

        return mutations.filter(mutation => {
            // Ignore style-only changes if configured
            if (mutation.type === 'attributes') {
                const ignoredAttributes = new Set([
                    'data-timestamp', 'data-random', 'data-analytics',
                    'data-gtm', 'data-ga', 'data-tracking'
                ]);

                if (ignoredAttributes.has(mutation.attributeName)) {
                    return false;
                }

                // Ignore style changes that are likely animations
                if (mutation.attributeName === 'style') {
                    const newValue = mutation.target.getAttribute('style') || '';
                    const oldValue = mutation.oldValue || '';

                    // Check if only transform/opacity changed (likely animation)
                    const isAnimationOnly = this._isAnimationOnlyChange(oldValue, newValue);
                    if (isAnimationOnly) {
                        return false;
                    }
                }
            }

            return true;
        });
    }

    /**
     * Check if style change is animation-only
     * @private
     */
    _isAnimationOnlyChange(oldStyle, newStyle) {
        const animationProps = ['transform', 'opacity', 'transition'];

        try {
            // Simple heuristic: if only animation properties changed
            const oldDeclarations = this._parseStyleDeclarations(oldStyle);
            const newDeclarations = this._parseStyleDeclarations(newStyle);

            const changedProps = [];

            for (const prop in newDeclarations) {
                if (oldDeclarations[prop] !== newDeclarations[prop]) {
                    changedProps.push(prop);
                }
            }

            return changedProps.every(prop =>
                animationProps.some(animProp => prop.includes(animProp))
            );

        } catch (error) {
            return false;
        }
    }

    /**
     * Parse style declarations from style string
     * @private
     */
    _parseStyleDeclarations(styleString) {
        const declarations = {};

        if (!styleString) return declarations;

        styleString.split(';').forEach(decl => {
            const colonIndex = decl.indexOf(':');
            if (colonIndex > 0) {
                const prop = decl.substring(0, colonIndex).trim();
                const value = decl.substring(colonIndex + 1).trim();
                declarations[prop] = value;
            }
        });

        return declarations;
    }

    /**
     * Process node list from mutations
     * @private
     */
    _processNodeList(nodeList) {
        return Array.from(nodeList)
            .filter(node => node.nodeType === Node.ELEMENT_NODE)
            .map(node => this._getElementSignature(node))
            .filter(Boolean);
    }

    /**
     * Get element signature for tracking
     * @private
     */
    _getElementSignature(element) {
        if (!element || element.nodeType !== Node.ELEMENT_NODE) {
            return null;
        }

        return {
            tagName: element.tagName.toLowerCase(),
            id: element.id || null,
            className: element.className?.toString().trim() || null,
            selector: this._generateSelector(element)
        };
    }

    /**
     * Generate CSS selector for element
     * @private
     */
    _generateSelector(element) {
        if (element.id) {
            return `#${element.id}`;
        }

        const path = [];
        let current = element;

        while (current && current !== document.documentElement) {
            let selector = current.tagName.toLowerCase();

            if (current.className && typeof current.className === 'string') {
                const classes = current.className.trim().split(/\s+/).slice(0, 2);
                if (classes.length > 0 && classes[0]) {
                    selector += '.' + classes.join('.');
                }
            }

            path.unshift(selector);
            current = current.parentElement;

            if (path.length > 4) break;
        }

        return path.join(' > ');
    }

    /**
     * Process all pending mutations
     * @private
     */
    _processPendingMutations() {
        if (this.mutationQueue.length === 0) {
            return;
        }

        const startTime = performance.now();
        const batch = [...this.mutationQueue];
        this.mutationQueue = [];

        // Update statistics
        this.stats.batchCount++;
        this.stats.averageBatchSize =
            (this.stats.averageBatchSize * (this.stats.batchCount - 1) + batch.length) /
            this.stats.batchCount;

        const processedBatch = {
            id: `batch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            timestamp: Date.now(),
            mutations: batch,
            totalMutations: batch.reduce((sum, b) => sum + b.mutations.length, 0),
            sources: [...new Set(batch.map(b => b.source))]
        };

        this.stats.lastProcessTime = performance.now() - startTime;

        console.log(
            `Processed mutation batch: ${processedBatch.totalMutations} mutations ` +
            `from ${processedBatch.sources.length} sources in ${this.stats.lastProcessTime.toFixed(2)}ms`
        );

        if (this.onMutation) {
            this.onMutation(processedBatch);
        }
    }

    /**
     * Setup performance optimizations
     * @private
     */
    _setupPerformanceOptimizations() {
        // Use requestIdleCallback for non-critical processing
        if (window.requestIdleCallback) {
            this.scheduleWork = window.requestIdleCallback;
        } else {
            this.scheduleWork = (callback) => setTimeout(callback, 0);
        }

        // Monitor performance and adjust settings
        this._setupPerformanceMonitoring();
    }

    /**
     * Setup performance monitoring
     * @private
     */
    _setupPerformanceMonitoring() {
        setInterval(() => {
            if (this.stats.lastProcessTime > 50) {
                console.warn(
                    `High mutation processing time: ${this.stats.lastProcessTime.toFixed(2)}ms. ` +
                    'Consider reducing observer scope or enabling performance mode.'
                );

                // Auto-adjust to performance mode if processing is consistently slow
                if (this.stats.lastProcessTime > 100 && this.options.performanceMode !== 'performance') {
                    console.log('Auto-switching to performance mode due to high processing time');
                    this.options.performanceMode = 'performance';
                }
            }
        }, 10000); // Check every 10 seconds
    }

    /**
     * Destroy manager and clean up resources
     */
    destroy() {
        this.stopTracking();

        if (this.routeCheckInterval) {
            clearInterval(this.routeCheckInterval);
        }

        this.onMutation = null;
        this.onInteraction = null;
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MutationObserverManager;
} else if (typeof window !== 'undefined') {
    window.MutationObserverManager = MutationObserverManager;
}