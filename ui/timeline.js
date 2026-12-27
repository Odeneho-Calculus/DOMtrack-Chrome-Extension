/**
 * DOMtrack - Timeline Component
 * Manages snapshot timeline with visual representation
 */

class Timeline {
    constructor(container, options = {}) {
        this.container = container;
        this.options = {
            maxSnapshots: 100,
            autoScroll: true,
            showTimestamps: true,
            enableSelection: true,
            groupByTime: true,
            timeFormat: '12h', // '12h' | '24h' | 'relative'
            ...options
        };

        this.snapshots = [];
        this.selectedSnapshots = [];
        this.currentSnapshot = null;
        this.onSelectionChange = null;
        this.onSnapshotClick = null;

        this._initializeTimeline();
        this._bindEvents();
    }

    /**
     * Initialize the timeline UI
     * @private
     */
    _initializeTimeline() {
        this.container.classList.add('timeline-container');
        this.container.innerHTML = `
            <div class="timeline-header">
                <div class="timeline-title">
                    <h3>Snapshots</h3>
                    <span class="snapshot-count">0</span>
                </div>

                <div class="timeline-controls">
                    <button class="timeline-btn" id="clear-timeline" title="Clear All Snapshots">
                        <svg class="icon" viewBox="0 0 24 24">
                            <path d="M19 7v10.5c0 .8-.7 1.5-1.5 1.5h-11c-.8 0-1.5-.7-1.5-1.5V7H19m-2.5-3h-9l-1 1H3v2h18V5h-3.5l-1-1z"/>
                        </svg>
                    </button>

                    <button class="timeline-btn" id="auto-scroll-toggle" title="Toggle Auto-scroll">
                        <svg class="icon" viewBox="0 0 24 24">
                            <path d="M17,13H7v-2h10V13M12,2A10,10 0 0,0 2,12a10,10 0 0,0 10,10a10,10 0 0,0 10,-10A10,10 0 0,0 12,2Z"/>
                        </svg>
                    </button>

                    <div class="timeline-dropdown">
                        <button class="timeline-btn dropdown-toggle" id="time-format-toggle">
                            <svg class="icon" viewBox="0 0 24 24">
                                <path d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M16.2,16.2L11,13V7H12.5V12.2L17,14.7L16.2,16.2Z"/>
                            </svg>
                        </button>
                        <div class="dropdown-menu">
                            <a href="#" data-format="12h">12-hour</a>
                            <a href="#" data-format="24h">24-hour</a>
                            <a href="#" data-format="relative">Relative</a>
                        </div>
                    </div>
                </div>
            </div>

            <div class="timeline-filters">
                <input type="text" class="filter-input" placeholder="Filter snapshots..." id="filter-input">
                <div class="filter-tags">
                    <button class="filter-tag active" data-filter="all">All</button>
                    <button class="filter-tag" data-filter="manual">Manual</button>
                    <button class="filter-tag" data-filter="auto">Auto</button>
                    <button class="filter-tag" data-filter="major">Major Changes</button>
                </div>
            </div>

            <div class="timeline-content" id="timeline-content">
                <div class="timeline-placeholder">
                    <svg class="placeholder-icon" viewBox="0 0 24 24">
                        <path d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M16.2,16.2L11,13V7H12.5V12.2L17,14.7L16.2,16.2Z"/>
                    </svg>
                    <h4>No Snapshots</h4>
                    <p>Snapshots will appear here as changes are detected</p>
                </div>
            </div>

            <div class="timeline-footer">
                <div class="selection-info">
                    <span id="selection-info">No selection</span>
                    <button class="btn-compare" id="compare-snapshots" disabled>
                        Compare Selected
                    </button>
                </div>
            </div>
        `;
    }

    /**
     * Bind timeline events
     * @private
     */
    _bindEvents() {
        // Control buttons
        this.container.addEventListener('click', (e) => {
            const target = e.target.closest('button, a');
            if (!target) return;

            switch (target.id) {
                case 'clear-timeline':
                    this.clear();
                    break;
                case 'auto-scroll-toggle':
                    this.toggleAutoScroll();
                    break;
                case 'compare-snapshots':
                    this._compareSelectedSnapshots();
                    break;
            }

            // Handle filter tags
            if (target.classList.contains('filter-tag')) {
                this._setFilter(target.dataset.filter);
            }

            // Handle time format dropdown
            if (target.dataset.format) {
                this.setTimeFormat(target.dataset.format);
            }

            // Handle snapshot selection
            if (target.closest('.timeline-item')) {
                const item = target.closest('.timeline-item');
                const snapshotId = item.dataset.snapshotId;
                this._handleSnapshotClick(snapshotId, e);
            }
        });

        // Filter input
        const filterInput = this.container.querySelector('#filter-input');
        filterInput.addEventListener('input', (e) => {
            this._filterSnapshots(e.target.value);
        });

        // Keyboard shortcuts
        this.container.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.clearSelection();
            } else if (e.key === 'Delete') {
                this._deleteSelectedSnapshots();
            }
        });
    }

    /**
     * Add a new snapshot to the timeline
     * @param {Object} snapshot - Snapshot data
     */
    addSnapshot(snapshot) {
        // Ensure snapshot has required properties
        const normalizedSnapshot = {
            id: snapshot.id || this._generateSnapshotId(),
            timestamp: snapshot.timestamp || Date.now(),
            url: snapshot.url || window.location.href,
            title: snapshot.title || document.title,
            type: snapshot.type || 'auto', // 'manual' | 'auto'
            changeCount: snapshot.changeCount || 0,
            isBaseline: snapshot.isBaseline || false,
            metadata: snapshot.metadata || {},
            ...snapshot
        };

        this.snapshots.push(normalizedSnapshot);

        // Limit snapshots if necessary
        if (this.snapshots.length > this.options.maxSnapshots) {
            this.snapshots = this.snapshots.slice(-this.options.maxSnapshots);
        }

        this._renderTimeline();

        if (this.options.autoScroll) {
            this._scrollToLatest();
        }

        this._updateSnapshotCount();
    }

    /**
     * Remove a snapshot from the timeline
     * @param {string} snapshotId
     */
    removeSnapshot(snapshotId) {
        this.snapshots = this.snapshots.filter(s => s.id !== snapshotId);
        this.selectedSnapshots = this.selectedSnapshots.filter(id => id !== snapshotId);

        this._renderTimeline();
        this._updateSelectionInfo();
        this._updateSnapshotCount();
    }

    /**
     * Clear all snapshots
     */
    clear() {
        this.snapshots = [];
        this.selectedSnapshots = [];
        this.currentSnapshot = null;

        this._renderTimeline();
        this._updateSelectionInfo();
        this._updateSnapshotCount();
    }

    /**
     * Render the complete timeline
     * @private
     */
    _renderTimeline() {
        const content = this.container.querySelector('#timeline-content');

        if (this.snapshots.length === 0) {
            content.innerHTML = `
                <div class="timeline-placeholder">
                    <svg class="placeholder-icon" viewBox="0 0 24 24">
                        <path d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M16.2,16.2L11,13V7H12.5V12.2L17,14.7L16.2,16.2Z"/>
                    </svg>
                    <h4>No Snapshots</h4>
                    <p>Snapshots will appear here as changes are detected</p>
                </div>
            `;
            return;
        }

        const groupedSnapshots = this.options.groupByTime ?
            this._groupSnapshotsByTime(this.snapshots) :
            { 'All': this.snapshots };

        let html = '<div class="timeline-list">';

        for (const [groupName, snapshots] of Object.entries(groupedSnapshots)) {
            if (this.options.groupByTime && Object.keys(groupedSnapshots).length > 1) {
                html += `
                    <div class="timeline-group">
                        <div class="group-header">
                            <h4>${groupName}</h4>
                            <span class="group-count">${snapshots.length}</span>
                        </div>
                        <div class="group-content">
                            ${snapshots.map(s => this._renderSnapshotItem(s)).join('')}
                        </div>
                    </div>
                `;
            } else {
                html += snapshots.map(s => this._renderSnapshotItem(s)).join('');
            }
        }

        html += '</div>';
        content.innerHTML = html;
    }

    /**
     * Render a single snapshot item
     * @private
     */
    _renderSnapshotItem(snapshot) {
        const isSelected = this.selectedSnapshots.includes(snapshot.id);
        const isCurrent = this.currentSnapshot === snapshot.id;
        const time = this._formatTime(snapshot.timestamp);

        const changeIndicator = this._getChangeIndicator(snapshot.changeCount);

        return `
            <div class="timeline-item ${isSelected ? 'selected' : ''} ${isCurrent ? 'current' : ''} ${snapshot.type}"
                 data-snapshot-id="${snapshot.id}"
                 data-timestamp="${snapshot.timestamp}"
                 tabindex="0">

                <div class="timeline-marker">
                    <div class="marker-dot ${snapshot.isBaseline ? 'baseline' : ''}"></div>
                    <div class="marker-line"></div>
                </div>

                <div class="timeline-content-item">
                    <div class="snapshot-header">
                        <div class="snapshot-time">${time}</div>
                        <div class="snapshot-type">${snapshot.type}</div>
                        ${changeIndicator}
                    </div>

                    <div class="snapshot-info">
                        <div class="snapshot-title" title="${this._escapeHtml(snapshot.title)}">
                            ${this._truncateText(snapshot.title, 40)}
                        </div>
                        <div class="snapshot-url" title="${this._escapeHtml(snapshot.url)}">
                            ${this._truncateText(snapshot.url, 50)}
                        </div>
                    </div>

                    ${snapshot.changeCount > 0 ? `
                        <div class="snapshot-changes">
                            <span class="change-count">${snapshot.changeCount} changes</span>
                        </div>
                    ` : ''}

                    <div class="snapshot-actions">
                        <button class="action-btn" title="View Details">
                            <svg class="icon" viewBox="0 0 24 24">
                                <path d="M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17M12,4.5C7,4.5 2.73,7.61 1,12C2.73,16.39 7,19.5 12,19.5C17,19.5 21.27,16.39 23,12C21.27,7.61 17,4.5 12,4.5Z"/>
                            </svg>
                        </button>

                        <button class="action-btn" title="Delete">
                            <svg class="icon" viewBox="0 0 24 24">
                                <path d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/>
                            </svg>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * Handle snapshot click events
     * @private
     */
    _handleSnapshotClick(snapshotId, event) {
        if (event.ctrlKey || event.metaKey) {
            // Multi-select with Ctrl/Cmd
            this._toggleSnapshotSelection(snapshotId);
        } else if (event.shiftKey && this.selectedSnapshots.length > 0) {
            // Range select with Shift
            this._selectSnapshotRange(snapshotId);
        } else {
            // Single select
            this._selectSnapshot(snapshotId);
        }

        if (this.onSnapshotClick) {
            const snapshot = this.snapshots.find(s => s.id === snapshotId);
            this.onSnapshotClick(snapshot, this.selectedSnapshots);
        }
    }

    /**
     * Select a single snapshot
     * @private
     */
    _selectSnapshot(snapshotId) {
        this.selectedSnapshots = [snapshotId];
        this.currentSnapshot = snapshotId;
        this._updateUI();
        this._updateSelectionInfo();

        if (this.onSelectionChange) {
            this.onSelectionChange(this.selectedSnapshots);
        }
    }

    /**
     * Toggle snapshot selection
     * @private
     */
    _toggleSnapshotSelection(snapshotId) {
        const index = this.selectedSnapshots.indexOf(snapshotId);

        if (index >= 0) {
            this.selectedSnapshots.splice(index, 1);
        } else {
            this.selectedSnapshots.push(snapshotId);
        }

        this._updateUI();
        this._updateSelectionInfo();

        if (this.onSelectionChange) {
            this.onSelectionChange(this.selectedSnapshots);
        }
    }

    /**
     * Select range of snapshots
     * @private
     */
    _selectSnapshotRange(endSnapshotId) {
        if (this.selectedSnapshots.length === 0) {
            this._selectSnapshot(endSnapshotId);
            return;
        }

        const startSnapshot = this.selectedSnapshots[this.selectedSnapshots.length - 1];
        const startIndex = this.snapshots.findIndex(s => s.id === startSnapshot);
        const endIndex = this.snapshots.findIndex(s => s.id === endSnapshotId);

        const minIndex = Math.min(startIndex, endIndex);
        const maxIndex = Math.max(startIndex, endIndex);

        this.selectedSnapshots = this.snapshots
            .slice(minIndex, maxIndex + 1)
            .map(s => s.id);

        this._updateUI();
        this._updateSelectionInfo();

        if (this.onSelectionChange) {
            this.onSelectionChange(this.selectedSnapshots);
        }
    }

    /**
     * Clear all selections
     */
    clearSelection() {
        this.selectedSnapshots = [];
        this.currentSnapshot = null;
        this._updateUI();
        this._updateSelectionInfo();

        if (this.onSelectionChange) {
            this.onSelectionChange(this.selectedSnapshots);
        }
    }

    /**
     * Get selected snapshots data
     */
    getSelectedSnapshots() {
        return this.selectedSnapshots.map(id =>
            this.snapshots.find(s => s.id === id)
        ).filter(Boolean);
    }

    /**
     * Set time format
     */
    setTimeFormat(format) {
        this.options.timeFormat = format;
        this._renderTimeline();
    }

    /**
     * Toggle auto-scroll
     */
    toggleAutoScroll() {
        this.options.autoScroll = !this.options.autoScroll;

        const btn = this.container.querySelector('#auto-scroll-toggle');
        btn.classList.toggle('active', this.options.autoScroll);
    }

    /**
     * Helper methods
     * @private
     */
    _generateSnapshotId() {
        return `snapshot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    _formatTime(timestamp) {
        const date = new Date(timestamp);

        switch (this.options.timeFormat) {
            case '24h':
                return date.toLocaleTimeString('en-US', { hour12: false });
            case 'relative':
                return this._formatRelativeTime(timestamp);
            default:
                return date.toLocaleTimeString('en-US', { hour12: true });
        }
    }

    _formatRelativeTime(timestamp) {
        const now = Date.now();
        const diff = now - timestamp;

        if (diff < 60000) return 'Just now';
        if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
        return `${Math.floor(diff / 86400000)}d ago`;
    }

    _getChangeIndicator(changeCount) {
        if (changeCount === 0) {
            return '<div class="change-indicator no-changes"></div>';
        } else if (changeCount < 5) {
            return '<div class="change-indicator minor-changes"></div>';
        } else if (changeCount < 20) {
            return '<div class="change-indicator moderate-changes"></div>';
        } else {
            return '<div class="change-indicator major-changes"></div>';
        }
    }

    _groupSnapshotsByTime(snapshots) {
        const groups = {};
        const now = new Date();

        for (const snapshot of snapshots) {
            const date = new Date(snapshot.timestamp);
            const diffHours = (now - date) / (1000 * 60 * 60);

            let groupName;
            if (diffHours < 1) {
                groupName = 'Last Hour';
            } else if (diffHours < 24) {
                groupName = 'Today';
            } else if (diffHours < 48) {
                groupName = 'Yesterday';
            } else {
                groupName = date.toLocaleDateString();
            }

            if (!groups[groupName]) {
                groups[groupName] = [];
            }
            groups[groupName].push(snapshot);
        }

        return groups;
    }

    _updateUI() {
        this.container.querySelectorAll('.timeline-item').forEach(item => {
            const snapshotId = item.dataset.snapshotId;
            item.classList.toggle('selected', this.selectedSnapshots.includes(snapshotId));
            item.classList.toggle('current', this.currentSnapshot === snapshotId);
        });
    }

    _updateSelectionInfo() {
        const infoElement = this.container.querySelector('#selection-info');
        const compareBtn = this.container.querySelector('#compare-snapshots');

        const count = this.selectedSnapshots.length;

        if (count === 0) {
            infoElement.textContent = 'No selection';
            compareBtn.disabled = true;
        } else if (count === 1) {
            infoElement.textContent = '1 snapshot selected';
            compareBtn.disabled = true;
        } else {
            infoElement.textContent = `${count} snapshots selected`;
            compareBtn.disabled = false;
        }
    }

    _updateSnapshotCount() {
        const countElement = this.container.querySelector('.snapshot-count');
        countElement.textContent = this.snapshots.length;
    }

    _scrollToLatest() {
        const content = this.container.querySelector('#timeline-content');
        content.scrollTop = content.scrollHeight;
    }

    _setFilter(filterType) {
        // Update active filter button
        this.container.querySelectorAll('.filter-tag').forEach(tag => {
            tag.classList.toggle('active', tag.dataset.filter === filterType);
        });

        // Apply filter logic here
        // This would be implemented based on specific filtering requirements
    }

    _filterSnapshots(query) {
        // Implement text-based filtering
        // This would filter snapshots based on title, URL, or other properties
    }

    _compareSelectedSnapshots() {
        if (this.selectedSnapshots.length >= 2) {
            const snapshots = this.getSelectedSnapshots();
            // Emit comparison event or call callback
            if (this.onCompareSnapshots) {
                this.onCompareSnapshots(snapshots);
            }
        }
    }

    _deleteSelectedSnapshots() {
        for (const snapshotId of this.selectedSnapshots) {
            this.removeSnapshot(snapshotId);
        }
        this.clearSelection();
    }

    _truncateText(text, maxLength) {
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength) + '...';
    }

    _escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Destroy the timeline
     */
    destroy() {
        this.container.innerHTML = '';
        this.container.classList.remove('timeline-container');
        this.snapshots = [];
        this.selectedSnapshots = [];
        this.currentSnapshot = null;
    }
}

// Export for use in Chrome extension context
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Timeline;
} else {
    window.Timeline = Timeline;
}