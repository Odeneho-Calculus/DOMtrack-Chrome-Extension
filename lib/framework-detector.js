/**
 * DOMtrack - Framework Detector (Phase 3)
 * Intelligent framework detection and component boundary identification
 * Supports React, Vue.js, Angular, and other modern frameworks
 */

class FrameworkDetector {
    constructor(options = {}) {
        this.options = {
            detectReact: true,
            detectVue: true,
            detectAngular: true,
            detectSvelte: true,
            detectEmber: true,
            detectBackbone: true,
            deepScan: false, // More thorough but slower detection
            cacheResults: true,
            ...options
        };

        this.cache = new Map();
        this.detectionResults = null;
        this.componentBoundaries = new Map();

        // Framework detection patterns
        this.patterns = {
            react: {
                globalObjects: ['React', 'ReactDOM'],
                attributes: ['data-reactroot', 'data-react-checksum'],
                selectors: ['[data-reactroot]', '[data-react-checksum]'],
                functions: ['React.createElement', 'React.Component'],
                devtools: '__REACT_DEVTOOLS_GLOBAL_HOOK__'
            },
            vue: {
                globalObjects: ['Vue'],
                attributes: ['data-v-', 'v-'],
                selectors: ['[data-v-]', '[v-]'],
                functions: ['Vue.component', 'Vue.extend'],
                devtools: '__VUE_DEVTOOLS_GLOBAL_HOOK__'
            },
            angular: {
                globalObjects: ['angular', 'ng'],
                attributes: ['ng-app', 'ng-controller', 'ng-version', '_ngcontent-', '_nghost-'],
                selectors: ['[ng-app]', '[ng-controller]', '[ng-version]'],
                functions: ['angular.module', 'angular.bootstrap'],
                devtools: 'getAllAngularTestabilities'
            },
            svelte: {
                globalObjects: ['__svelte'],
                attributes: ['svelte-', 'data-svelte-'],
                selectors: ['[svelte-]', '[data-svelte-]'],
                functions: [],
                devtools: null
            },
            ember: {
                globalObjects: ['Ember'],
                attributes: ['data-ember-', 'ember-'],
                selectors: ['[data-ember-]', '[ember-]'],
                functions: ['Ember.Application', 'Ember.Component'],
                devtools: '__ember_debug__'
            },
            backbone: {
                globalObjects: ['Backbone'],
                attributes: ['data-cid'],
                selectors: ['[data-cid]'],
                functions: ['Backbone.Model', 'Backbone.View'],
                devtools: null
            }
        };
    }

    /**
     * Detect frameworks present in the current page
     * @param {Document} document - Document to scan (defaults to current document)
     * @returns {Object} Framework detection results
     */
    detectFrameworks(document = window.document) {
        const cacheKey = `frameworks_${document.URL}_${Date.now()}`;

        if (this.options.cacheResults && this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        const detectionStart = performance.now();
        const results = {
            detected: [],
            details: {},
            confidence: {},
            componentCount: 0,
            scanTime: 0,
            version: '2.0.0'
        };

        // Detect each framework
        for (const [frameworkName, patterns] of Object.entries(this.patterns)) {
            if (!this.options[`detect${frameworkName.charAt(0).toUpperCase() + frameworkName.slice(1)}`]) {
                continue;
            }

            const detection = this._detectFramework(frameworkName, patterns, document);

            if (detection.detected) {
                results.detected.push(frameworkName);
                results.details[frameworkName] = detection;
                results.confidence[frameworkName] = this._calculateConfidence(detection);
                results.componentCount += detection.componentCount || 0;
            }
        }

        // Post-processing
        results.primary = this._determinePrimaryFramework(results);
        results.scanTime = performance.now() - detectionStart;

        // Cache results
        if (this.options.cacheResults) {
            this.cache.set(cacheKey, results);
        }

        this.detectionResults = results;

        console.log(
            `Framework detection completed in ${results.scanTime.toFixed(2)}ms: ` +
            `${results.detected.length} frameworks detected`
        );

        return results;
    }

    /**
     * Detect specific framework
     * @private
     */
    _detectFramework(frameworkName, patterns, document) {
        const detection = {
            detected: false,
            version: null,
            components: [],
            componentCount: 0,
            devtools: false,
            confidence: {
                global: 0,
                dom: 0,
                devtools: 0,
                total: 0
            }
        };

        // Check global objects
        detection.confidence.global = this._checkGlobalObjects(patterns.globalObjects);

        // Check DOM attributes
        const domResult = this._scanDOMForFramework(patterns, document);
        detection.confidence.dom = domResult.confidence;
        detection.components = domResult.components;
        detection.componentCount = domResult.components.length;

        // Check devtools integration
        if (patterns.devtools) {
            detection.confidence.devtools = this._checkDevTools(patterns.devtools);
            detection.devtools = detection.confidence.devtools > 0;
        }

        // Calculate total confidence
        detection.confidence.total = (
            detection.confidence.global +
            detection.confidence.dom +
            detection.confidence.devtools
        ) / 3;

        // Framework-specific version detection
        detection.version = this._detectFrameworkVersion(frameworkName, patterns);

        // Determine if framework is detected
        detection.detected = detection.confidence.total > 0.3; // 30% confidence threshold

        return detection;
    }

    /**
     * Check for global framework objects
     * @private
     */
    _checkGlobalObjects(globalObjects) {
        let confidence = 0;

        for (const obj of globalObjects) {
            if (this._getGlobalObject(obj)) {
                confidence += 0.4;
            }
        }

        return Math.min(confidence, 1.0);
    }

    /**
     * Scan DOM for framework-specific patterns
     * @private
     */
    _scanDOMForFramework(patterns, document) {
        const result = {
            confidence: 0,
            components: [],
            elements: []
        };

        // Check for framework attributes
        let attributeScore = 0;
        for (const attr of patterns.attributes) {
            const elements = document.querySelectorAll(`[${attr}], [${attr}*=""]`);

            if (elements.length > 0) {
                attributeScore += Math.min(elements.length * 0.1, 0.5);

                // Collect component information
                elements.forEach(element => {
                    const component = this._analyzeComponent(element, attr);
                    if (component) {
                        result.components.push(component);
                        result.elements.push(element);
                    }
                });
            }
        }

        result.confidence = Math.min(attributeScore, 1.0);
        return result;
    }

    /**
     * Analyze individual component
     * @private
     */
    _analyzeComponent(element, detectionAttribute) {
        const component = {
            element: element,
            tagName: element.tagName.toLowerCase(),
            id: element.id || null,
            className: element.className || null,
            attributes: this._extractRelevantAttributes(element),
            depth: this._calculateElementDepth(element),
            children: element.children.length,
            detectedBy: detectionAttribute
        };

        // Framework-specific component analysis
        if (detectionAttribute.startsWith('data-react')) {
            component.framework = 'react';
            component.reactFiber = this._extractReactFiberInfo(element);
        } else if (detectionAttribute.startsWith('data-v-') || detectionAttribute.startsWith('v-')) {
            component.framework = 'vue';
            component.vueDirectives = this._extractVueDirectives(element);
        } else if (detectionAttribute.startsWith('ng-') || detectionAttribute.includes('ng')) {
            component.framework = 'angular';
            component.angularScope = this._extractAngularScope(element);
        }

        return component;
    }

    /**
     * Extract React Fiber information
     * @private
     */
    _extractReactFiberInfo(element) {
        const fiberInfo = { found: false };

        // Look for React Fiber keys
        const fiberKeys = Object.keys(element).filter(key =>
            key.startsWith('__reactInternalInstance') ||
            key.startsWith('__reactFiber') ||
            key.startsWith('_reactInternalFiber')
        );

        if (fiberKeys.length > 0) {
            fiberInfo.found = true;
            fiberInfo.fiberKey = fiberKeys[0];

            try {
                const fiber = element[fiberKeys[0]];
                if (fiber) {
                    fiberInfo.componentName = fiber.type?.name || fiber.type?.displayName;
                    fiberInfo.props = fiber.memoizedProps;
                    fiberInfo.state = fiber.memoizedState;
                }
            } catch (error) {
                // Safely handle fiber access errors
            }
        }

        return fiberInfo;
    }

    /**
     * Extract Vue directives and component info
     * @private
     */
    _extractVueDirectives(element) {
        const directives = {};
        const vueInfo = { instance: null, directives };

        // Extract Vue directives
        for (const attr of element.attributes) {
            if (attr.name.startsWith('v-') || attr.name.startsWith('data-v-')) {
                directives[attr.name] = attr.value;
            }
        }

        // Try to get Vue instance
        try {
            if (element.__vue__) {
                vueInfo.instance = {
                    componentName: element.__vue__.$options.name,
                    data: element.__vue__.$data,
                    props: element.__vue__.$props
                };
            }
        } catch (error) {
            // Safely handle Vue instance access errors
        }

        return vueInfo;
    }

    /**
     * Extract Angular scope information
     * @private
     */
    _extractAngularScope(element) {
        const angularInfo = { scope: null, controller: null };

        try {
            // Angular 1.x
            if (window.angular && angular.element) {
                const ngElement = angular.element(element);
                angularInfo.scope = ngElement.scope();
                angularInfo.controller = ngElement.controller();
            }

            // Angular 2+
            if (window.ng && window.ng.probe) {
                const debugElement = window.ng.probe(element);
                if (debugElement) {
                    angularInfo.component = debugElement.componentInstance;
                    angularInfo.context = debugElement.context;
                }
            }
        } catch (error) {
            // Safely handle Angular access errors
        }

        return angularInfo;
    }

    /**
     * Check for framework devtools
     * @private
     */
    _checkDevTools(devtoolsKey) {
        try {
            if (typeof devtoolsKey === 'string') {
                return window[devtoolsKey] ? 0.3 : 0;
            } else if (typeof devtoolsKey === 'function') {
                return devtoolsKey() ? 0.3 : 0;
            }
        } catch (error) {
            return 0;
        }
        return 0;
    }

    /**
     * Detect framework version
     * @private
     */
    _detectFrameworkVersion(frameworkName, patterns) {
        try {
            switch (frameworkName) {
                case 'react':
                    return window.React?.version ||
                        document.querySelector('[data-react-version]')?.getAttribute('data-react-version');

                case 'vue':
                    return window.Vue?.version ||
                        window.Vue?.default?.version ||
                        document.querySelector('[data-vue-version]')?.getAttribute('data-vue-version');

                case 'angular':
                    return window.ng?.VERSION?.full ||
                        window.angular?.version?.full ||
                        document.querySelector('[ng-version]')?.getAttribute('ng-version');

                case 'ember':
                    return window.Ember?.VERSION;

                case 'backbone':
                    return window.Backbone?.VERSION;

                default:
                    return null;
            }
        } catch (error) {
            return null;
        }
    }

    /**
     * Identify component boundaries in DOM tree
     * @param {Object} domTree - Serialized DOM tree
     * @returns {Map} Component boundary map
     */
    identifyComponentBoundaries(domTree) {
        if (!this.detectionResults) {
            throw new Error('Framework detection must be run first');
        }

        const boundaries = new Map();

        this._traverseForBoundaries(domTree.tree, [], boundaries);

        this.componentBoundaries = boundaries;

        console.log(`Identified ${boundaries.size} component boundaries`);

        return boundaries;
    }

    /**
     * Traverse DOM tree to find component boundaries
     * @private
     */
    _traverseForBoundaries(node, path, boundaries) {
        if (!node) return;

        // Check if current node is a component boundary
        const boundary = this._isComponentBoundary(node, path);
        if (boundary) {
            boundaries.set(path.join('.'), boundary);
        }

        // Recursively check children
        if (node.children) {
            node.children.forEach((child, index) => {
                this._traverseForBoundaries(child, [...path, index], boundaries);
            });
        }
    }

    /**
     * Determine if node represents a component boundary
     * @private
     */
    _isComponentBoundary(node, path) {
        if (!node.attributes) return null;

        const attrs = node.attributes;

        // React component detection
        if (this._hasReactBoundary(attrs)) {
            return {
                framework: 'react',
                type: 'component',
                path,
                attributes: attrs,
                confidence: 0.8
            };
        }

        // Vue component detection
        if (this._hasVueBoundary(attrs)) {
            return {
                framework: 'vue',
                type: 'component',
                path,
                attributes: attrs,
                confidence: 0.8
            };
        }

        // Angular component detection
        if (this._hasAngularBoundary(attrs)) {
            return {
                framework: 'angular',
                type: 'component',
                path,
                attributes: attrs,
                confidence: 0.8
            };
        }

        return null;
    }

    /**
     * Framework boundary detection helpers
     * @private
     */
    _hasReactBoundary(attrs) {
        return Object.keys(attrs).some(key =>
            key.startsWith('data-react') ||
            key === 'data-reactroot'
        );
    }

    _hasVueBoundary(attrs) {
        return Object.keys(attrs).some(key =>
            key.startsWith('data-v-') &&
            !key.includes('data-v-show') &&
            !key.includes('data-v-if')
        );
    }

    _hasAngularBoundary(attrs) {
        return Object.keys(attrs).some(key =>
            key.startsWith('_ngcontent-') ||
            key.startsWith('_nghost-') ||
            key === 'ng-version'
        );
    }

    /**
     * Get framework-aware diff context
     * @param {string} path - DOM path
     * @returns {Object|null} Framework context for the path
     */
    getFrameworkContext(path) {
        const pathStr = Array.isArray(path) ? path.join('.') : path;

        // Find the closest component boundary
        for (const [boundaryPath, boundary] of this.componentBoundaries) {
            if (pathStr.startsWith(boundaryPath)) {
                return boundary;
            }
        }

        return null;
    }

    /**
     * Utility methods
     */
    _getGlobalObject(objectPath) {
        return objectPath.split('.').reduce((obj, prop) => obj && obj[prop], window);
    }

    _extractRelevantAttributes(element) {
        const relevant = {};
        const importantAttrs = ['id', 'class', 'key', 'data-testid', 'data-key'];

        for (const attr of element.attributes) {
            if (importantAttrs.includes(attr.name) ||
                attr.name.startsWith('data-react') ||
                attr.name.startsWith('data-v-') ||
                attr.name.startsWith('ng-')) {
                relevant[attr.name] = attr.value;
            }
        }

        return relevant;
    }

    _calculateElementDepth(element) {
        let depth = 0;
        let current = element.parentElement;

        while (current && current !== document.documentElement) {
            depth++;
            current = current.parentElement;
        }

        return depth;
    }

    _calculateConfidence(detection) {
        return detection.confidence.total;
    }

    _determinePrimaryFramework(results) {
        if (results.detected.length === 0) return null;
        if (results.detected.length === 1) return results.detected[0];

        // Find framework with highest confidence
        let primary = null;
        let highestConfidence = 0;

        for (const framework of results.detected) {
            if (results.confidence[framework] > highestConfidence) {
                highestConfidence = results.confidence[framework];
                primary = framework;
            }
        }

        return primary;
    }

    /**
     * Get detection results
     */
    getDetectionResults() {
        return this.detectionResults;
    }

    /**
     * Get component boundaries
     */
    getComponentBoundaries() {
        return this.componentBoundaries;
    }

    /**
     * Clear cache and reset
     */
    reset() {
        this.cache.clear();
        this.detectionResults = null;
        this.componentBoundaries.clear();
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
    module.exports = FrameworkDetector;
} else if (typeof window !== 'undefined') {
    window.FrameworkDetector = FrameworkDetector;
}