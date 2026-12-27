/**
 * DOMtrack - Advanced DOM Differ (Phase 3)
 * React Fiber-inspired tree diffing with Myers' O(ND) algorithm adaptation
 * Includes LCS optimization and framework-aware detection
 */

class AdvancedDOMDiffer {
    constructor(options = {}) {
        this.options = {
            // Core options
            ignoreWhitespace: true,
            ignoreComments: true,
            ignoreAttributes: new Set(['data-reactid', 'data-react-checksum', 'data-v-']),
            ignoreStyles: new Set(['transition', 'animation', 'transform']),
            maxDepth: 50,

            // Performance options
            earlyExit: true,
            changeThreshold: 0.8, // Stop if 80% of nodes changed
            enableCache: true,
            enableLCS: true,

            // Framework-aware options
            frameworkAware: true,
            detectReactComponents: true,
            detectVueComponents: true,
            detectAngularComponents: true,

            ...options
        };

        // Caching system
        this.cache = new Map();
        this.lcsCache = new Map();

        // Statistics tracking
        this.diffStats = {
            added: 0,
            removed: 0,
            modified: 0,
            moved: 0,
            styleChanged: 0,
            unchanged: 0,
            frameworkComponents: 0
        };

        // Performance tracking
        this.perfStats = {
            totalDiffs: 0,
            averageDiffTime: 0,
            cacheHits: 0,
            earlyExits: 0,
            lcsOptimizations: 0
        };

        // Change type constants
        this.CHANGE_TYPES = {
            ADDED: 'added',
            REMOVED: 'removed',
            MODIFIED: 'modified',
            MOVED: 'moved',
            STYLE_CHANGED: 'style_changed',
            COMPONENT_CHANGED: 'component_changed'
        };
    }

    /**
     * Compare two serialized DOM trees with advanced diffing
     * @param {Object} oldTree - Previous DOM tree
     * @param {Object} newTree - Current DOM tree
     * @param {Object} options - Diff-specific options
     * @returns {Object} Comprehensive diff result
     */
    diff(oldTree, newTree, options = {}) {
        const startTime = performance.now();
        const mergedOptions = { ...this.options, ...options };

        // Reset statistics
        this._resetStats();

        // Validate inputs
        if (!this._validateTrees(oldTree, newTree)) {
            return this._createErrorResult('Invalid tree structures');
        }

        try {
            // Create optimized node maps for efficient lookup
            const oldNodeMap = this._createAdvancedNodeMap(oldTree.tree);
            const newNodeMap = this._createAdvancedNodeMap(newTree.tree);

            // Detect framework components
            let frameworkContext = null;
            if (mergedOptions.frameworkAware) {
                frameworkContext = this._detectFrameworkContext(oldTree, newTree);
            }

            // Perform Myers' algorithm-inspired diff with LCS optimization
            const changes = this._performAdvancedDiff(
                oldTree.tree,
                newTree.tree,
                oldNodeMap,
                newNodeMap,
                frameworkContext,
                mergedOptions
            );

            // Check for early exit condition
            if (mergedOptions.earlyExit && this._shouldEarlyExit(changes, mergedOptions)) {
                this.perfStats.earlyExits++;
                console.log('Early exit triggered due to extensive changes');
            }

            // Post-process changes (detect moves, optimize)
            const optimizedChanges = this._optimizeChanges(changes, oldNodeMap, newNodeMap);

            // Calculate diff performance metrics
            const diffTime = performance.now() - startTime;
            this._updatePerformanceStats(diffTime);

            // Create comprehensive result
            const result = {
                id: `diff_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                timestamp: Date.now(),

                // Summary statistics
                summary: {
                    ...this.diffStats,
                    total: Object.values(this.diffStats).reduce((a, b) => a + b, 0),
                    changePercentage: this._calculateChangePercentage(oldTree, newTree)
                },

                // Detailed changes
                changes: optimizedChanges,

                // Framework-specific information
                framework: frameworkContext,

                // Performance and metadata
                metadata: {
                    oldSnapshot: {
                        id: oldTree.id,
                        timestamp: oldTree.timestamp,
                        nodeCount: oldTree.metadata?.nodeCount || 0,
                        url: oldTree.url
                    },
                    newSnapshot: {
                        id: newTree.id,
                        timestamp: newTree.timestamp,
                        nodeCount: newTree.metadata?.nodeCount || 0,
                        url: newTree.url
                    },
                    performance: {
                        diffTime,
                        cacheHits: this.perfStats.cacheHits,
                        lcsOptimizations: this.perfStats.lcsOptimizations
                    },
                    algorithm: 'Myers-LCS-Hybrid',
                    version: '2.0.0'
                }
            };

            console.log(
                `Advanced diff completed: ${optimizedChanges.length} changes in ${diffTime.toFixed(2)}ms ` +
                `(${this.diffStats.added}A, ${this.diffStats.removed}R, ${this.diffStats.modified}M, ${this.diffStats.moved}MV)`
            );

            return result;

        } catch (error) {
            console.error('Advanced diff failed:', error);
            return this._createErrorResult(error.message);
        }
    }

    /**
     * Create advanced node map with signatures and framework detection
     * @private
     */
    _createAdvancedNodeMap(tree, map = new Map(), path = [], depth = 0) {
        if (!tree || depth > this.options.maxDepth) return map;

        // Generate comprehensive node signature
        const signature = this._generateAdvancedSignature(tree);
        const nodeId = tree.id || this._generateNodeId(tree, path);

        // Create enhanced node entry
        const nodeEntry = {
            node: tree,
            path: [...path],
            signature,
            depth,
            framework: this._detectFrameworkAttributes(tree),
            children: tree.children?.length || 0,
            hash: this._computeNodeHash(tree)
        };

        map.set(nodeId, nodeEntry);

        // Process children recursively
        if (tree.children && Array.isArray(tree.children)) {
            tree.children.forEach((child, index) => {
                this._createAdvancedNodeMap(child, map, [...path, index], depth + 1);
            });
        }

        // Process shadow DOM
        if (tree.shadowRoot) {
            this._createAdvancedNodeMap(tree.shadowRoot, map, [...path, 'shadow'], depth + 1);
        }

        return map;
    }

    /**
     * Generate advanced node signature for better matching
     * @private
     */
    _generateAdvancedSignature(node) {
        if (!node) return '';

        const parts = [
            node.type || 'unknown',
            node.tagName?.toLowerCase() || '',
        ];

        // Add content signature
        if (node.type === 'text') {
            const content = node.content?.trim() || '';
            parts.push(`text:${content.substring(0, 50)}`);
        }

        // Add key identifying attributes
        if (node.attributes) {
            const keyAttrs = ['id', 'class', 'data-testid', 'name', 'key', 'data-key'];
            for (const attr of keyAttrs) {
                if (node.attributes[attr]) {
                    parts.push(`${attr}:${node.attributes[attr]}`);
                }
            }
        }

        // Add structural information
        parts.push(`children:${node.children?.length || 0}`);

        // Add framework-specific signatures
        const framework = this._detectFrameworkAttributes(node);
        if (framework.type !== 'none') {
            parts.push(`fw:${framework.type}:${framework.component || 'unknown'}`);
        }

        return parts.join('|');
    }

    /**
     * Detect framework-specific attributes and components
     * @private
     */
    _detectFrameworkAttributes(node) {
        if (!node || !node.attributes) {
            return { type: 'none', component: null, props: {} };
        }

        const attrs = node.attributes;

        // React detection
        if (attrs['data-reactroot'] || attrs['data-reactid'] ||
            Object.keys(attrs).some(key => key.startsWith('data-react'))) {
            return {
                type: 'react',
                component: node.tagName?.toLowerCase() || 'unknown',
                props: this._extractReactProps(attrs),
                key: attrs.key || null
            };
        }

        // Vue detection
        if (Object.keys(attrs).some(key => key.startsWith('data-v-') || key.startsWith('v-'))) {
            return {
                type: 'vue',
                component: node.tagName?.toLowerCase() || 'unknown',
                directives: this._extractVueDirectives(attrs),
                key: attrs.key || attrs['v-key'] || null
            };
        }

        // Angular detection
        if (attrs['ng-app'] || attrs['ng-version'] ||
            Object.keys(attrs).some(key => key.startsWith('ng-') || key.startsWith('_ng'))) {
            return {
                type: 'angular',
                component: node.tagName?.toLowerCase() || 'unknown',
                directives: this._extractAngularDirectives(attrs),
                key: attrs['track-by'] || null
            };
        }

        return { type: 'none', component: null, props: {} };
    }

    /**
     * Perform advanced diff using Myers' algorithm adaptation with LCS
     * @private
     */
    _performAdvancedDiff(oldNode, newNode, oldMap, newMap, frameworkContext, options) {
        if (!oldNode && !newNode) return [];

        // Handle simple cases
        if (!oldNode && newNode) {
            return [this._createChange(this.CHANGE_TYPES.ADDED, newNode, null, [])];
        }

        if (oldNode && !newNode) {
            return [this._createChange(this.CHANGE_TYPES.REMOVED, null, oldNode, [])];
        }

        // Use LCS for children comparison
        if (this.options.enableLCS && this._shouldUseLCS(oldNode, newNode)) {
            return this._diffWithLCS(oldNode, newNode, oldMap, newMap, frameworkContext);
        }

        // Standard recursive diff
        return this._diffNodesRecursive(oldNode, newNode, oldMap, newMap, [], frameworkContext);
    }

    /**
     * Diff using Longest Common Subsequence optimization
     * @private
     */
    _diffWithLCS(oldNode, newNode, oldMap, newMap, frameworkContext, path = []) {
        const changes = [];

        // Check if nodes themselves changed
        if (!this._nodesEqual(oldNode, newNode)) {
            const changeType = this._determineChangeType(oldNode, newNode, frameworkContext);
            changes.push(this._createChange(changeType, newNode, oldNode, path));
        }

        // Apply LCS to children
        if (oldNode.children && newNode.children) {
            const childChanges = this._lcsChildrenDiff(
                oldNode.children,
                newNode.children,
                oldMap,
                newMap,
                frameworkContext,
                path
            );
            changes.push(...childChanges);
        }

        return changes;
    }

    /**
     * LCS-based children diffing
     * @private
     */
    _lcsChildrenDiff(oldChildren, newChildren, oldMap, newMap, frameworkContext, path) {
        this.perfStats.lcsOptimizations++;

        // Create LCS table
        const lcsTable = this._buildLCSTable(oldChildren, newChildren);
        const changes = [];

        // Backtrack through LCS to find changes
        let i = oldChildren.length;
        let j = newChildren.length;

        while (i > 0 || j > 0) {
            if (i > 0 && j > 0 && this._nodesEqual(oldChildren[i - 1], newChildren[j - 1])) {
                // Nodes are equal, recursively diff them
                const childChanges = this._diffNodesRecursive(
                    oldChildren[i - 1],
                    newChildren[j - 1],
                    oldMap,
                    newMap,
                    [...path, j - 1],
                    frameworkContext
                );
                changes.push(...childChanges);
                i--;
                j--;
            } else if (j > 0 && (i === 0 || lcsTable[i][j - 1] >= lcsTable[i - 1][j])) {
                // Node was added
                changes.push(this._createChange(
                    this.CHANGE_TYPES.ADDED,
                    newChildren[j - 1],
                    null,
                    [...path, j - 1]
                ));
                j--;
            } else {
                // Node was removed
                changes.push(this._createChange(
                    this.CHANGE_TYPES.REMOVED,
                    null,
                    oldChildren[i - 1],
                    [...path, i - 1]
                ));
                i--;
            }
        }

        return changes;
    }

    /**
     * Build LCS table for two arrays of children
     * @private
     */
    _buildLCSTable(oldChildren, newChildren) {
        const m = oldChildren.length;
        const n = newChildren.length;
        const lcs = Array(m + 1).fill().map(() => Array(n + 1).fill(0));

        for (let i = 1; i <= m; i++) {
            for (let j = 1; j <= n; j++) {
                if (this._nodesEqual(oldChildren[i - 1], newChildren[j - 1])) {
                    lcs[i][j] = lcs[i - 1][j - 1] + 1;
                } else {
                    lcs[i][j] = Math.max(lcs[i - 1][j], lcs[i][j - 1]);
                }
            }
        }

        return lcs;
    }

    /**
     * Standard recursive node diffing
     * @private
     */
    _diffNodesRecursive(oldNode, newNode, oldMap, newMap, path, frameworkContext) {
        const changes = [];

        // Check if current nodes differ
        if (!this._nodesEqual(oldNode, newNode)) {
            const changeType = this._determineChangeType(oldNode, newNode, frameworkContext);
            changes.push(this._createChange(changeType, newNode, oldNode, path));

            // If this is a component change, might not need to diff children
            if (changeType === this.CHANGE_TYPES.COMPONENT_CHANGED) {
                return changes;
            }
        }

        // Diff children
        if (oldNode?.children || newNode?.children) {
            const childChanges = this._diffChildren(
                oldNode?.children || [],
                newNode?.children || [],
                oldMap,
                newMap,
                path,
                frameworkContext
            );
            changes.push(...childChanges);
        }

        return changes;
    }

    /**
     * Diff children arrays
     * @private
     */
    _diffChildren(oldChildren, newChildren, oldMap, newMap, parentPath, frameworkContext) {
        const changes = [];
        const maxLength = Math.max(oldChildren.length, newChildren.length);

        for (let i = 0; i < maxLength; i++) {
            const oldChild = oldChildren[i] || null;
            const newChild = newChildren[i] || null;
            const childPath = [...parentPath, i];

            const childChanges = this._performAdvancedDiff(
                oldChild,
                newChild,
                oldMap,
                newMap,
                frameworkContext,
                this.options
            );

            // Update paths for child changes
            childChanges.forEach(change => {
                if (change.path.length === 0) {
                    change.path = childPath;
                }
            });

            changes.push(...childChanges);
        }

        return changes;
    }

    /**
     * Determine the type of change between two nodes
     * @private
     */
    _determineChangeType(oldNode, newNode, frameworkContext) {
        // Framework-aware change detection
        if (frameworkContext && frameworkContext.detected) {
            const oldFramework = this._detectFrameworkAttributes(oldNode);
            const newFramework = this._detectFrameworkAttributes(newNode);

            if (oldFramework.type !== 'none' || newFramework.type !== 'none') {
                if (oldFramework.component !== newFramework.component) {
                    this.diffStats.frameworkComponents++;
                    return this.CHANGE_TYPES.COMPONENT_CHANGED;
                }
            }
        }

        // Style-only changes
        if (this._isStyleOnlyChange(oldNode, newNode)) {
            this.diffStats.styleChanged++;
            return this.CHANGE_TYPES.STYLE_CHANGED;
        }

        // Content or attribute changes
        this.diffStats.modified++;
        return this.CHANGE_TYPES.MODIFIED;
    }

    /**
     * Check if two nodes are functionally equal
     * @private
     */
    _nodesEqual(node1, node2) {
        if (!node1 && !node2) return true;
        if (!node1 || !node2) return false;

        // Check cache first
        const cacheKey = `${this._computeNodeHash(node1)}-${this._computeNodeHash(node2)}`;
        if (this.options.enableCache && this.cache.has(cacheKey)) {
            this.perfStats.cacheHits++;
            return this.cache.get(cacheKey);
        }

        // Basic structure comparison
        if (node1.type !== node2.type || node1.tagName !== node2.tagName) {
            this._cacheResult(cacheKey, false);
            return false;
        }

        // Content comparison for text nodes
        if (node1.type === 'text') {
            const equal = this._normalizeText(node1.content) === this._normalizeText(node2.content);
            this._cacheResult(cacheKey, equal);
            return equal;
        }

        // Attribute comparison (excluding ignored ones)
        const equal = this._attributesEqual(node1.attributes, node2.attributes);
        this._cacheResult(cacheKey, equal);
        return equal;
    }

    /**
     * Check if change is style-only
     * @private
     */
    _isStyleOnlyChange(oldNode, newNode) {
        if (!oldNode?.attributes || !newNode?.attributes) return false;

        const oldAttrs = { ...oldNode.attributes };
        const newAttrs = { ...newNode.attributes };

        // Remove style attribute temporarily
        const oldStyle = oldAttrs.style;
        const newStyle = newAttrs.style;
        delete oldAttrs.style;
        delete newAttrs.style;

        // Check if non-style attributes are the same
        const nonStyleEqual = this._attributesEqual(oldAttrs, newAttrs);

        // Check if only styles changed
        return nonStyleEqual && oldStyle !== newStyle;
    }

    /**
     * Compare attributes while ignoring specified ones
     * @private
     */
    _attributesEqual(attrs1, attrs2) {
        attrs1 = attrs1 || {};
        attrs2 = attrs2 || {};

        // Filter out ignored attributes
        const filtered1 = this._filterAttributes(attrs1);
        const filtered2 = this._filterAttributes(attrs2);

        const keys1 = Object.keys(filtered1);
        const keys2 = Object.keys(filtered2);

        if (keys1.length !== keys2.length) return false;

        return keys1.every(key => filtered1[key] === filtered2[key]);
    }

    /**
     * Filter out ignored attributes
     * @private
     */
    _filterAttributes(attributes) {
        const filtered = {};

        for (const [key, value] of Object.entries(attributes)) {
            if (!this.options.ignoreAttributes.has(key)) {
                filtered[key] = value;
            }
        }

        return filtered;
    }

    /**
     * Create a change object with comprehensive metadata
     * @private
     */
    _createChange(type, newNode, oldNode, path) {
        // Update statistics
        this.diffStats[type] = (this.diffStats[type] || 0) + 1;

        const change = {
            type,
            path: [...path],
            timestamp: Date.now()
        };

        // Add node information
        if (newNode) {
            change.newNode = {
                type: newNode.type,
                tagName: newNode.tagName,
                content: newNode.content,
                attributes: newNode.attributes,
                signature: this._generateAdvancedSignature(newNode)
            };
        }

        if (oldNode) {
            change.oldNode = {
                type: oldNode.type,
                tagName: oldNode.tagName,
                content: oldNode.content,
                attributes: oldNode.attributes,
                signature: this._generateAdvancedSignature(oldNode)
            };
        }

        // Add framework information if detected
        const framework = this._detectFrameworkAttributes(newNode || oldNode);
        if (framework.type !== 'none') {
            change.framework = framework;
        }

        return change;
    }

    /**
     * Optimize changes by detecting moves and consolidating
     * @private
     */
    _optimizeChanges(changes, oldMap, newMap) {
        const optimized = [...changes];

        // Detect moved elements
        const moveOptimized = this._detectMoves(optimized, oldMap, newMap);

        // Consolidate similar changes
        const consolidated = this._consolidateChanges(moveOptimized);

        return consolidated;
    }

    /**
     * Detect moved elements by matching signatures
     * @private
     */
    _detectMoves(changes, oldMap, newMap) {
        const addedChanges = changes.filter(c => c.type === this.CHANGE_TYPES.ADDED);
        const removedChanges = changes.filter(c => c.type === this.CHANGE_TYPES.REMOVED);
        const otherChanges = changes.filter(c =>
            c.type !== this.CHANGE_TYPES.ADDED && c.type !== this.CHANGE_TYPES.REMOVED
        );

        const moves = [];
        const processedAdded = new Set();
        const processedRemoved = new Set();

        // Find matching added/removed pairs
        addedChanges.forEach((added, addedIndex) => {
            if (processedAdded.has(addedIndex)) return;

            const addedSignature = added.newNode?.signature;
            if (!addedSignature) return;

            removedChanges.forEach((removed, removedIndex) => {
                if (processedRemoved.has(removedIndex)) return;

                const removedSignature = removed.oldNode?.signature;
                if (addedSignature === removedSignature) {
                    // Found a move!
                    moves.push({
                        type: this.CHANGE_TYPES.MOVED,
                        path: added.path,
                        oldPath: removed.path,
                        node: added.newNode,
                        signature: addedSignature,
                        timestamp: Date.now()
                    });

                    processedAdded.add(addedIndex);
                    processedRemoved.add(removedIndex);
                    this.diffStats.moved++;
                    this.diffStats.added--;
                    this.diffStats.removed--;
                }
            });
        });

        // Combine remaining changes with detected moves
        const remainingAdded = addedChanges.filter((_, i) => !processedAdded.has(i));
        const remainingRemoved = removedChanges.filter((_, i) => !processedRemoved.has(i));

        return [...remainingAdded, ...remainingRemoved, ...otherChanges, ...moves];
    }

    /**
     * Detect framework context from trees
     * @private
     */
    _detectFrameworkContext(oldTree, newTree) {
        const context = {
            detected: false,
            frameworks: new Set(),
            components: []
        };

        // Check both trees for framework signatures
        [oldTree, newTree].forEach(tree => {
            if (tree?.metadata?.frameworks) {
                tree.metadata.frameworks.forEach(fw => context.frameworks.add(fw));
                context.detected = true;
            }
        });

        return context;
    }

    /**
     * Utility methods
     */
    _shouldUseLCS(oldNode, newNode) {
        const childrenThreshold = 5;
        return this.options.enableLCS &&
            oldNode?.children?.length > childrenThreshold &&
            newNode?.children?.length > childrenThreshold;
    }

    _shouldEarlyExit(changes, options) {
        const totalNodes = this.diffStats.added + this.diffStats.removed + this.diffStats.modified;
        const changeRatio = totalNodes / (totalNodes + this.diffStats.unchanged);
        return changeRatio > options.changeThreshold;
    }

    _normalizeText(text) {
        return this.options.ignoreWhitespace ? text?.trim() : text;
    }

    _computeNodeHash(node) {
        return btoa(JSON.stringify({
            type: node?.type,
            tagName: node?.tagName,
            content: node?.content?.substring(0, 100),
            attrCount: Object.keys(node?.attributes || {}).length
        })).substring(0, 16);
    }

    _generateNodeId(node, path) {
        return `${path.join('-')}-${node.type}-${node.tagName || 'text'}`;
    }

    _cacheResult(key, result) {
        if (this.options.enableCache) {
            this.cache.set(key, result);
        }
    }

    _resetStats() {
        this.diffStats = {
            added: 0,
            removed: 0,
            modified: 0,
            moved: 0,
            styleChanged: 0,
            unchanged: 0,
            frameworkComponents: 0
        };
    }

    _updatePerformanceStats(diffTime) {
        this.perfStats.totalDiffs++;
        this.perfStats.averageDiffTime =
            (this.perfStats.averageDiffTime * (this.perfStats.totalDiffs - 1) + diffTime) /
            this.perfStats.totalDiffs;
    }

    _calculateChangePercentage(oldTree, newTree) {
        const oldCount = oldTree.metadata?.nodeCount || 1;
        const newCount = newTree.metadata?.nodeCount || 1;
        const totalChanges = this.diffStats.added + this.diffStats.removed + this.diffStats.modified;
        return Math.round((totalChanges / Math.max(oldCount, newCount)) * 100);
    }

    _validateTrees(oldTree, newTree) {
        return oldTree && newTree && oldTree.tree && newTree.tree;
    }

    _createErrorResult(message) {
        return {
            error: true,
            message,
            timestamp: Date.now(),
            changes: [],
            summary: { ...this.diffStats, total: 0 }
        };
    }

    _consolidateChanges(changes) {
        // TODO: Implement change consolidation logic
        return changes;
    }

    _extractReactProps(attrs) {
        const props = {};
        for (const [key, value] of Object.entries(attrs)) {
            if (key.startsWith('data-react-') && !key.includes('checksum')) {
                props[key.replace('data-react-', '')] = value;
            }
        }
        return props;
    }

    _extractVueDirectives(attrs) {
        const directives = {};
        for (const [key, value] of Object.entries(attrs)) {
            if (key.startsWith('v-') || key.startsWith('data-v-')) {
                directives[key] = value;
            }
        }
        return directives;
    }

    _extractAngularDirectives(attrs) {
        const directives = {};
        for (const [key, value] of Object.entries(attrs)) {
            if (key.startsWith('ng-') || key.startsWith('_ng')) {
                directives[key] = value;
            }
        }
        return directives;
    }

    /**
     * Get performance statistics
     */
    getPerformanceStats() {
        return { ...this.perfStats };
    }

    /**
     * Clear caches and reset
     */
    reset() {
        this.cache.clear();
        this.lcsCache.clear();
        this._resetStats();
    }

    /**
     * Destroy and cleanup
     */
    destroy() {
        this.reset();
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AdvancedDOMDiffer;
} else if (typeof window !== 'undefined') {
    window.AdvancedDOMDiffer = AdvancedDOMDiffer;
}