/**
 * DOMtrack - DOM Differ
 * Core tree diffing algorithm with optimized performance
 */

class DOMDiffer {
    constructor(options = {}) {
        this.options = {
            ignoreWhitespace: true,
            ignoreComments: true,
            ignoreAttributes: new Set(['data-reactid', 'data-react-checksum']),
            ignoreStyles: new Set(['transition', 'animation']),
            maxDepth: 50,
            ...options
        };

        this.cache = new Map();
        this.diffStats = {
            added: 0,
            removed: 0,
            modified: 0,
            moved: 0,
            unchanged: 0
        };
    }

    /**
     * Compare two serialized DOM trees and generate diff
     * @param {Object} oldTree - Previous DOM tree
     * @param {Object} newTree - Current DOM tree
     * @returns {Object} Diff result with changes
     */
    diff(oldTree, newTree) {
        const startTime = performance.now();

        // Reset stats
        this.diffStats = {
            added: 0,
            removed: 0,
            modified: 0,
            moved: 0,
            unchanged: 0
        };

        // Create node maps for efficient lookup
        const oldNodeMap = this._createNodeMap(oldTree.tree);
        const newNodeMap = this._createNodeMap(newTree.tree);

        // Perform diff
        const changes = this._diffNodes(oldTree.tree, newTree.tree, oldNodeMap, newNodeMap);

        const result = {
            timestamp: Date.now(),
            summary: {
                ...this.diffStats,
                total: Object.values(this.diffStats).reduce((a, b) => a + b, 0)
            },
            changes: changes,
            metadata: {
                oldSnapshot: {
                    timestamp: oldTree.timestamp,
                    nodeCount: oldTree.metadata.nodeCount
                },
                newSnapshot: {
                    timestamp: newTree.timestamp,
                    nodeCount: newTree.metadata.nodeCount
                },
                diffTime: performance.now() - startTime,
                version: '1.0.0'
            }
        };

        return result;
    }

    /**
     * Create a flat map of all nodes for efficient lookup
     * @private
     */
    _createNodeMap(tree, map = new Map(), path = []) {
        if (!tree) return map;

        // Add current node to map
        if (tree.id) {
            map.set(tree.id, {
                node: tree,
                path: [...path],
                signature: this._getNodeSignature(tree)
            });
        }

        // Process children
        if (tree.children) {
            tree.children.forEach((child, index) => {
                this._createNodeMap(child, map, [...path, index]);
            });
        }

        // Process shadow DOM
        if (tree.shadowRoot && tree.shadowRoot.children) {
            tree.shadowRoot.children.forEach((child, index) => {
                this._createNodeMap(child, map, [...path, 'shadow', index]);
            });
        }

        return map;
    }

    /**
     * Generate a signature for a node to help with matching
     * @private
     */
    _getNodeSignature(node) {
        if (!node) return '';

        const parts = [
            node.type,
            node.tagName || '',
            node.content || ''
        ];

        // Add key attributes for signature
        if (node.attributes) {
            const keyAttrs = ['id', 'class', 'data-testid', 'name'];
            for (const attr of keyAttrs) {
                if (node.attributes[attr]) {
                    parts.push(`${attr}:${node.attributes[attr]}`);
                }
            }
        }

        return parts.join('|');
    }

    /**
     * Diff two nodes recursively
     * @private
     */
    _diffNodes(oldNode, newNode, oldNodeMap, newNodeMap, path = []) {
        const changes = [];

        // Handle null cases
        if (!oldNode && !newNode) {
            return changes;
        }

        if (!oldNode && newNode) {
            // Node was added
            changes.push(this._createChange('added', newNode, null, path));
            this.diffStats.added++;
            return changes;
        }

        if (oldNode && !newNode) {
            // Node was removed
            changes.push(this._createChange('removed', null, oldNode, path));
            this.diffStats.removed++;
            return changes;
        }

        // Both nodes exist - compare them
        const nodeChanges = this._compareNodes(oldNode, newNode, path);
        changes.push(...nodeChanges);

        // Compare children
        const childChanges = this._diffChildren(
            oldNode.children || [],
            newNode.children || [],
            oldNodeMap,
            newNodeMap,
            path
        );
        changes.push(...childChanges);

        // Compare shadow DOM if present
        if (oldNode.shadowRoot || newNode.shadowRoot) {
            const shadowChanges = this._diffShadowRoot(
                oldNode.shadowRoot,
                newNode.shadowRoot,
                oldNodeMap,
                newNodeMap,
                [...path, 'shadow']
            );
            changes.push(...shadowChanges);
        }

        return changes;
    }

    /**
     * Compare two individual nodes
     * @private
     */
    _compareNodes(oldNode, newNode, path) {
        const changes = [];

        // Check if nodes are the same type
        if (oldNode.type !== newNode.type || oldNode.tagName !== newNode.tagName) {
            changes.push(this._createChange('replaced', newNode, oldNode, path));
            this.diffStats.modified++;
            return changes;
        }

        // Compare text content
        if (oldNode.type === 'text' && oldNode.content !== newNode.content) {
            changes.push(this._createChange('text-changed', newNode, oldNode, path));
            this.diffStats.modified++;
        }

        // Compare attributes
        const attrChanges = this._compareAttributes(oldNode, newNode, path);
        changes.push(...attrChanges);

        // Compare styles
        if (oldNode.computedStyles && newNode.computedStyles) {
            const styleChanges = this._compareStyles(oldNode, newNode, path);
            changes.push(...styleChanges);
        }

        // Compare position if available
        if (oldNode.position && newNode.position) {
            const positionChanges = this._comparePosition(oldNode, newNode, path);
            changes.push(...positionChanges);
        }

        if (changes.length === 0) {
            this.diffStats.unchanged++;
        }

        return changes;
    }

    /**
     * Compare attributes between nodes
     * @private
     */
    _compareAttributes(oldNode, newNode, path) {
        const changes = [];
        const oldAttrs = oldNode.attributes || {};
        const newAttrs = newNode.attributes || {};

        const allAttrs = new Set([...Object.keys(oldAttrs), ...Object.keys(newAttrs)]);

        for (const attr of allAttrs) {
            if (this.options.ignoreAttributes.has(attr)) continue;

            const oldValue = oldAttrs[attr];
            const newValue = newAttrs[attr];

            if (oldValue !== newValue) {
                changes.push(this._createChange('attribute-changed', {
                    attribute: attr,
                    oldValue,
                    newValue
                }, null, path));
                this.diffStats.modified++;
            }
        }

        return changes;
    }

    /**
     * Compare computed styles
     * @private
     */
    _compareStyles(oldNode, newNode, path) {
        const changes = [];
        const oldStyles = oldNode.computedStyles || {};
        const newStyles = newNode.computedStyles || {};

        const allProps = new Set([...Object.keys(oldStyles), ...Object.keys(newStyles)]);

        for (const prop of allProps) {
            if (this.options.ignoreStyles.has(prop)) continue;

            const oldValue = oldStyles[prop];
            const newValue = newStyles[prop];

            if (oldValue !== newValue) {
                changes.push(this._createChange('style-changed', {
                    property: prop,
                    oldValue,
                    newValue
                }, null, path));
                this.diffStats.modified++;
            }
        }

        return changes;
    }

    /**
     * Compare element positions
     * @private
     */
    _comparePosition(oldNode, newNode, path) {
        const changes = [];
        const oldPos = oldNode.position;
        const newPos = newNode.position;

        if (!oldPos || !newPos) return changes;

        const threshold = 1; // 1px threshold for position changes

        if (Math.abs(oldPos.x - newPos.x) > threshold ||
            Math.abs(oldPos.y - newPos.y) > threshold ||
            Math.abs(oldPos.width - newPos.width) > threshold ||
            Math.abs(oldPos.height - newPos.height) > threshold) {

            changes.push(this._createChange('position-changed', {
                oldPosition: oldPos,
                newPosition: newPos
            }, null, path));
            this.diffStats.modified++;
        }

        return changes;
    }

    /**
     * Diff children arrays using LCS algorithm
     * @private
     */
    _diffChildren(oldChildren, newChildren, oldNodeMap, newNodeMap, path) {
        const changes = [];

        // Use Longest Common Subsequence to find optimal diff
        const lcs = this._findLCS(oldChildren, newChildren);

        let oldIndex = 0;
        let newIndex = 0;
        let lcsIndex = 0;

        while (oldIndex < oldChildren.length || newIndex < newChildren.length) {
            const currentLCS = lcs[lcsIndex];

            if (oldIndex < oldChildren.length &&
                newIndex < newChildren.length &&
                currentLCS &&
                this._nodesEqual(oldChildren[oldIndex], newChildren[newIndex], currentLCS)) {

                // Nodes match - recurse into them
                const childChanges = this._diffNodes(
                    oldChildren[oldIndex],
                    newChildren[newIndex],
                    oldNodeMap,
                    newNodeMap,
                    [...path, newIndex]
                );
                changes.push(...childChanges);

                oldIndex++;
                newIndex++;
                lcsIndex++;

            } else if (oldIndex < oldChildren.length &&
                (lcsIndex >= lcs.length ||
                    !this._nodesEqual(oldChildren[oldIndex], null, lcs[lcsIndex]))) {

                // Node was removed
                changes.push(this._createChange('removed', null, oldChildren[oldIndex], [...path, oldIndex]));
                this.diffStats.removed++;
                oldIndex++;

            } else {
                // Node was added
                changes.push(this._createChange('added', newChildren[newIndex], null, [...path, newIndex]));
                this.diffStats.added++;
                newIndex++;
            }
        }

        return changes;
    }

    /**
     * Find Longest Common Subsequence for optimal diffing
     * @private
     */
    _findLCS(oldChildren, newChildren) {
        const m = oldChildren.length;
        const n = newChildren.length;
        const dp = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));

        // Build LCS table
        for (let i = 1; i <= m; i++) {
            for (let j = 1; j <= n; j++) {
                if (this._getNodeSignature(oldChildren[i - 1]) === this._getNodeSignature(newChildren[j - 1])) {
                    dp[i][j] = dp[i - 1][j - 1] + 1;
                } else {
                    dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
                }
            }
        }

        // Reconstruct LCS
        const lcs = [];
        let i = m, j = n;

        while (i > 0 && j > 0) {
            if (this._getNodeSignature(oldChildren[i - 1]) === this._getNodeSignature(newChildren[j - 1])) {
                lcs.unshift({ oldIndex: i - 1, newIndex: j - 1 });
                i--;
                j--;
            } else if (dp[i - 1][j] > dp[i][j - 1]) {
                i--;
            } else {
                j--;
            }
        }

        return lcs;
    }

    /**
     * Check if two nodes are equal for LCS purposes
     * @private
     */
    _nodesEqual(oldNode, newNode, lcsItem) {
        if (!oldNode || !newNode || !lcsItem) return false;
        return this._getNodeSignature(oldNode) === this._getNodeSignature(newNode);
    }

    /**
     * Diff shadow DOM roots
     * @private
     */
    _diffShadowRoot(oldShadow, newShadow, oldNodeMap, newNodeMap, path) {
        return this._diffChildren(
            oldShadow?.children || [],
            newShadow?.children || [],
            oldNodeMap,
            newNodeMap,
            path
        );
    }

    /**
     * Create a change object
     * @private
     */
    _createChange(type, newValue, oldValue, path) {
        return {
            type,
            path: [...path],
            timestamp: Date.now(),
            newValue,
            oldValue
        };
    }

    /**
     * Get diff statistics
     */
    getStats() {
        return { ...this.diffStats };
    }

    /**
     * Clear cache and reset
     */
    clear() {
        this.cache.clear();
        this.diffStats = {
            added: 0,
            removed: 0,
            modified: 0,
            moved: 0,
            unchanged: 0
        };
    }
}

// Export for use in Chrome extension context
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DOMDiffer;
} else {
    window.DOMDiffer = DOMDiffer;
}