/**
 * DOMtrack - Virtual Scroll Manager
 * Phase 5: High-performance virtual scrolling for large DOM trees
 */

class VirtualScrollManager {
    constructor(container, options = {}) {
        this.container = container;
        this.options = {
            itemHeight: 24,
            bufferSize: 10,
            maxVisibleItems: 100,
            enableEstimation: true,
            estimationAccuracy: 0.95,
            debounceScroll: 16, // ~60fps
            ...options
        };

        // State
        this.items = [];
        this.totalHeight = 0;
        this.scrollTop = 0;
        this.containerHeight = 0;
        this.visibleRange = { start: 0, end: 0 };
        this.renderedElements = new Map();

        // Item height estimation
        this.estimatedHeights = new Map();
        this.measuredHeights = new Map();

        // DOM elements
        this.scrollContainer = null;
        this.contentContainer = null;
        this.spacerTop = null;
        this.spacerBottom = null;

        // Performance optimization
        this.isScrolling = false;
        this.scrollTimeout = null;
        this.renderFrame = null;

        // Event callbacks
        this.callbacks = new Map();

        this.initialize();
    }

    /**
     * Initialize virtual scroll container
     */
    initialize() {
        this.createScrollStructure();
        this.setupEventListeners();
        this.measureContainer();
    }

    /**
     * Create the virtual scroll DOM structure
     */
    createScrollStructure() {
        // Clear existing content
        this.container.innerHTML = '';

        // Create scroll container
        this.scrollContainer = document.createElement('div');
        this.scrollContainer.className = 'virtual-scroll-container';
        this.scrollContainer.style.cssText = `
            height: 100%;
            overflow-y: auto;
            overflow-x: hidden;
            position: relative;
        `;

        // Create content container
        this.contentContainer = document.createElement('div');
        this.contentContainer.className = 'virtual-scroll-content';
        this.contentContainer.style.cssText = `
            position: relative;
            width: 100%;
        `;

        // Create spacers for virtual positioning
        this.spacerTop = document.createElement('div');
        this.spacerTop.className = 'virtual-scroll-spacer-top';
        this.spacerTop.style.cssText = `
            height: 0px;
            width: 100%;
        `;

        this.spacerBottom = document.createElement('div');
        this.spacerBottom.className = 'virtual-scroll-spacer-bottom';
        this.spacerBottom.style.cssText = `
            height: 0px;
            width: 100%;
        `;

        // Assemble structure
        this.contentContainer.appendChild(this.spacerTop);
        this.contentContainer.appendChild(this.spacerBottom);
        this.scrollContainer.appendChild(this.contentContainer);
        this.container.appendChild(this.scrollContainer);
    }

    /**
     * Setup event listeners for scroll management
     */
    setupEventListeners() {
        // Optimized scroll handler with debouncing
        const scrollHandler = this.debounce((event) => {
            this.handleScroll();
        }, this.options.debounceScroll);

        this.scrollContainer.addEventListener('scroll', scrollHandler, { passive: true });

        // Resize observer for container size changes
        if (typeof ResizeObserver !== 'undefined') {
            this.resizeObserver = new ResizeObserver(() => {
                this.measureContainer();
                this.scheduleRender();
            });

            this.resizeObserver.observe(this.container);
        } else {
            // Fallback for older browsers
            window.addEventListener('resize', () => {
                this.measureContainer();
                this.scheduleRender();
            });
        }
    }

    /**
     * Handle scroll events
     */
    handleScroll() {
        this.scrollTop = this.scrollContainer.scrollTop;
        this.isScrolling = true;

        // Clear existing timeout
        if (this.scrollTimeout) {
            clearTimeout(this.scrollTimeout);
        }

        // Schedule render
        this.scheduleRender();

        // Mark scrolling as ended after delay
        this.scrollTimeout = setTimeout(() => {
            this.isScrolling = false;
            this.triggerCallback('scrollEnd', { scrollTop: this.scrollTop });
        }, 150);

        this.triggerCallback('scroll', {
            scrollTop: this.scrollTop,
            isScrolling: this.isScrolling
        });
    }

    /**
     * Measure container dimensions
     */
    measureContainer() {
        const rect = this.container.getBoundingClientRect();
        this.containerHeight = rect.height;
        this.calculateVisibleRange();
    }

    /**
     * Set items to be virtually scrolled
     */
    setItems(items) {
        this.items = items;
        this.updateTotalHeight();
        this.calculateVisibleRange();
        this.scheduleRender();
    }

    /**
     * Update item at specific index
     */
    updateItem(index, item) {
        if (index >= 0 && index < this.items.length) {
            this.items[index] = item;

            // Clear height cache for this item
            this.estimatedHeights.delete(index);
            this.measuredHeights.delete(index);

            // Re-render if item is visible
            if (index >= this.visibleRange.start && index <= this.visibleRange.end) {
                this.scheduleRender();
            }
        }
    }

    /**
     * Calculate total height of all items
     */
    updateTotalHeight() {
        let totalHeight = 0;

        for (let i = 0; i < this.items.length; i++) {
            totalHeight += this.getItemHeight(i);
        }

        this.totalHeight = totalHeight;
        this.scrollContainer.style.height = '100%';
    }

    /**
     * Get height of item at index (with estimation)
     */
    getItemHeight(index) {
        // Return measured height if available
        if (this.measuredHeights.has(index)) {
            return this.measuredHeights.get(index);
        }

        // Return estimated height if available
        if (this.estimatedHeights.has(index)) {
            return this.estimatedHeights.get(index);
        }

        // Use base item height for estimation
        const item = this.items[index];
        let estimatedHeight = this.options.itemHeight;

        // Enhanced estimation based on item properties
        if (this.options.enableEstimation && item) {
            // Estimate height based on content
            if (item.children && Array.isArray(item.children)) {
                // Add height for child elements (tree structure)
                estimatedHeight += (item.children.length * this.options.itemHeight * 0.8);
            }

            if (item.text && item.text.length > 100) {
                // Add height for long text content
                const lines = Math.ceil(item.text.length / 80);
                estimatedHeight += ((lines - 1) * (this.options.itemHeight * 0.6));
            }

            if (item.attributes && Object.keys(item.attributes).length > 5) {
                // Add height for many attributes
                estimatedHeight += (this.options.itemHeight * 0.3);
            }
        }

        this.estimatedHeights.set(index, estimatedHeight);
        return estimatedHeight;
    }

    /**
     * Calculate visible range of items
     */
    calculateVisibleRange() {
        if (this.items.length === 0) {
            this.visibleRange = { start: 0, end: 0 };
            return;
        }

        const startBuffer = this.options.bufferSize;
        const endBuffer = this.options.bufferSize;

        // Find start index
        let currentHeight = 0;
        let startIndex = 0;

        for (let i = 0; i < this.items.length; i++) {
            const itemHeight = this.getItemHeight(i);

            if (currentHeight + itemHeight > this.scrollTop) {
                startIndex = Math.max(0, i - startBuffer);
                break;
            }

            currentHeight += itemHeight;
        }

        // Find end index
        currentHeight = 0;
        let endIndex = this.items.length - 1;
        const targetHeight = this.scrollTop + this.containerHeight;

        for (let i = 0; i < this.items.length; i++) {
            const itemHeight = this.getItemHeight(i);
            currentHeight += itemHeight;

            if (currentHeight >= targetHeight) {
                endIndex = Math.min(this.items.length - 1, i + endBuffer);
                break;
            }
        }

        // Limit visible items for performance
        const maxVisible = this.options.maxVisibleItems;
        if (endIndex - startIndex > maxVisible) {
            endIndex = startIndex + maxVisible - 1;
        }

        this.visibleRange = { start: startIndex, end: endIndex };
    }

    /**
     * Schedule render using requestAnimationFrame
     */
    scheduleRender() {
        if (this.renderFrame) {
            cancelAnimationFrame(this.renderFrame);
        }

        this.renderFrame = requestAnimationFrame(() => {
            this.render();
            this.renderFrame = null;
        });
    }

    /**
     * Render visible items
     */
    render() {
        this.calculateVisibleRange();

        // Calculate spacer heights
        const topSpacerHeight = this.calculateTopSpacerHeight();
        const bottomSpacerHeight = this.calculateBottomSpacerHeight();

        // Update spacers
        this.spacerTop.style.height = `${topSpacerHeight}px`;
        this.spacerBottom.style.height = `${bottomSpacerHeight}px`;

        // Get currently rendered elements
        const currentElements = new Set(this.renderedElements.keys());

        // Render visible items
        for (let i = this.visibleRange.start; i <= this.visibleRange.end; i++) {
            if (i >= this.items.length) continue;

            const item = this.items[i];
            let element = this.renderedElements.get(i);

            if (!element) {
                // Create new element
                element = this.createItemElement(item, i);
                this.renderedElements.set(i, element);

                // Insert element after top spacer
                this.contentContainer.insertBefore(element, this.spacerBottom);
            } else {
                // Update existing element
                this.updateItemElement(element, item, i);
                currentElements.delete(i);
            }

            // Measure actual height after rendering
            this.measureItemHeight(element, i);
        }

        // Remove elements that are no longer visible
        currentElements.forEach(index => {
            const element = this.renderedElements.get(index);
            if (element && element.parentNode) {
                element.parentNode.removeChild(element);
            }
            this.renderedElements.delete(index);
        });

        // Update total height after rendering
        this.updateTotalHeight();

        this.triggerCallback('render', {
            visibleRange: this.visibleRange,
            renderedCount: this.renderedElements.size
        });
    }

    /**
     * Calculate height of top spacer
     */
    calculateTopSpacerHeight() {
        let height = 0;

        for (let i = 0; i < this.visibleRange.start; i++) {
            height += this.getItemHeight(i);
        }

        return height;
    }

    /**
     * Calculate height of bottom spacer
     */
    calculateBottomSpacerHeight() {
        let height = 0;

        for (let i = this.visibleRange.end + 1; i < this.items.length; i++) {
            height += this.getItemHeight(i);
        }

        return height;
    }

    /**
     * Create DOM element for item
     */
    createItemElement(item, index) {
        const element = document.createElement('div');
        element.className = 'virtual-scroll-item';
        element.dataset.index = index;
        element.style.cssText = `
            position: relative;
            min-height: ${this.options.itemHeight}px;
        `;

        this.updateItemElement(element, item, index);
        return element;
    }

    /**
     * Update DOM element content
     */
    updateItemElement(element, item, index) {
        // Trigger callback to let parent component render item content
        this.triggerCallback('renderItem', {
            element,
            item,
            index,
            isVisible: true
        });
    }

    /**
     * Measure actual height of rendered item
     */
    measureItemHeight(element, index) {
        if (!element || !element.parentNode) return;

        const rect = element.getBoundingClientRect();
        const actualHeight = rect.height;

        if (actualHeight > 0) {
            const estimatedHeight = this.estimatedHeights.get(index) || this.options.itemHeight;

            // Update measured height
            this.measuredHeights.set(index, actualHeight);

            // Improve estimation accuracy for similar items
            if (this.options.enableEstimation && Math.abs(actualHeight - estimatedHeight) > 5) {
                this.adjustEstimation(index, actualHeight, estimatedHeight);
            }
        }
    }

    /**
     * Adjust estimation algorithm based on measured heights
     */
    adjustEstimation(index, actualHeight, estimatedHeight) {
        const item = this.items[index];
        const accuracy = this.options.estimationAccuracy;

        // Update base item height estimate
        const newEstimate = (estimatedHeight * (1 - accuracy)) + (actualHeight * accuracy);
        this.estimatedHeights.set(index, newEstimate);

        // Apply similar adjustments to items with similar characteristics
        const itemCharacteristics = this.getItemCharacteristics(item);

        for (let i = 0; i < this.items.length; i++) {
            if (i === index || this.measuredHeights.has(i)) continue;

            const otherItem = this.items[i];
            const otherCharacteristics = this.getItemCharacteristics(otherItem);

            if (this.areSimilarItems(itemCharacteristics, otherCharacteristics)) {
                const currentEstimate = this.estimatedHeights.get(i) || this.options.itemHeight;
                const adjustedEstimate = (currentEstimate * 0.8) + (newEstimate * 0.2);
                this.estimatedHeights.set(i, adjustedEstimate);
            }
        }
    }

    /**
     * Get characteristics of item for similarity comparison
     */
    getItemCharacteristics(item) {
        return {
            hasChildren: !!(item.children && item.children.length > 0),
            childrenCount: item.children ? item.children.length : 0,
            textLength: item.text ? item.text.length : 0,
            attributeCount: item.attributes ? Object.keys(item.attributes).length : 0,
            depth: item.depth || 0,
            nodeType: item.nodeType || item.tagName
        };
    }

    /**
     * Compare two items for similarity
     */
    areSimilarItems(char1, char2) {
        return (
            char1.nodeType === char2.nodeType &&
            char1.hasChildren === char2.hasChildren &&
            Math.abs(char1.childrenCount - char2.childrenCount) <= 2 &&
            Math.abs(char1.textLength - char2.textLength) <= 50 &&
            Math.abs(char1.attributeCount - char2.attributeCount) <= 3 &&
            Math.abs(char1.depth - char2.depth) <= 1
        );
    }

    /**
     * Scroll to specific item index
     */
    scrollToIndex(index, alignment = 'start') {
        if (index < 0 || index >= this.items.length) return;

        let targetScrollTop = 0;

        // Calculate scroll position
        for (let i = 0; i < index; i++) {
            targetScrollTop += this.getItemHeight(i);
        }

        // Adjust for alignment
        if (alignment === 'center') {
            targetScrollTop -= this.containerHeight / 2;
        } else if (alignment === 'end') {
            targetScrollTop -= this.containerHeight - this.getItemHeight(index);
        }

        // Ensure within bounds
        targetScrollTop = Math.max(0, Math.min(targetScrollTop, this.totalHeight - this.containerHeight));

        this.scrollContainer.scrollTop = targetScrollTop;
    }

    /**
     * Get currently visible item indices
     */
    getVisibleIndices() {
        return Array.from(
            { length: this.visibleRange.end - this.visibleRange.start + 1 },
            (_, i) => this.visibleRange.start + i
        );
    }

    /**
     * Find item index at specific scroll position
     */
    findIndexAtPosition(scrollTop) {
        let currentHeight = 0;

        for (let i = 0; i < this.items.length; i++) {
            const itemHeight = this.getItemHeight(i);

            if (currentHeight + itemHeight > scrollTop) {
                return i;
            }

            currentHeight += itemHeight;
        }

        return this.items.length - 1;
    }

    /**
     * Set callback for events
     */
    setCallback(event, callback) {
        this.callbacks.set(event, callback);
    }

    /**
     * Trigger callback event
     */
    triggerCallback(event, data) {
        const callback = this.callbacks.get(event);
        if (typeof callback === 'function') {
            callback(data);
        }
    }

    /**
     * Debounce utility function
     */
    debounce(func, wait) {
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

    /**
     * Get performance metrics
     */
    getMetrics() {
        return {
            totalItems: this.items.length,
            visibleItems: this.visibleRange.end - this.visibleRange.start + 1,
            renderedElements: this.renderedElements.size,
            estimatedAccuracy: this.calculateEstimationAccuracy(),
            memoryUsage: this.estimateMemoryUsage()
        };
    }

    /**
     * Calculate estimation accuracy
     */
    calculateEstimationAccuracy() {
        if (this.measuredHeights.size === 0) return 0;

        let totalError = 0;
        let count = 0;

        this.measuredHeights.forEach((measured, index) => {
            const estimated = this.estimatedHeights.get(index) || this.options.itemHeight;
            const error = Math.abs(measured - estimated) / measured;
            totalError += error;
            count++;
        });

        return count > 0 ? (1 - (totalError / count)) * 100 : 0;
    }

    /**
     * Estimate memory usage
     */
    estimateMemoryUsage() {
        const itemSize = 200; // Rough estimate per item in bytes
        const elementSize = 1000; // Rough estimate per DOM element in bytes

        return {
            items: this.items.length * itemSize,
            renderedElements: this.renderedElements.size * elementSize,
            estimatedTotal: (this.items.length * itemSize) + (this.renderedElements.size * elementSize)
        };
    }

    /**
     * Clear all cached measurements
     */
    clearCache() {
        this.estimatedHeights.clear();
        this.measuredHeights.clear();
        this.updateTotalHeight();
        this.scheduleRender();
    }

    /**
     * Destroy virtual scroll manager
     */
    destroy() {
        // Cancel any pending renders
        if (this.renderFrame) {
            cancelAnimationFrame(this.renderFrame);
        }

        if (this.scrollTimeout) {
            clearTimeout(this.scrollTimeout);
        }

        // Disconnect resize observer
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
        }

        // Clear data structures
        this.renderedElements.clear();
        this.estimatedHeights.clear();
        this.measuredHeights.clear();
        this.callbacks.clear();

        // Clear container
        if (this.container) {
            this.container.innerHTML = '';
        }
    }
}

// Export for use in extension context
if (typeof module !== 'undefined' && module.exports) {
    module.exports = VirtualScrollManager;
} else if (typeof window !== 'undefined') {
    window.VirtualScrollManager = VirtualScrollManager;
}