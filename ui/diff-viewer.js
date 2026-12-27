/**
 * DOMtrack - Diff Viewer
 * Visual diff rendering engine with syntax highlighting
 */

class DiffViewer {
    constructor(container, options = {}) {
        this.container = container;
        this.options = {
            theme: 'dark',
            showLineNumbers: true,
            highlightChanges: true,
            collapseUnchanged: true,
            contextLines: 3,
            wordWrap: false,
            fontSize: '13px',
            fontFamily: 'Consolas, "Courier New", monospace',
            ...options
        };

        this.currentDiff = null;
        this.viewMode = 'side-by-side'; // 'side-by-side' | 'unified' | 'tree'
        this.expandedSections = new Set();

        this._initializeViewer();
        this._bindEvents();
    }

    /**
     * Initialize the diff viewer UI
     * @private
     */
    _initializeViewer() {
        this.container.classList.add('diff-viewer');
        this.container.innerHTML = `
            <div class="diff-toolbar">
                <div class="toolbar-group">
                    <button class="toolbar-btn" id="view-side-by-side" title="Side by Side View">
                        <svg class="icon" viewBox="0 0 24 24">
                            <path d="M3 3h8v18H3V3zm10 0h8v18h-8V3z"/>
                        </svg>
                    </button>
                    <button class="toolbar-btn" id="view-unified" title="Unified View">
                        <svg class="icon" viewBox="0 0 24 24">
                            <path d="M3 3h18v18H3V3zm2 2v14h14V5H5z"/>
                        </svg>
                    </button>
                    <button class="toolbar-btn" id="view-tree" title="Tree View">
                        <svg class="icon" viewBox="0 0 24 24">
                            <path d="M7 14l5-5 5 5H7z"/>
                        </svg>
                    </button>
                </div>

                <div class="toolbar-group">
                    <button class="toolbar-btn" id="collapse-unchanged" title="Collapse Unchanged">
                        <svg class="icon" viewBox="0 0 24 24">
                            <path d="M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z"/>
                        </svg>
                    </button>
                    <button class="toolbar-btn" id="expand-all" title="Expand All">
                        <svg class="icon" viewBox="0 0 24 24">
                            <path d="M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z"/>
                        </svg>
                    </button>
                </div>

                <div class="toolbar-group">
                    <div class="diff-stats" id="diff-stats">
                        <span class="stat added">+0</span>
                        <span class="stat removed">-0</span>
                        <span class="stat modified">~0</span>
                    </div>
                </div>
            </div>

            <div class="diff-content" id="diff-content">
                <div class="diff-placeholder">
                    <svg class="placeholder-icon" viewBox="0 0 24 24">
                        <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z"/>
                    </svg>
                    <h3>No Diff Selected</h3>
                    <p>Select snapshots from the timeline to view differences</p>
                </div>
            </div>
        `;
    }

    /**
     * Bind UI events
     * @private
     */
    _bindEvents() {
        const toolbar = this.container.querySelector('.diff-toolbar');

        toolbar.addEventListener('click', (e) => {
            const btn = e.target.closest('.toolbar-btn');
            if (!btn) return;

            const id = btn.id;

            switch (id) {
                case 'view-side-by-side':
                    this.setViewMode('side-by-side');
                    break;
                case 'view-unified':
                    this.setViewMode('unified');
                    break;
                case 'view-tree':
                    this.setViewMode('tree');
                    break;
                case 'collapse-unchanged':
                    this.collapseUnchanged();
                    break;
                case 'expand-all':
                    this.expandAll();
                    break;
            }
        });

        // Handle section expansion/collapse
        this.container.addEventListener('click', (e) => {
            if (e.target.classList.contains('section-toggle')) {
                const section = e.target.closest('.diff-section');
                const sectionId = section.dataset.sectionId;

                if (this.expandedSections.has(sectionId)) {
                    this.expandedSections.delete(sectionId);
                    section.classList.remove('expanded');
                } else {
                    this.expandedSections.add(sectionId);
                    section.classList.add('expanded');
                }
            }
        });
    }

    /**
     * Render a diff in the viewer
     * @param {Object} diff - Diff data from DOMDiffer
     */
    renderDiff(diff) {
        this.currentDiff = diff;
        this._updateStats(diff.summary);

        const content = this.container.querySelector('#diff-content');

        if (!diff.changes || diff.changes.length === 0) {
            content.innerHTML = `
                <div class="diff-placeholder">
                    <svg class="placeholder-icon" viewBox="0 0 24 24">
                        <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                    </svg>
                    <h3>No Changes</h3>
                    <p>The selected snapshots are identical</p>
                </div>
            `;
            return;
        }

        switch (this.viewMode) {
            case 'side-by-side':
                this._renderSideBySide(diff.changes, content);
                break;
            case 'unified':
                this._renderUnified(diff.changes, content);
                break;
            case 'tree':
                this._renderTree(diff.changes, content);
                break;
        }
    }

    /**
     * Render side-by-side diff view
     * @private
     */
    _renderSideBySide(changes, container) {
        const html = `
            <div class="diff-view side-by-side">
                <div class="diff-pane old">
                    <div class="pane-header">Before</div>
                    <div class="pane-content">
                        ${this._renderChanges(changes, 'old')}
                    </div>
                </div>
                <div class="diff-pane new">
                    <div class="pane-header">After</div>
                    <div class="pane-content">
                        ${this._renderChanges(changes, 'new')}
                    </div>
                </div>
            </div>
        `;

        container.innerHTML = html;
    }

    /**
     * Render unified diff view
     * @private
     */
    _renderUnified(changes, container) {
        const html = `
            <div class="diff-view unified">
                <div class="unified-content">
                    ${this._renderChangesUnified(changes)}
                </div>
            </div>
        `;

        container.innerHTML = html;
    }

    /**
     * Render tree diff view
     * @private
     */
    _renderTree(changes, container) {
        const treeStructure = this._buildTreeStructure(changes);
        const html = `
            <div class="diff-view tree">
                <div class="tree-content">
                    ${this._renderTreeNode(treeStructure)}
                </div>
            </div>
        `;

        container.innerHTML = html;
    }

    /**
     * Render changes for a specific pane
     * @private
     */
    _renderChanges(changes, pane) {
        let html = '';
        let lineNumber = 1;

        for (const change of changes) {
            const changeHtml = this._renderChange(change, pane, lineNumber);
            if (changeHtml) {
                html += changeHtml;
                lineNumber++;
            }
        }

        return html || '<div class="empty-pane">No changes</div>';
    }

    /**
     * Render unified changes
     * @private
     */
    _renderChangesUnified(changes) {
        let html = '';
        let lineNumber = 1;

        for (const change of changes) {
            html += this._renderChangeUnified(change, lineNumber);
            lineNumber++;
        }

        return html || '<div class="empty-content">No changes</div>';
    }

    /**
     * Render a single change
     * @private
     */
    _renderChange(change, pane, lineNumber) {
        const showInPane = this._shouldShowInPane(change, pane);
        if (!showInPane) return '';

        const changeType = this._getChangeTypeForPane(change, pane);
        const value = pane === 'old' ? change.oldValue : change.newValue;
        const path = change.path.join(' > ');

        return `
            <div class="diff-line ${changeType}" data-line="${lineNumber}">
                ${this.options.showLineNumbers ? `<span class="line-number">${lineNumber}</span>` : ''}
                <div class="line-content">
                    <div class="change-path">${path}</div>
                    <div class="change-details">
                        ${this._formatChangeValue(change, value)}
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * Render a single change in unified view
     * @private
     */
    _renderChangeUnified(change, lineNumber) {
        const path = change.path.join(' > ');

        return `
            <div class="diff-change ${change.type}" data-line="${lineNumber}">
                <div class="change-header">
                    <span class="change-type">${change.type}</span>
                    <span class="change-path">${path}</span>
                    <span class="change-timestamp">${new Date(change.timestamp).toLocaleTimeString()}</span>
                </div>
                <div class="change-content">
                    ${this._formatChangeUnified(change)}
                </div>
            </div>
        `;
    }

    /**
     * Build tree structure from changes
     * @private
     */
    _buildTreeStructure(changes) {
        const tree = { children: new Map() };

        for (const change of changes) {
            let current = tree;

            for (const pathPart of change.path) {
                if (!current.children.has(pathPart)) {
                    current.children.set(pathPart, {
                        children: new Map(),
                        changes: []
                    });
                }
                current = current.children.get(pathPart);
            }

            current.changes.push(change);
        }

        return tree;
    }

    /**
     * Render tree node
     * @private
     */
    _renderTreeNode(node, depth = 0, path = []) {
        let html = '';

        // Render changes for this node
        if (node.changes && node.changes.length > 0) {
            for (const change of node.changes) {
                html += `
                    <div class="tree-change ${change.type}" style="padding-left: ${depth * 20}px">
                        <div class="change-icon">${this._getChangeIcon(change.type)}</div>
                        <div class="change-description">
                            ${this._formatTreeChangeDescription(change)}
                        </div>
                    </div>
                `;
            }
        }

        // Render child nodes
        for (const [key, child] of node.children) {
            const childPath = [...path, key];
            const sectionId = childPath.join('-');
            const hasChanges = this._hasDeepChanges(child);

            if (hasChanges) {
                html += `
                    <div class="tree-section" data-section-id="${sectionId}">
                        <div class="section-header" style="padding-left: ${depth * 20}px">
                            <button class="section-toggle">
                                <svg class="icon" viewBox="0 0 24 24">
                                    <path d="M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6z"/>
                                </svg>
                            </button>
                            <span class="section-name">${key}</span>
                            <span class="section-count">(${this._countChanges(child)})</span>
                        </div>
                        <div class="section-content">
                            ${this._renderTreeNode(child, depth + 1, childPath)}
                        </div>
                    </div>
                `;
            }
        }

        return html;
    }

    /**
     * Format change value for display
     * @private
     */
    _formatChangeValue(change, value) {
        switch (change.type) {
            case 'added':
            case 'removed':
                return this._formatElement(value);
            case 'text-changed':
                return `<code>${this._escapeHtml(value?.content || '')}</code>`;
            case 'attribute-changed':
                return `<code>${change.newValue.attribute}="${this._escapeHtml(change.newValue.newValue || '')}"</code>`;
            case 'style-changed':
                return `<code>${change.newValue.property}: ${this._escapeHtml(change.newValue.newValue || '')}</code>`;
            default:
                return '<em>Unknown change</em>';
        }
    }

    /**
     * Format change for unified view
     * @private
     */
    _formatChangeUnified(change) {
        let html = '';

        if (change.oldValue) {
            html += `<div class="old-value">- ${this._formatChangeValue(change, change.oldValue)}</div>`;
        }

        if (change.newValue) {
            html += `<div class="new-value">+ ${this._formatChangeValue(change, change.newValue)}</div>`;
        }

        return html;
    }

    /**
     * Format element for display
     * @private
     */
    _formatElement(element) {
        if (!element) return '';

        if (element.type === 'text') {
            return `<span class="text-node">"${this._escapeHtml(element.content)}"</span>`;
        }

        const attrs = Object.entries(element.attributes || {})
            .map(([k, v]) => `${k}="${this._escapeHtml(v)}"`)
            .join(' ');

        return `<span class="element-tag">&lt;${element.tagName}${attrs ? ' ' + attrs : ''}&gt;</span>`;
    }

    /**
     * Update statistics display
     * @private
     */
    _updateStats(summary) {
        const statsElement = this.container.querySelector('#diff-stats');
        const added = statsElement.querySelector('.added');
        const removed = statsElement.querySelector('.removed');
        const modified = statsElement.querySelector('.modified');

        added.textContent = `+${summary.added}`;
        removed.textContent = `-${summary.removed}`;
        modified.textContent = `~${summary.modified}`;
    }

    /**
     * Set view mode
     */
    setViewMode(mode) {
        this.viewMode = mode;

        // Update toolbar buttons
        this.container.querySelectorAll('.toolbar-btn').forEach(btn => {
            btn.classList.remove('active');
        });

        const activeBtn = this.container.querySelector(`#view-${mode}`);
        if (activeBtn) {
            activeBtn.classList.add('active');
        }

        // Re-render if diff is loaded
        if (this.currentDiff) {
            this.renderDiff(this.currentDiff);
        }
    }

    /**
     * Collapse unchanged sections
     */
    collapseUnchanged() {
        this.options.collapseUnchanged = true;
        if (this.currentDiff) {
            this.renderDiff(this.currentDiff);
        }
    }

    /**
     * Expand all sections
     */
    expandAll() {
        this.container.querySelectorAll('.diff-section').forEach(section => {
            const sectionId = section.dataset.sectionId;
            this.expandedSections.add(sectionId);
            section.classList.add('expanded');
        });
    }

    /**
     * Helper methods
     * @private
     */
    _shouldShowInPane(change, pane) {
        if (pane === 'old') {
            return change.type === 'removed' || change.oldValue !== null;
        } else {
            return change.type === 'added' || change.newValue !== null;
        }
    }

    _getChangeTypeForPane(change, pane) {
        if (change.type === 'added' && pane === 'new') return 'added';
        if (change.type === 'removed' && pane === 'old') return 'removed';
        if (change.type === 'modified') return 'modified';
        return 'unchanged';
    }

    _getChangeIcon(type) {
        const icons = {
            'added': '+',
            'removed': '-',
            'modified': '~',
            'moved': '→'
        };
        return icons[type] || '?';
    }

    _formatTreeChangeDescription(change) {
        return `${change.type} at ${change.path.join(' > ')}`;
    }

    _hasDeepChanges(node) {
        if (node.changes && node.changes.length > 0) return true;
        for (const child of node.children.values()) {
            if (this._hasDeepChanges(child)) return true;
        }
        return false;
    }

    _countChanges(node) {
        let count = node.changes ? node.changes.length : 0;
        for (const child of node.children.values()) {
            count += this._countChanges(child);
        }
        return count;
    }

    _escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Clear the viewer
     */
    clear() {
        this.currentDiff = null;
        this.expandedSections.clear();

        const content = this.container.querySelector('#diff-content');
        content.innerHTML = `
            <div class="diff-placeholder">
                <svg class="placeholder-icon" viewBox="0 0 24 24">
                    <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z"/>
                </svg>
                <h3>No Diff Selected</h3>
                <p>Select snapshots from the timeline to view differences</p>
            </div>
        `;
    }

    /**
     * Destroy the viewer
     */
    destroy() {
        this.container.innerHTML = '';
        this.container.classList.remove('diff-viewer');
        this.currentDiff = null;
        this.expandedSections.clear();
    }
}

// Export for use in Chrome extension context
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DiffViewer;
} else {
    window.DiffViewer = DiffViewer;
}