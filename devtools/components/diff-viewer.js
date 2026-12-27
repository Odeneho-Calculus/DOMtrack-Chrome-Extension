/**
 * DOMtrack - Advanced Diff Viewer Component
 * Phase 4: DevTools Panel UI - Core diff visualization with virtual scrolling
 */

class DiffViewer {
    constructor(container, options = {}) {
        this.container = container;
        this.options = {
            viewMode: 'side-by-side', // 'side-by-side' | 'unified'
            enableVirtualScrolling: true,
            maxVisibleNodes: 1000,
            expandDepth: 3,
            filterOptions: {
                showAdded: true,
                showRemoved: true,
                showModified: true,
                showMoved: true,
                showStyleOnly: false
            },
            accessibility: {
                announceChanges: true,
                highContrastMode: false
            },
            ...options
        };

        // State
        this.currentDiff = null;
        this.expandedNodes = new Set();
        this.filteredChanges = [];
        this.virtualScrollState = {
            scrollTop: 0,
            visibleRange: { start: 0, end: 0 },
            itemHeight: 24,
            containerHeight: 0
        };

        // DOM elements
        this.elements = {};

        // Event listeners
        this.listeners = new Map();

        // Initialize component
        this.initialize();
    }

    /**
     * Initialize the diff viewer
     */
    initialize() {
        this.createDOM();
        this.setupEventListeners();
        this.setupResizeObserver();

        console.log('DiffViewer initialized');
    }

    /**
     * Create the DOM structure
     */
    createDOM() {
        this.container.innerHTML = `
            <div class="diff-viewer-container">
                <!-- Filter Controls -->
                <div class="diff-filters" role="toolbar" aria-label="Diff filters">
                    <div class="filter-group">
                        <label class="filter-checkbox">
                            <input type="checkbox" data-filter="added" checked>
                            <span class="filter-label added">
                                <span class="filter-count" data-count="added">0</span> Added
                            </span>
                        </label>

                        <label class="filter-checkbox">
                            <input type="checkbox" data-filter="removed" checked>
                            <span class="filter-label removed">
                                <span class="filter-count" data-count="removed">0</span> Removed
                            </span>
                        </label>

                        <label class="filter-checkbox">
                            <input type="checkbox" data-filter="modified" checked>
                            <span class="filter-label modified">
                                <span class="filter-count" data-count="modified">0</span> Modified
                            </span>
                        </label>

                        <label class="filter-checkbox">
                            <input type="checkbox" data-filter="moved" checked>
                            <span class="filter-label moved">
                                <span class="filter-count" data-count="moved">0</span> Moved
                            </span>
                        </label>
                    </div>

                    <div class="filter-actions">
                        <button class="btn btn-sm" data-action="expand-all">Expand All</button>
                        <button class="btn btn-sm" data-action="collapse-all">Collapse All</button>
                        <button class="btn btn-sm" data-action="reset-filters">Reset Filters</button>
                    </div>
                </div>

                <!-- View Mode Selector -->
                <div class="view-mode-selector" role="radiogroup" aria-label="View mode">
                    <label class="view-option">
                        <input type="radio" name="view-mode" value="side-by-side" checked>
                        <span>Side-by-side</span>
                    </label>
                    <label class="view-option">
                        <input type="radio" name="view-mode" value="unified">
                        <span>Unified</span>
                    </label>
                </div>

                <!-- Main Diff Content -->
                <div class="diff-content" role="main" aria-label="Diff content">
                    <!-- Side-by-side view -->
                    <div class="diff-side-by-side" data-view="side-by-side">
                        <div class="diff-pane diff-before">
                            <div class="diff-header">
                                <h4>Before</h4>
                                <span class="snapshot-info" data-side="before"></span>
                            </div>
                            <div class="diff-body" data-side="before">
                                <div class="virtual-container">
                                    <div class="virtual-spacer-top"></div>
                                    <div class="virtual-items" tabindex="0" role="tree"></div>
                                    <div class="virtual-spacer-bottom"></div>
                                </div>
                            </div>
                        </div>

                        <div class="diff-pane diff-after">
                            <div class="diff-header">
                                <h4>After</h4>
                                <span class="snapshot-info" data-side="after"></span>
                            </div>
                            <div class="diff-body" data-side="after">
                                <div class="virtual-container">
                                    <div class="virtual-spacer-top"></div>
                                    <div class="virtual-items" tabindex="0" role="tree"></div>
                                    <div class="virtual-spacer-bottom"></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Unified view -->
                    <div class="diff-unified" data-view="unified" style="display: none;">
                        <div class="diff-body">
                            <div class="virtual-container">
                                <div class="virtual-spacer-top"></div>
                                <div class="virtual-items" tabindex="0" role="tree"></div>
                                <div class="virtual-spacer-bottom"></div>
                            </div>
                        </div>
                    </div>

                    <!-- Empty state -->
                    <div class="diff-empty-state" style="display: none;">
                        <div class="empty-content">
                            <svg class="empty-icon" viewBox="0 0 24 24">
                                <path d="M13 9h5.5L13 3.5V9M6 2h8l6 6v12c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2z"/>
                            </svg>
                            <h3>No differences found</h3>
                            <p>The selected snapshots are identical</p>
                        </div>
                    </div>

                    <!-- Loading state -->
                    <div class="diff-loading-state" style="display: none;">
                        <div class="loading-spinner"></div>
                        <p>Computing differences...</p>
                    </div>
                </div>
            </div>
        `;

        // Cache DOM elements
        this.cacheElements();
    }

    /**
     * Cache DOM elements for better performance
     */
    cacheElements() {
        const container = this.container.querySelector('.diff-viewer-container');

        this.elements = {
            container,
            filters: container.querySelector('.diff-filters'),
            filterCheckboxes: container.querySelectorAll('[data-filter]'),
            filterCounts: container.querySelectorAll('[data-count]'),
            viewModeInputs: container.querySelectorAll('input[name="view-mode"]'),
            sideBySideView: container.querySelector('.diff-side-by-side'),
            unifiedView: container.querySelector('.diff-unified'),
            emptyState: container.querySelector('.diff-empty-state'),
            loadingState: container.querySelector('.diff-loading-state'),
            virtualContainers: container.querySelectorAll('.virtual-container'),
            virtualItems: container.querySelectorAll('.virtual-items'),
            snapshotInfo: container.querySelectorAll('.snapshot-info')
        };
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Filter controls
        this.elements.filterCheckboxes.forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                this.handleFilterChange(e.target.dataset.filter, e.target.checked);
            });
        });

        // Filter actions
        this.elements.filters.addEventListener('click', (e) => {
            const action = e.target.dataset.action;
            if (action) {
                this.handleFilterAction(action);
            }
        });

        // View mode changes
        this.elements.viewModeInputs.forEach(input => {
            input.addEventListener('change', (e) => {
                if (e.target.checked) {
                    this.setViewMode(e.target.value);
                }
            });
        });

        // Virtual scrolling
        this.elements.virtualItems.forEach(container => {
            container.addEventListener('scroll', (e) => {
                this.handleScroll(e.target);
            });
        });

        // Keyboard navigation
        this.elements.virtualItems.forEach(container => {
            container.addEventListener('keydown', (e) => {
                this.handleKeyNavigation(e);
            });
        });

        // Node expansion/collapse
        this.container.addEventListener('click', (e) => {
            if (e.target.matches('.tree-node-toggle')) {
                this.toggleNode(e.target.closest('.tree-node'));
            }
        });
    }

    /**
     * Setup resize observer for virtual scrolling
     */
    setupResizeObserver() {
        if ('ResizeObserver' in window) {
            this.resizeObserver = new ResizeObserver(entries => {
                for (const entry of entries) {
                    this.updateVirtualScrolling();
                }
            });

            this.elements.virtualItems.forEach(container => {
                this.resizeObserver.observe(container);
            });
        }
    }

    /**
     * Set the diff data to display
     * @param {Object} diffResult - Diff computation result from Phase 3
     */
    setDiff(diffResult) {
        this.showLoading();

        // Process diff data
        this.currentDiff = this.processDiffData(diffResult);

        // Update filter counts
        this.updateFilterCounts();

        // Update snapshot info
        this.updateSnapshotInfo();

        // Apply filters and render
        this.applyFilters();

        this.hideLoading();
    }

    /**
     * Process raw diff data into renderable format
     * @param {Object} diffResult - Raw diff result
     * @returns {Object} Processed diff data
     */
    processDiffData(diffResult) {
        if (!diffResult || !diffResult.changes) {
            return null;
        }

        // Group changes by type
        const changesByType = {
            added: [],
            removed: [],
            modified: [],
            moved: []
        };

        // Build tree structure with changes
        const treeNodes = this.buildTreeWithChanges(diffResult);

        // Calculate statistics
        diffResult.changes.forEach(change => {
            const type = change.type.toLowerCase();
            if (changesByType[type]) {
                changesByType[type].push(change);
            }
        });

        return {
            original: diffResult,
            tree: treeNodes,
            changesByType,
            summary: diffResult.summary,
            metadata: diffResult.metadata
        };
    }

    /**
     * Build tree structure with integrated changes
     * @param {Object} diffResult - Diff result
     * @returns {Array} Tree nodes with change information
     */
    buildTreeWithChanges(diffResult) {
        const nodes = [];
        const changeMap = new Map();

        // Index changes by path
        diffResult.changes.forEach(change => {
            const pathKey = this.getPathKey(change.path);
            changeMap.set(pathKey, change);
        });

        // Build tree from before/after snapshots
        if (this.options.viewMode === 'side-by-side') {
            return this.buildSideBySideTree(diffResult, changeMap);
        } else {
            return this.buildUnifiedTree(diffResult, changeMap);
        }
    }

    /**
     * Build side-by-side tree structure
     */
    buildSideBySideTree(diffResult, changeMap) {
        // Implementation for side-by-side view
        return {
            before: this.buildTreeSide(diffResult.metadata.oldSnapshot, changeMap, 'before'),
            after: this.buildTreeSide(diffResult.metadata.newSnapshot, changeMap, 'after')
        };
    }

    /**
     * Build unified tree structure
     */
    buildUnifiedTree(diffResult, changeMap) {
        // Implementation for unified view combining both sides
        const unifiedNodes = [];

        diffResult.changes.forEach(change => {
            const node = this.createUnifiedNode(change, changeMap);
            unifiedNodes.push(node);
        });

        return unifiedNodes;
    }

    /**
     * Update filter counts in the UI
     */
    updateFilterCounts() {
        if (!this.currentDiff) return;

        const counts = {
            added: this.currentDiff.changesByType.added.length,
            removed: this.currentDiff.changesByType.removed.length,
            modified: this.currentDiff.changesByType.modified.length,
            moved: this.currentDiff.changesByType.moved.length
        };

        this.elements.filterCounts.forEach(element => {
            const type = element.dataset.count;
            if (counts[type] !== undefined) {
                element.textContent = counts[type];
            }
        });
    }

    /**
     * Update snapshot information display
     */
    updateSnapshotInfo() {
        if (!this.currentDiff || !this.currentDiff.metadata) return;

        const { oldSnapshot, newSnapshot } = this.currentDiff.metadata;

        this.elements.snapshotInfo.forEach(element => {
            const side = element.dataset.side;
            const snapshot = side === 'before' ? oldSnapshot : newSnapshot;

            if (snapshot) {
                element.textContent = `${new Date(snapshot.timestamp).toLocaleTimeString()} - ${snapshot.nodeCount} nodes`;
            }
        });
    }

    /**
     * Apply current filters and update display
     */
    applyFilters() {
        if (!this.currentDiff) return;

        // Get active filters
        const activeFilters = Array.from(this.elements.filterCheckboxes)
            .filter(cb => cb.checked)
            .map(cb => cb.dataset.filter);

        // Filter changes
        this.filteredChanges = this.currentDiff.original.changes.filter(change => {
            return activeFilters.includes(change.type.toLowerCase());
        });

        // Update virtual scrolling
        this.updateVirtualScrolling();

        // Render filtered content
        this.renderDiff();
    }

    /**
     * Render the diff content
     */
    renderDiff() {
        if (!this.currentDiff || this.filteredChanges.length === 0) {
            this.showEmptyState();
            return;
        }

        this.hideEmptyState();

        if (this.options.viewMode === 'side-by-side') {
            this.renderSideBySide();
        } else {
            this.renderUnified();
        }
    }

    /**
     * Render side-by-side view
     */
    renderSideBySide() {
        const beforeContainer = this.elements.sideBySideView.querySelector('[data-side="before"] .virtual-items');
        const afterContainer = this.elements.sideBySideView.querySelector('[data-side="after"] .virtual-items');

        // Render virtual items
        this.renderVirtualItems(beforeContainer, this.currentDiff.tree.before);
        this.renderVirtualItems(afterContainer, this.currentDiff.tree.after);
    }

    /**
     * Render unified view
     */
    renderUnified() {
        const container = this.elements.unifiedView.querySelector('.virtual-items');
        this.renderVirtualItems(container, this.currentDiff.tree);
    }

    /**
     * Render virtual scrolling items
     */
    renderVirtualItems(container, nodes) {
        const { start, end } = this.virtualScrollState.visibleRange;
        const visibleNodes = nodes.slice(start, end);

        container.innerHTML = visibleNodes.map((node, index) =>
            this.renderTreeNode(node, start + index)
        ).join('');

        // Update ARIA properties
        container.setAttribute('aria-setsize', nodes.length);
        container.setAttribute('aria-posinset', start + 1);
    }

    /**
     * Render individual tree node
     */
    renderTreeNode(node, index) {
        const hasChildren = node.children && node.children.length > 0;
        const isExpanded = this.expandedNodes.has(node.id);
        const changeClass = node.change ? `change-${node.change.type.toLowerCase()}` : '';

        return `
            <div class="tree-node ${changeClass}"
                 data-node-id="${node.id}"
                 data-depth="${node.depth}"
                 role="treeitem"
                 aria-expanded="${hasChildren ? isExpanded : null}"
                 aria-level="${node.depth + 1}"
                 aria-setsize="${node.siblings || 1}"
                 aria-posinset="${index + 1}">

                <div class="tree-node-content">
                    ${hasChildren ? `
                        <button class="tree-node-toggle" aria-label="${isExpanded ? 'Collapse' : 'Expand'} node">
                            <svg class="icon" viewBox="0 0 24 24">
                                <path d="${isExpanded ? 'M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z' : 'M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6-1.41-1.41z'}"/>
                            </svg>
                        </button>
                    ` : '<span class="tree-node-spacer"></span>'}

                    <div class="tree-node-info">
                        <span class="tree-node-tag">${node.tagName || node.type}</span>
                        ${node.attributes ? this.renderAttributes(node.attributes) : ''}
                        ${node.change ? this.renderChangeIndicator(node.change) : ''}
                    </div>
                </div>

                ${isExpanded && hasChildren ? `
                    <div class="tree-node-children" role="group">
                        ${node.children.map(child => this.renderTreeNode(child)).join('')}
                    </div>
                ` : ''}
            </div>
        `;
    }

    /**
     * Render node attributes
     */
    renderAttributes(attributes) {
        return Object.entries(attributes)
            .filter(([key, value]) => key !== 'style' && value) // Filter out empty values
            .map(([key, value]) => `
                <span class="tree-node-attr">
                    <span class="attr-name">${key}</span>=<span class="attr-value">"${value}"</span>
                </span>
            `).join('');
    }

    /**
     * Render change indicator
     */
    renderChangeIndicator(change) {
        const type = change.type.toLowerCase();
        const icons = {
            added: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
            removed: 'M19 13H5v-2h14v2z',
            modified: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
            moved: 'M13 17h-2v-6h-2l3-3 3 3h-2v6z'
        };

        return `
            <div class="change-indicator change-${type}" title="${change.type}: ${change.description || ''}">
                <svg class="change-icon" viewBox="0 0 24 24">
                    <path d="${icons[type] || icons.modified}"/>
                </svg>
            </div>
        `;
    }

    /**
     * Handle filter changes
     */
    handleFilterChange(filterType, checked) {
        this.options.filterOptions[`show${filterType.charAt(0).toUpperCase() + filterType.slice(1)}`] = checked;
        this.applyFilters();

        // Announce changes for accessibility
        if (this.options.accessibility.announceChanges) {
            this.announceFilterChange(filterType, checked);
        }
    }

    /**
     * Handle filter actions (expand all, collapse all, etc.)
     */
    handleFilterAction(action) {
        switch (action) {
            case 'expand-all':
                this.expandAll();
                break;
            case 'collapse-all':
                this.collapseAll();
                break;
            case 'reset-filters':
                this.resetFilters();
                break;
        }
    }

    /**
     * Set view mode (side-by-side or unified)
     */
    setViewMode(mode) {
        this.options.viewMode = mode;

        // Update UI visibility
        this.elements.sideBySideView.style.display = mode === 'side-by-side' ? 'flex' : 'none';
        this.elements.unifiedView.style.display = mode === 'unified' ? 'block' : 'none';

        // Re-render with new mode
        if (this.currentDiff) {
            this.renderDiff();
        }
    }

    /**
     * Update virtual scrolling calculations
     */
    updateVirtualScrolling() {
        if (!this.options.enableVirtualScrolling || !this.filteredChanges.length) {
            return;
        }

        const containers = Array.from(this.elements.virtualItems);

        containers.forEach(container => {
            const containerHeight = container.clientHeight;
            const itemHeight = this.virtualScrollState.itemHeight;
            const totalItems = this.filteredChanges.length;

            // Calculate visible range
            const scrollTop = container.scrollTop;
            const startIndex = Math.floor(scrollTop / itemHeight);
            const endIndex = Math.min(
                startIndex + Math.ceil(containerHeight / itemHeight) + 10, // 10 buffer items
                totalItems
            );

            this.virtualScrollState = {
                ...this.virtualScrollState,
                scrollTop,
                containerHeight,
                visibleRange: { start: startIndex, end: endIndex }
            };

            // Update spacers
            const topSpacer = container.parentNode.querySelector('.virtual-spacer-top');
            const bottomSpacer = container.parentNode.querySelector('.virtual-spacer-bottom');

            if (topSpacer && bottomSpacer) {
                topSpacer.style.height = `${startIndex * itemHeight}px`;
                bottomSpacer.style.height = `${(totalItems - endIndex) * itemHeight}px`;
            }
        });
    }

    /**
     * Handle keyboard navigation
     */
    handleKeyNavigation(event) {
        const { key, target } = event;
        const currentNode = target.closest('.tree-node');

        if (!currentNode) return;

        switch (key) {
            case 'ArrowDown':
                event.preventDefault();
                this.focusNextNode(currentNode);
                break;
            case 'ArrowUp':
                event.preventDefault();
                this.focusPreviousNode(currentNode);
                break;
            case 'ArrowRight':
                event.preventDefault();
                this.expandNode(currentNode);
                break;
            case 'ArrowLeft':
                event.preventDefault();
                this.collapseNode(currentNode);
                break;
            case 'Enter':
            case ' ':
                event.preventDefault();
                this.toggleNode(currentNode);
                break;
        }
    }

    /**
     * Toggle node expansion
     */
    toggleNode(node) {
        const nodeId = node.dataset.nodeId;
        const isExpanded = this.expandedNodes.has(nodeId);

        if (isExpanded) {
            this.collapseNode(node);
        } else {
            this.expandNode(node);
        }
    }

    /**
     * Expand node
     */
    expandNode(node) {
        const nodeId = node.dataset.nodeId;
        this.expandedNodes.add(nodeId);
        node.setAttribute('aria-expanded', 'true');
        this.renderDiff();
    }

    /**
     * Collapse node
     */
    collapseNode(node) {
        const nodeId = node.dataset.nodeId;
        this.expandedNodes.delete(nodeId);
        node.setAttribute('aria-expanded', 'false');
        this.renderDiff();
    }

    /**
     * Expand all nodes
     */
    expandAll() {
        if (!this.currentDiff) return;

        // Add all node IDs to expanded set
        this.addAllNodesToExpanded(this.currentDiff.tree);
        this.renderDiff();
    }

    /**
     * Collapse all nodes
     */
    collapseAll() {
        this.expandedNodes.clear();
        this.renderDiff();
    }

    /**
     * Reset filters to default state
     */
    resetFilters() {
        this.elements.filterCheckboxes.forEach(checkbox => {
            checkbox.checked = true;
        });

        this.options.filterOptions = {
            showAdded: true,
            showRemoved: true,
            showModified: true,
            showMoved: true,
            showStyleOnly: false
        };

        this.applyFilters();
    }

    /**
     * Show loading state
     */
    showLoading() {
        this.elements.loadingState.style.display = 'flex';
        this.elements.sideBySideView.style.display = 'none';
        this.elements.unifiedView.style.display = 'none';
        this.elements.emptyState.style.display = 'none';
    }

    /**
     * Hide loading state
     */
    hideLoading() {
        this.elements.loadingState.style.display = 'none';
        const viewDisplay = this.options.viewMode === 'side-by-side' ? 'flex' : 'block';

        if (this.options.viewMode === 'side-by-side') {
            this.elements.sideBySideView.style.display = viewDisplay;
        } else {
            this.elements.unifiedView.style.display = viewDisplay;
        }
    }

    /**
     * Show empty state
     */
    showEmptyState() {
        this.elements.emptyState.style.display = 'flex';
        this.elements.sideBySideView.style.display = 'none';
        this.elements.unifiedView.style.display = 'none';
    }

    /**
     * Hide empty state
     */
    hideEmptyState() {
        this.elements.emptyState.style.display = 'none';
    }

    /**
     * Utility methods
     */
    getPathKey(path) {
        return Array.isArray(path) ? path.join('.') : String(path);
    }

    addAllNodesToExpanded(tree) {
        const traverse = (nodes) => {
            if (Array.isArray(nodes)) {
                nodes.forEach(traverse);
            } else if (nodes && typeof nodes === 'object') {
                if (nodes.id) this.expandedNodes.add(nodes.id);
                if (nodes.children) traverse(nodes.children);
                if (nodes.before) traverse(nodes.before);
                if (nodes.after) traverse(nodes.after);
            }
        };

        traverse(tree);
    }

    announceFilterChange(filterType, checked) {
        const message = `${filterType} changes ${checked ? 'shown' : 'hidden'}`;
        const announcement = document.createElement('div');
        announcement.setAttribute('aria-live', 'polite');
        announcement.setAttribute('aria-atomic', 'true');
        announcement.style.position = 'absolute';
        announcement.style.left = '-10000px';
        announcement.textContent = message;

        document.body.appendChild(announcement);

        setTimeout(() => {
            document.body.removeChild(announcement);
        }, 1000);
    }

    focusNextNode(currentNode) {
        const allNodes = Array.from(this.container.querySelectorAll('.tree-node'));
        const currentIndex = allNodes.indexOf(currentNode);
        const nextNode = allNodes[currentIndex + 1];

        if (nextNode) {
            nextNode.focus();
        }
    }

    focusPreviousNode(currentNode) {
        const allNodes = Array.from(this.container.querySelectorAll('.tree-node'));
        const currentIndex = allNodes.indexOf(currentNode);
        const previousNode = allNodes[currentIndex - 1];

        if (previousNode) {
            previousNode.focus();
        }
    }

    /**
     * Cleanup and destroy the component
     */
    destroy() {
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
        }

        this.listeners.forEach((listener, element) => {
            element.removeEventListener(listener.event, listener.handler);
        });

        this.container.innerHTML = '';
    }
}

// Export for use in other modules
window.DiffViewer = DiffViewer;