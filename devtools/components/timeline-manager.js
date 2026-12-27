/**
 * DOMtrack - Timeline Manager Component
 * Phase 4: DevTools Panel UI - Interactive timeline with snapshot management
 */

class TimelineManager {
    constructor(container, options = {}) {
        this.container = container;
        this.options = {
            maxSnapshots: 100,
            autoScroll: true,
            showThumbnails: true,
            groupBySession: true,
            enableLabeling: true,
            enableBookmarks: true,
            animationDuration: 250,
            ...options
        };

        // State
        this.snapshots = [];
        this.selectedSnapshots = { before: null, after: null };
        this.bookmarks = new Set();
        this.labels = new Map();
        this.currentSession = null;
        this.isDragging = false;
        this.dragState = null;

        // Events
        this.eventCallbacks = {
            onSnapshotSelect: null,
            onSnapshotCompare: null,
            onSnapshotLabel: null,
            onSnapshotBookmark: null,
            onSnapshotDelete: null
        };

        // DOM elements cache
        this.elements = {};

        // Initialize
        this.initialize();
    }

    /**
     * Initialize the timeline manager
     */
    initialize() {
        this.createDOM();
        this.setupEventListeners();
        this.setupIntersectionObserver();
        this.loadStoredData();

        console.log('TimelineManager initialized');
    }

    /**
     * Create the DOM structure
     */
    createDOM() {
        this.container.innerHTML = `
            <div class="timeline-manager">
                <!-- Timeline Header -->
                <div class="timeline-header">
                    <div class="timeline-title">
                        <h3>Timeline</h3>
                        <span class="timeline-count">0 snapshots</span>
                    </div>

                    <div class="timeline-controls">
                        <button class="btn btn-icon timeline-search" title="Search timeline" aria-label="Search timeline">
                            <svg class="icon" viewBox="0 0 24 24">
                                <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
                            </svg>
                        </button>

                        <button class="btn btn-icon timeline-filter" title="Filter snapshots" aria-label="Filter snapshots">
                            <svg class="icon" viewBox="0 0 24 24">
                                <path d="M14 12v7.88c.04.3-.06.62-.29.83a.996.996 0 01-1.41 0L10.3 18.71c-.23-.21-.33-.53-.29-.83V12H3.21l.69-1.03L9.47 5.5c.38-.52.72-.52 1.06 0l5.57 5.47.69 1.03H14z"/>
                            </svg>
                        </button>

                        <div class="timeline-options-dropdown">
                            <button class="btn btn-icon timeline-options" title="Timeline options" aria-label="Timeline options">
                                <svg class="icon" viewBox="0 0 24 24">
                                    <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/>
                            </svg>
                        </button>

                            <div class="dropdown-content">
                                <label class="dropdown-option">
                                    <input type="checkbox" id="show-thumbnails" checked>
                                    <span>Show thumbnails</span>
                                </label>
                                <label class="dropdown-option">
                                    <input type="checkbox" id="group-by-session" checked>
                                    <span>Group by session</span>
                                </label>
                                <label class="dropdown-option">
                                    <input type="checkbox" id="auto-scroll" checked>
                                    <span>Auto-scroll to new</span>
                                </label>
                                <div class="dropdown-divider"></div>
                                <button class="dropdown-action" data-action="clear-all">Clear all snapshots</button>
                                <button class="dropdown-action" data-action="export-timeline">Export timeline</button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Search Bar (initially hidden) -->
                <div class="timeline-search-bar" style="display: none;">
                    <input type="text" class="timeline-search-input" placeholder="Search snapshots..." aria-label="Search snapshots">
                    <button class="btn btn-icon search-clear" title="Clear search">
                        <svg class="icon" viewBox="0 0 24 24">
                            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                        </svg>
                    </button>
                </div>

                <!-- Timeline Content -->
                <div class="timeline-content">
                    <!-- Empty State -->
                    <div class="timeline-empty" style="display: block;">
                        <div class="empty-content">
                            <svg class="empty-icon" viewBox="0 0 24 24">
                                <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8z"/>
                                <path d="M12.5 7H11v6l5.25 3.15.75-1.23-4.5-2.67z"/>
                            </svg>
                            <h4>No snapshots yet</h4>
                            <p>Capture your first DOM snapshot to get started</p>
                        </div>
                    </div>

                    <!-- Timeline Items Container -->
                    <div class="timeline-items" role="list" aria-label="Snapshot timeline">
                        <!-- Timeline items will be inserted here -->
                    </div>
                </div>

                <!-- Comparison Selection UI -->
                <div class="comparison-selector">
                    <div class="comparison-info">
                        <div class="comparison-slot before">
                            <span class="slot-label">Before</span>
                            <span class="slot-content">No snapshot selected</span>
                            <button class="btn btn-icon slot-clear" style="display: none;" title="Clear selection">
                                <svg class="icon" viewBox="0 0 24 24">
                                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                                </svg>
                            </button>
                        </div>

                        <div class="comparison-vs">
                            <svg class="icon" viewBox="0 0 24 24">
                                <path d="M9.5 3A6.5 6.5 0 003 9.5v5A6.5 6.5 0 009.5 21h5a6.5 6.5 0 006.5-6.5v-5A6.5 6.5 0 0014.5 3h-5zM11 7h2v2h-2V7zm0 4h2v6h-2v-6z"/>
                            </svg>
                        </div>

                        <div class="comparison-slot after">
                            <span class="slot-label">After</span>
                            <span class="slot-content">No snapshot selected</span>
                            <button class="btn btn-icon slot-clear" style="display: none;" title="Clear selection">
                                <svg class="icon" viewBox="0 0 24 24">
                                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                                </svg>
                            </button>
                        </div>
                    </div>

                    <button class="btn btn-primary compare-snapshots" disabled>
                        Compare Selected Snapshots
                    </button>
                </div>

                <!-- Context Menu -->
                <div class="timeline-context-menu" style="display: none;">
                    <button class="context-item" data-action="select-before">Select as "Before"</button>
                    <button class="context-item" data-action="select-after">Select as "After"</button>
                    <div class="context-divider"></div>
                    <button class="context-item" data-action="label">Add Label</button>
                    <button class="context-item" data-action="bookmark">Toggle Bookmark</button>
                    <div class="context-divider"></div>
                    <button class="context-item" data-action="export">Export Snapshot</button>
                    <button class="context-item danger" data-action="delete">Delete Snapshot</button>
                </div>

                <!-- Label Dialog -->
                <div class="label-dialog" style="display: none;">
                    <div class="dialog-overlay"></div>
                    <div class="dialog-content">
                        <div class="dialog-header">
                            <h4>Add Label</h4>
                            <button class="btn btn-icon dialog-close">
                                <svg class="icon" viewBox="0 0 24 24">
                                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                                </svg>
                            </button>
                        </div>
                        <div class="dialog-body">
                            <input type="text" class="label-input" placeholder="Enter label text..." maxlength="100">
                            <div class="color-picker">
                                <span class="color-option" data-color="default"></span>
                                <span class="color-option" data-color="blue"></span>
                                <span class="color-option" data-color="green"></span>
                                <span class="color-option" data-color="yellow"></span>
                                <span class="color-option" data-color="red"></span>
                                <span class="color-option" data-color="purple"></span>
                            </div>
                        </div>
                        <div class="dialog-actions">
                            <button class="btn btn-secondary dialog-cancel">Cancel</button>
                            <button class="btn btn-primary dialog-save">Save Label</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        this.cacheElements();
    }

    /**
     * Cache DOM elements
     */
    cacheElements() {
        const root = this.container.querySelector('.timeline-manager');

        this.elements = {
            root,
            timelineCount: root.querySelector('.timeline-count'),
            timelineItems: root.querySelector('.timeline-items'),
            timelineEmpty: root.querySelector('.timeline-empty'),
            searchBar: root.querySelector('.timeline-search-bar'),
            searchInput: root.querySelector('.timeline-search-input'),
            comparisonSelector: root.querySelector('.comparison-selector'),
            comparisonSlots: {
                before: root.querySelector('.comparison-slot.before'),
                after: root.querySelector('.comparison-slot.after')
            },
            compareButton: root.querySelector('.compare-snapshots'),
            contextMenu: root.querySelector('.timeline-context-menu'),
            labelDialog: root.querySelector('.label-dialog'),
            labelInput: root.querySelector('.label-input'),
            colorPicker: root.querySelector('.color-picker')
        };
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Timeline controls
        this.container.addEventListener('click', this.handleTimelineClick.bind(this));
        this.container.addEventListener('contextmenu', this.handleContextMenu.bind(this));

        // Search functionality
        this.elements.searchInput.addEventListener('input', this.handleSearch.bind(this));

        // Drag and drop for comparison
        this.setupDragAndDrop();

        // Keyboard navigation
        this.elements.timelineItems.addEventListener('keydown', this.handleKeyboardNavigation.bind(this));

        // Comparison controls
        this.elements.compareButton.addEventListener('click', this.handleCompareSnapshots.bind(this));

        // Label dialog
        this.setupLabelDialog();

        // Outside click to close menus
        document.addEventListener('click', this.handleOutsideClick.bind(this));
    }

    /**
     * Setup intersection observer for lazy loading thumbnails
     */
    setupIntersectionObserver() {
        if ('IntersectionObserver' in window) {
            this.thumbnailObserver = new IntersectionObserver(
                (entries) => {
                    entries.forEach(entry => {
                        if (entry.isIntersecting) {
                            this.loadThumbnail(entry.target);
                        }
                    });
                },
                { rootMargin: '50px' }
            );
        }
    }

    /**
     * Add a new snapshot to the timeline
     * @param {Object} snapshot - Snapshot data
     */
    addSnapshot(snapshot) {
        // Process snapshot data
        const processedSnapshot = this.processSnapshot(snapshot);

        // Add to snapshots array
        this.snapshots.push(processedSnapshot);

        // Maintain max snapshots limit
        if (this.snapshots.length > this.options.maxSnapshots) {
            const removed = this.snapshots.shift();
            this.removeSnapshotFromDOM(removed.id);
        }

        // Update UI
        this.renderSnapshot(processedSnapshot);
        this.updateTimelineCount();
        this.hideEmptyState();

        // Auto-scroll to new snapshot
        if (this.options.autoScroll) {
            this.scrollToSnapshot(processedSnapshot.id);
        }

        // Store to local storage
        this.saveToStorage();

        return processedSnapshot.id;
    }

    /**
     * Process raw snapshot data
     * @param {Object} snapshot - Raw snapshot data
     * @returns {Object} Processed snapshot
     */
    processSnapshot(snapshot) {
        const processed = {
            id: snapshot.id || `snapshot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            timestamp: snapshot.timestamp || Date.now(),
            url: snapshot.url || window.location.href,
            title: snapshot.title || document.title,
            nodeCount: snapshot.nodeCount || 0,
            framework: snapshot.framework || null,
            session: this.currentSession || this.generateSessionId(),
            thumbnail: null,
            data: snapshot,
            metadata: {
                userAgent: navigator.userAgent,
                viewport: {
                    width: window.innerWidth,
                    height: window.innerHeight
                },
                performance: snapshot.performance || null
            }
        };

        // Generate thumbnail if enabled
        if (this.options.showThumbnails) {
            this.generateThumbnail(processed);
        }

        return processed;
    }

    /**
     * Render a snapshot in the timeline
     * @param {Object} snapshot - Processed snapshot data
     */
    renderSnapshot(snapshot) {
        const timelineItem = this.createTimelineItem(snapshot);

        // Insert in chronological order
        const existingItems = Array.from(this.elements.timelineItems.children);
        const insertIndex = existingItems.findIndex(item => {
            const itemTimestamp = parseInt(item.dataset.timestamp);
            return snapshot.timestamp > itemTimestamp;
        });

        if (insertIndex === -1) {
            this.elements.timelineItems.appendChild(timelineItem);
        } else {
            this.elements.timelineItems.insertBefore(timelineItem, existingItems[insertIndex]);
        }

        // Setup thumbnail observer if enabled
        if (this.thumbnailObserver && snapshot.thumbnail) {
            const thumbnailElement = timelineItem.querySelector('.timeline-thumbnail');
            if (thumbnailElement) {
                this.thumbnailObserver.observe(thumbnailElement);
            }
        }
    }

    /**
     * Create timeline item HTML
     * @param {Object} snapshot - Snapshot data
     * @returns {HTMLElement} Timeline item element
     */
    createTimelineItem(snapshot) {
        const item = document.createElement('div');
        item.className = 'timeline-item';
        item.dataset.snapshotId = snapshot.id;
        item.dataset.timestamp = snapshot.timestamp;
        item.setAttribute('role', 'listitem');
        item.setAttribute('tabindex', '0');

        const isBookmarked = this.bookmarks.has(snapshot.id);
        const label = this.labels.get(snapshot.id);
        const timeString = new Date(snapshot.timestamp).toLocaleTimeString();
        const dateString = new Date(snapshot.timestamp).toLocaleDateString();

        item.innerHTML = `
            <div class="timeline-item-content">
                <!-- Selection Indicators -->
                <div class="timeline-selections">
                    <span class="selection-indicator before" title="Selected as Before"></span>
                    <span class="selection-indicator after" title="Selected as After"></span>
                </div>

                <!-- Thumbnail -->
                ${this.options.showThumbnails ? `
                    <div class="timeline-thumbnail" data-snapshot-id="${snapshot.id}">
                        <div class="thumbnail-placeholder">
                            <svg class="icon" viewBox="0 0 24 24">
                                <path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6z"/>
                            </svg>
                        </div>
                    </div>
                ` : ''}

                <!-- Info -->
                <div class="timeline-info">
                    <div class="timeline-primary">
                        <span class="timeline-time">${timeString}</span>
                        <span class="timeline-date">${dateString}</span>
                        ${isBookmarked ? '<span class="bookmark-indicator" title="Bookmarked">⭐</span>' : ''}
                    </div>

                    <div class="timeline-secondary">
                        <span class="timeline-url" title="${snapshot.url}">${this.truncateUrl(snapshot.url)}</span>
                        <span class="timeline-nodes">${snapshot.nodeCount} nodes</span>
                        ${snapshot.framework ? `<span class="timeline-framework">${snapshot.framework}</span>` : ''}
                    </div>

                    ${label ? `
                        <div class="timeline-label" data-color="${label.color}">
                            <span class="label-text">${label.text}</span>
                        </div>
                    ` : ''}
                </div>

                <!-- Actions -->
                <div class="timeline-actions">
                    <button class="btn btn-icon timeline-action" data-action="select" title="Select for comparison">
                        <svg class="icon" viewBox="0 0 24 24">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.58L19 8l-9 9z"/>
                        </svg>
                    </button>

                    <button class="btn btn-icon timeline-action" data-action="more" title="More options">
                        <svg class="icon" viewBox="0 0 24 24">
                            <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/>
                        </svg>
                    </button>
                </div>
            </div>
        `;

        return item;
    }

    /**
     * Handle timeline click events
     */
    handleTimelineClick(event) {
        const action = event.target.dataset.action;
        const timelineItem = event.target.closest('.timeline-item');

        if (!timelineItem) return;

        const snapshotId = timelineItem.dataset.snapshotId;

        switch (action) {
            case 'select':
                this.handleSnapshotSelect(snapshotId, event);
                break;
            case 'more':
                this.showContextMenu(event, snapshotId);
                break;
            case 'clear-all':
                this.clearAllSnapshots();
                break;
            case 'export-timeline':
                this.exportTimeline();
                break;
            default:
                // Double-click to quick select
                if (event.detail === 2) {
                    this.handleSnapshotSelect(snapshotId, event);
                }
        }
    }

    /**
     * Handle snapshot selection for comparison
     * @param {string} snapshotId - Snapshot ID
     * @param {Event} event - Click event
     */
    handleSnapshotSelect(snapshotId, event) {
        const snapshot = this.snapshots.find(s => s.id === snapshotId);
        if (!snapshot) return;

        // Determine which slot to fill based on shift key or current selections
        const slot = this.determineComparisonSlot(event);

        this.setComparisonSnapshot(slot, snapshot);
    }

    /**
     * Determine which comparison slot to fill
     * @param {Event} event - Click event
     * @returns {string} 'before' or 'after'
     */
    determineComparisonSlot(event) {
        // If shift key held, always use 'after'
        if (event.shiftKey) return 'after';

        // If no selections, use 'before'
        if (!this.selectedSnapshots.before && !this.selectedSnapshots.after) {
            return 'before';
        }

        // If only 'before' selected, use 'after'
        if (this.selectedSnapshots.before && !this.selectedSnapshots.after) {
            return 'after';
        }

        // If only 'after' selected, use 'before'
        if (!this.selectedSnapshots.before && this.selectedSnapshots.after) {
            return 'before';
        }

        // If both selected, replace 'after'
        return 'after';
    }

    /**
     * Set a snapshot for comparison
     * @param {string} slot - 'before' or 'after'
     * @param {Object} snapshot - Snapshot data
     */
    setComparisonSnapshot(slot, snapshot) {
        // Update selection state
        this.selectedSnapshots[slot] = snapshot;

        // Update UI
        this.updateComparisonSlot(slot, snapshot);
        this.updateTimelineSelections();
        this.updateCompareButton();

        // Trigger callback
        if (this.eventCallbacks.onSnapshotSelect) {
            this.eventCallbacks.onSnapshotSelect(slot, snapshot);
        }
    }

    /**
     * Update comparison slot UI
     * @param {string} slot - 'before' or 'after'
     * @param {Object} snapshot - Snapshot data
     */
    updateComparisonSlot(slot, snapshot) {
        const slotElement = this.elements.comparisonSlots[slot];
        const contentElement = slotElement.querySelector('.slot-content');
        const clearButton = slotElement.querySelector('.slot-clear');

        if (snapshot) {
            const timeString = new Date(snapshot.timestamp).toLocaleTimeString();
            contentElement.textContent = `${timeString} - ${snapshot.nodeCount} nodes`;
            clearButton.style.display = 'block';
            slotElement.classList.add('has-selection');
        } else {
            contentElement.textContent = 'No snapshot selected';
            clearButton.style.display = 'none';
            slotElement.classList.remove('has-selection');
        }
    }

    /**
     * Update timeline item selection indicators
     */
    updateTimelineSelections() {
        // Clear all indicators
        this.elements.timelineItems.querySelectorAll('.selection-indicator').forEach(indicator => {
            indicator.classList.remove('active');
        });

        // Set active indicators
        ['before', 'after'].forEach(slot => {
            const snapshot = this.selectedSnapshots[slot];
            if (snapshot) {
                const item = this.elements.timelineItems.querySelector(`[data-snapshot-id="${snapshot.id}"]`);
                if (item) {
                    const indicator = item.querySelector(`.selection-indicator.${slot}`);
                    indicator.classList.add('active');
                }
            }
        });
    }

    /**
     * Update compare button state
     */
    updateCompareButton() {
        const canCompare = this.selectedSnapshots.before && this.selectedSnapshots.after;
        this.elements.compareButton.disabled = !canCompare;

        if (canCompare) {
            this.elements.compareButton.textContent = 'Compare Selected Snapshots';
        } else {
            this.elements.compareButton.textContent = 'Select two snapshots to compare';
        }
    }

    /**
     * Handle snapshot comparison
     */
    handleCompareSnapshots() {
        if (!this.selectedSnapshots.before || !this.selectedSnapshots.after) {
            return;
        }

        if (this.eventCallbacks.onSnapshotCompare) {
            this.eventCallbacks.onSnapshotCompare(
                this.selectedSnapshots.before,
                this.selectedSnapshots.after
            );
        }
    }

    /**
     * Generate thumbnail for snapshot
     * @param {Object} snapshot - Snapshot data
     */
    async generateThumbnail(snapshot) {
        try {
            // This would typically capture a screenshot of the page
            // For now, we'll create a placeholder
            snapshot.thumbnail = {
                dataUrl: null, // Would be base64 image data
                width: 320,
                height: 240,
                generated: Date.now()
            };
        } catch (error) {
            console.warn('Failed to generate thumbnail:', error);
        }
    }

    /**
     * Load thumbnail when it comes into view
     * @param {HTMLElement} thumbnailElement - Thumbnail DOM element
     */
    loadThumbnail(thumbnailElement) {
        const snapshotId = thumbnailElement.dataset.snapshotId;
        const snapshot = this.snapshots.find(s => s.id === snapshotId);

        if (snapshot && snapshot.thumbnail && snapshot.thumbnail.dataUrl) {
            thumbnailElement.innerHTML = `
                <img src="${snapshot.thumbnail.dataUrl}"
                     alt="Snapshot thumbnail"
                     class="thumbnail-image">
            `;

            this.thumbnailObserver.unobserve(thumbnailElement);
        }
    }

    /**
     * Show context menu
     * @param {Event} event - Right-click event
     * @param {string} snapshotId - Snapshot ID
     */
    showContextMenu(event, snapshotId) {
        event.preventDefault();

        this.contextMenuSnapshotId = snapshotId;

        // Position and show context menu
        const menu = this.elements.contextMenu;
        menu.style.display = 'block';
        menu.style.left = event.pageX + 'px';
        menu.style.top = event.pageY + 'px';

        // Update menu items based on snapshot state
        this.updateContextMenuState(snapshotId);
    }

    /**
     * Update context menu state
     * @param {string} snapshotId - Snapshot ID
     */
    updateContextMenuState(snapshotId) {
        const snapshot = this.snapshots.find(s => s.id === snapshotId);
        if (!snapshot) return;

        const menu = this.elements.contextMenu;
        const bookmarkItem = menu.querySelector('[data-action="bookmark"]');
        const isBookmarked = this.bookmarks.has(snapshotId);

        bookmarkItem.textContent = isBookmarked ? 'Remove Bookmark' : 'Add Bookmark';
    }

    /**
     * Handle context menu actions
     * @param {Event} event - Click event
     */
    handleContextMenu(event) {
        const action = event.target.dataset.action;
        if (!action || !this.contextMenuSnapshotId) return;

        const snapshotId = this.contextMenuSnapshotId;

        switch (action) {
            case 'select-before':
                const beforeSnapshot = this.snapshots.find(s => s.id === snapshotId);
                this.setComparisonSnapshot('before', beforeSnapshot);
                break;
            case 'select-after':
                const afterSnapshot = this.snapshots.find(s => s.id === snapshotId);
                this.setComparisonSnapshot('after', afterSnapshot);
                break;
            case 'label':
                this.showLabelDialog(snapshotId);
                break;
            case 'bookmark':
                this.toggleBookmark(snapshotId);
                break;
            case 'export':
                this.exportSnapshot(snapshotId);
                break;
            case 'delete':
                this.deleteSnapshot(snapshotId);
                break;
        }

        this.hideContextMenu();
    }

    /**
     * Setup drag and drop functionality
     */
    setupDragAndDrop() {
        this.elements.timelineItems.addEventListener('dragstart', (e) => {
            if (e.target.closest('.timeline-item')) {
                const snapshotId = e.target.closest('.timeline-item').dataset.snapshotId;
                e.dataTransfer.setData('text/plain', snapshotId);
                e.dataTransfer.effectAllowed = 'copy';
            }
        });

        // Make timeline items draggable
        this.elements.timelineItems.addEventListener('mousedown', (e) => {
            const item = e.target.closest('.timeline-item');
            if (item) {
                item.setAttribute('draggable', 'true');
            }
        });

        // Setup drop zones for comparison slots
        ['before', 'after'].forEach(slot => {
            const slotElement = this.elements.comparisonSlots[slot];

            slotElement.addEventListener('dragover', (e) => {
                e.preventDefault();
                slotElement.classList.add('drag-over');
            });

            slotElement.addEventListener('dragleave', () => {
                slotElement.classList.remove('drag-over');
            });

            slotElement.addEventListener('drop', (e) => {
                e.preventDefault();
                slotElement.classList.remove('drag-over');

                const snapshotId = e.dataTransfer.getData('text/plain');
                const snapshot = this.snapshots.find(s => s.id === snapshotId);

                if (snapshot) {
                    this.setComparisonSnapshot(slot, snapshot);
                }
            });
        });
    }

    /**
     * Setup label dialog functionality
     */
    setupLabelDialog() {
        const dialog = this.elements.labelDialog;
        const input = this.elements.labelInput;
        const colorPicker = this.elements.colorPicker;

        // Color picker
        colorPicker.addEventListener('click', (e) => {
            if (e.target.classList.contains('color-option')) {
                colorPicker.querySelectorAll('.color-option').forEach(opt => {
                    opt.classList.remove('selected');
                });
                e.target.classList.add('selected');
            }
        });

        // Dialog actions
        dialog.addEventListener('click', (e) => {
            const action = e.target.dataset.action || e.target.className;

            if (action.includes('dialog-close') || action.includes('dialog-cancel') || action.includes('dialog-overlay')) {
                this.hideLabelDialog();
            } else if (action.includes('dialog-save')) {
                this.saveLabelDialog();
            }
        });

        // Enter key to save
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                this.saveLabelDialog();
            } else if (e.key === 'Escape') {
                this.hideLabelDialog();
            }
        });
    }

    /**
     * Update timeline count display
     */
    updateTimelineCount() {
        const count = this.snapshots.length;
        this.elements.timelineCount.textContent = `${count} snapshot${count === 1 ? '' : 's'}`;
    }

    /**
     * Show/hide empty state
     */
    hideEmptyState() {
        this.elements.timelineEmpty.style.display = 'none';
    }

    showEmptyState() {
        this.elements.timelineEmpty.style.display = 'block';
    }

    /**
     * Utility methods
     */
    truncateUrl(url) {
        try {
            const urlObj = new URL(url);
            return urlObj.pathname + urlObj.search;
        } catch {
            return url.length > 50 ? url.substring(0, 47) + '...' : url;
        }
    }

    generateSessionId() {
        return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    scrollToSnapshot(snapshotId) {
        const item = this.elements.timelineItems.querySelector(`[data-snapshot-id="${snapshotId}"]`);
        if (item) {
            item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }

    /**
     * Storage methods
     */
    saveToStorage() {
        try {
            const data = {
                snapshots: this.snapshots.map(s => ({
                    id: s.id,
                    timestamp: s.timestamp,
                    url: s.url,
                    title: s.title,
                    nodeCount: s.nodeCount,
                    framework: s.framework
                })), // Don't store full data, just metadata
                bookmarks: Array.from(this.bookmarks),
                labels: Array.from(this.labels.entries())
            };

            localStorage.setItem('domtrack_timeline', JSON.stringify(data));
        } catch (error) {
            console.warn('Failed to save timeline data:', error);
        }
    }

    loadStoredData() {
        try {
            const stored = localStorage.getItem('domtrack_timeline');
            if (stored) {
                const data = JSON.parse(stored);

                // Restore bookmarks and labels
                if (data.bookmarks) {
                    this.bookmarks = new Set(data.bookmarks);
                }

                if (data.labels) {
                    this.labels = new Map(data.labels);
                }
            }
        } catch (error) {
            console.warn('Failed to load stored timeline data:', error);
        }
    }

    /**
     * Public API methods
     */
    setEventCallback(event, callback) {
        this.eventCallbacks[event] = callback;
    }

    getSelectedSnapshots() {
        return { ...this.selectedSnapshots };
    }

    clearSelection(slot = null) {
        if (slot) {
            this.selectedSnapshots[slot] = null;
            this.updateComparisonSlot(slot, null);
        } else {
            this.selectedSnapshots.before = null;
            this.selectedSnapshots.after = null;
            this.updateComparisonSlot('before', null);
            this.updateComparisonSlot('after', null);
        }

        this.updateTimelineSelections();
        this.updateCompareButton();
    }

    /**
     * Cleanup
     */
    destroy() {
        if (this.thumbnailObserver) {
            this.thumbnailObserver.disconnect();
        }

        this.saveToStorage();
        this.container.innerHTML = '';
    }
}

// Export for use in other modules
window.TimelineManager = TimelineManager;