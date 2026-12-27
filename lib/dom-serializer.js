/**
 * DOMtrack - DOM Serializer
 * Optimized DOM serialization with shadow DOM and performance optimizations
 */

class DOMSerializer {
    constructor(options = {}) {
        this.options = {
            includeShadowDOM: true,
            includeStyles: true,
            includeAttributes: true,
            includeComments: false,
            maxDepth: 50,
            ignoreTags: new Set(['SCRIPT', 'STYLE', 'NOSCRIPT']),
            ignoreAttributes: new Set(['data-reactid', 'data-react-checksum']),
            ...options
        };

        this.serializedNodes = new Map();
        this.nodeCounter = 0;
    }

    /**
     * Serialize a DOM tree into a structured format
     * @param {Element|Document} rootElement
     * @param {Object} options
     * @returns {Object} Serialized DOM structure
     */
    serialize(rootElement, options = {}) {
        const startTime = performance.now();
        const mergedOptions = { ...this.options, ...options };

        this.serializedNodes.clear();
        this.nodeCounter = 0;

        const serialized = {
            timestamp: Date.now(),
            url: window.location.href,
            title: document.title,
            viewport: {
                width: window.innerWidth,
                height: window.innerHeight,
                scrollX: window.scrollX,
                scrollY: window.scrollY
            },
            tree: this._serializeNode(rootElement, 0, mergedOptions),
            metadata: {
                nodeCount: this.nodeCounter,
                serializationTime: performance.now() - startTime,
                version: '1.0.0'
            }
        };

        return serialized;
    }

    /**
     * Serialize a single node
     * @private
     */
    _serializeNode(node, depth, options) {
        if (depth > options.maxDepth) {
            return { type: 'truncated', reason: 'max-depth-exceeded' };
        }

        const nodeId = `node_${++this.nodeCounter}`;

        switch (node.nodeType) {
            case Node.ELEMENT_NODE:
                return this._serializeElement(node, nodeId, depth, options);
            case Node.TEXT_NODE:
                return this._serializeTextNode(node, nodeId);
            case Node.COMMENT_NODE:
                return options.includeComments ?
                    this._serializeCommentNode(node, nodeId) : null;
            case Node.DOCUMENT_NODE:
                return this._serializeDocument(node, nodeId, depth, options);
            case Node.DOCUMENT_FRAGMENT_NODE:
                return this._serializeFragment(node, nodeId, depth, options);
            default:
                return null;
        }
    }

    /**
     * Serialize an element node
     * @private
     */
    _serializeElement(element, nodeId, depth, options) {
        const tagName = element.tagName.toLowerCase();

        // Skip ignored tags
        if (options.ignoreTags.has(tagName.toUpperCase())) {
            return null;
        }

        const serialized = {
            type: 'element',
            id: nodeId,
            tagName,
            attributes: options.includeAttributes ?
                this._serializeAttributes(element, options) : {},
            children: [],
            position: this._getElementPosition(element)
        };

        // Add computed styles if requested
        if (options.includeStyles && element.nodeType === Node.ELEMENT_NODE) {
            serialized.computedStyles = this._getComputedStyles(element);
        }

        // Serialize shadow DOM if present
        if (options.includeShadowDOM && element.shadowRoot) {
            serialized.shadowRoot = this._serializeShadowRoot(
                element.shadowRoot,
                depth + 1,
                options
            );
        }

        // Serialize children
        for (const child of element.childNodes) {
            const serializedChild = this._serializeNode(child, depth + 1, options);
            if (serializedChild) {
                serialized.children.push(serializedChild);
            }
        }

        this.serializedNodes.set(nodeId, element);
        return serialized;
    }

    /**
     * Serialize text node
     * @private
     */
    _serializeTextNode(textNode, nodeId) {
        const text = textNode.textContent;

        // Skip empty or whitespace-only text nodes
        if (!text || text.trim() === '') {
            return null;
        }

        return {
            type: 'text',
            id: nodeId,
            content: text,
            length: text.length
        };
    }

    /**
     * Serialize comment node
     * @private
     */
    _serializeCommentNode(commentNode, nodeId) {
        return {
            type: 'comment',
            id: nodeId,
            content: commentNode.textContent
        };
    }

    /**
     * Serialize document node
     * @private
     */
    _serializeDocument(document, nodeId, depth, options) {
        return {
            type: 'document',
            id: nodeId,
            doctype: document.doctype ? {
                name: document.doctype.name,
                publicId: document.doctype.publicId,
                systemId: document.doctype.systemId
            } : null,
            children: Array.from(document.childNodes)
                .map(child => this._serializeNode(child, depth + 1, options))
                .filter(Boolean)
        };
    }

    /**
     * Serialize document fragment
     * @private
     */
    _serializeFragment(fragment, nodeId, depth, options) {
        return {
            type: 'fragment',
            id: nodeId,
            children: Array.from(fragment.childNodes)
                .map(child => this._serializeNode(child, depth + 1, options))
                .filter(Boolean)
        };
    }

    /**
     * Serialize shadow root
     * @private
     */
    _serializeShadowRoot(shadowRoot, depth, options) {
        return {
            type: 'shadow-root',
            mode: shadowRoot.mode,
            children: Array.from(shadowRoot.childNodes)
                .map(child => this._serializeNode(child, depth + 1, options))
                .filter(Boolean)
        };
    }

    /**
     * Serialize element attributes
     * @private
     */
    _serializeAttributes(element, options) {
        const attributes = {};

        for (const attr of element.attributes) {
            if (!options.ignoreAttributes.has(attr.name)) {
                attributes[attr.name] = attr.value;
            }
        }

        return attributes;
    }

    /**
     * Get element position and dimensions
     * @private
     */
    _getElementPosition(element) {
        try {
            const rect = element.getBoundingClientRect();
            return {
                x: rect.x,
                y: rect.y,
                width: rect.width,
                height: rect.height,
                top: rect.top,
                left: rect.left,
                right: rect.right,
                bottom: rect.bottom
            };
        } catch (error) {
            return null;
        }
    }

    /**
     * Get computed styles for element
     * @private
     */
    _getComputedStyles(element) {
        try {
            const computed = window.getComputedStyle(element);
            const styles = {};

            // Only capture essential layout and visual properties
            const importantProperties = [
                'display', 'position', 'width', 'height', 'margin', 'padding',
                'border', 'background', 'color', 'font', 'opacity', 'transform',
                'z-index', 'overflow', 'visibility'
            ];

            for (const prop of importantProperties) {
                styles[prop] = computed.getPropertyValue(prop);
            }

            return styles;
        } catch (error) {
            return {};
        }
    }

    /**
     * Create a minimal serialized version for performance
     */
    serializeMinimal(rootElement) {
        return this.serialize(rootElement, {
            includeStyles: false,
            includeComments: false,
            includeShadowDOM: false,
            maxDepth: 20
        });
    }

    /**
     * Get serialized node by ID
     */
    getNodeById(nodeId) {
        return this.serializedNodes.get(nodeId);
    }

    /**
     * Clear serialization cache
     */
    clear() {
        this.serializedNodes.clear();
        this.nodeCounter = 0;
    }
}

// Export for use in Chrome extension context
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DOMSerializer;
} else {
    window.DOMSerializer = DOMSerializer;
}