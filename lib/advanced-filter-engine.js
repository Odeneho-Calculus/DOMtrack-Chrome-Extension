/**
 * DOMtrack - Advanced Filter Engine
 * Phase 5: Smart filtering and search capabilities with regular expressions
 */

class AdvancedFilterEngine {
    constructor(options = {}) {
        this.options = {
            enableRegex: true,
            enableXPath: true,
            enableCSSSelector: true,
            maxSearchHistory: 50,
            autoComplete: true,
            caseSensitive: false,
            matchWholeWord: false,
            highlightMatches: true,
            ...options
        };

        // Filter state
        this.activeFilters = new Map();
        this.searchHistory = [];
        this.ignoredPatterns = new Set();
        this.customRules = new Map();

        // Performance optimization
        this.compiledRegexCache = new Map();
        this.selectorCache = new Map();

        // Auto-completion data
        this.suggestions = {
            tags: new Set(),
            classes: new Set(),
            ids: new Set(),
            attributes: new Set()
        };

        this.initialize();
    }

    /**
     * Initialize filter engine
     */
    initialize() {
        this.setupDefaultIgnorePatterns();
        this.setupDefaultCustomRules();
    }

    /**
     * Setup default ignore patterns for dynamic content
     */
    setupDefaultIgnorePatterns() {
        const defaultPatterns = [
            // Timestamps and dynamic IDs
            /timestamp-\d+/i,
            /id_\d+_\d+/i,
            /react-text-\d+/i,
            /data-reactid="[^"]*"/i,

            // Analytics and tracking
            /ga-/i,
            /gtm-/i,
            /facebook|twitter|linkedin/i,

            // Advertising
            /ad-|ads-|adsense|doubleclick/i,

            // Common animation and transition classes
            /animate|transition|fade|slide/i,

            // Date/time stamps
            /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
            /\d{10,13}/, // Unix timestamps

            // UUIDs
            /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
        ];

        defaultPatterns.forEach(pattern => {
            this.ignoredPatterns.add(pattern);
        });
    }

    /**
     * Setup default custom filter rules
     */
    setupDefaultCustomRules() {
        // Framework-specific rules
        this.customRules.set('react-components', {
            name: 'React Components',
            pattern: /data-react|react-/i,
            description: 'Filter React-related changes'
        });

        this.customRules.set('vue-directives', {
            name: 'Vue Directives',
            pattern: /v-|data-v-/i,
            description: 'Filter Vue.js directive changes'
        });

        this.customRules.set('angular-bindings', {
            name: 'Angular Bindings',
            pattern: /ng-|data-ng-|\[.*\]|\(.*\)/i,
            description: 'Filter Angular binding changes'
        });

        // Content type rules
        this.customRules.set('style-changes', {
            name: 'Style Changes',
            pattern: /style=|class=|className/i,
            description: 'Filter styling-related changes'
        });

        this.customRules.set('text-content', {
            name: 'Text Content',
            pattern: /textContent|innerText/i,
            description: 'Filter text content changes'
        });

        this.customRules.set('form-elements', {
            name: 'Form Elements',
            pattern: /input|select|textarea|button|form/i,
            description: 'Filter form-related changes'
        });
    }

    /**
     * Apply filters to changes array
     */
    applyFilters(changes, filters = {}) {
        if (!changes || changes.length === 0) {
            return [];
        }

        const appliedFilters = { ...this.getDefaultFilters(), ...filters };
        let filteredChanges = [...changes];

        // Apply each filter sequentially
        for (const [filterType, filterOptions] of Object.entries(appliedFilters)) {
            if (!filterOptions.enabled) continue;

            switch (filterType) {
                case 'changeType':
                    filteredChanges = this.filterByChangeType(filteredChanges, filterOptions);
                    break;

                case 'elementType':
                    filteredChanges = this.filterByElementType(filteredChanges, filterOptions);
                    break;

                case 'textSearch':
                    filteredChanges = this.filterByTextSearch(filteredChanges, filterOptions);
                    break;

                case 'regexPattern':
                    filteredChanges = this.filterByRegex(filteredChanges, filterOptions);
                    break;

                case 'cssSelector':
                    filteredChanges = this.filterByCSSSelector(filteredChanges, filterOptions);
                    break;

                case 'xpathExpression':
                    filteredChanges = this.filterByXPath(filteredChanges, filterOptions);
                    break;

                case 'customRule':
                    filteredChanges = this.filterByCustomRule(filteredChanges, filterOptions);
                    break;

                case 'ignorePatterns':
                    filteredChanges = this.filterByIgnorePatterns(filteredChanges, filterOptions);
                    break;

                case 'framework':
                    filteredChanges = this.filterByFramework(filteredChanges, filterOptions);
                    break;

                case 'attribute':
                    filteredChanges = this.filterByAttribute(filteredChanges, filterOptions);
                    break;
            }
        }

        return filteredChanges;
    }

    /**
     * Filter by change type (ADDED, REMOVED, MODIFIED, MOVED)
     */
    filterByChangeType(changes, options) {
        const { types = [], exclude = false } = options;

        if (types.length === 0) return changes;

        return changes.filter(change => {
            const matchesType = types.includes(change.type);
            return exclude ? !matchesType : matchesType;
        });
    }

    /**
     * Filter by element type (tag name)
     */
    filterByElementType(changes, options) {
        const { elements = [], exclude = false } = options;

        if (elements.length === 0) return changes;

        return changes.filter(change => {
            const tagName = this.getElementTagName(change);
            const matchesElement = elements.some(element =>
                tagName.toLowerCase().includes(element.toLowerCase())
            );
            return exclude ? !matchesElement : matchesElement;
        });
    }

    /**
     * Filter by text search
     */
    filterByTextSearch(changes, options) {
        const {
            query = '',
            caseSensitive = this.options.caseSensitive,
            wholeWord = this.options.matchWholeWord,
            searchFields = ['path', 'text', 'attributes']
        } = options;

        if (!query.trim()) return changes;

        const searchRegex = this.createTextSearchRegex(query, caseSensitive, wholeWord);

        return changes.filter(change => {
            return searchFields.some(field => {
                const value = this.getSearchFieldValue(change, field);
                return searchRegex.test(value);
            });
        });
    }

    /**
     * Filter by regular expression
     */
    filterByRegex(changes, options) {
        const { pattern = '', flags = 'i', field = 'path' } = options;

        if (!pattern || !this.options.enableRegex) return changes;

        try {
            const regex = this.getCompiledRegex(pattern, flags);

            return changes.filter(change => {
                const value = this.getSearchFieldValue(change, field);
                return regex.test(value);
            });

        } catch (error) {
            console.warn('Invalid regex pattern:', pattern, error);
            return changes;
        }
    }

    /**
     * Filter by CSS selector
     */
    filterByCSSSelector(changes, options) {
        const { selector = '', exclude = false } = options;

        if (!selector || !this.options.enableCSSSelector) return changes;

        return changes.filter(change => {
            const matches = this.matchesCSSSelector(change, selector);
            return exclude ? !matches : matches;
        });
    }

    /**
     * Filter by XPath expression
     */
    filterByXPath(changes, options) {
        const { expression = '', exclude = false } = options;

        if (!expression || !this.options.enableXPath) return changes;

        return changes.filter(change => {
            const matches = this.matchesXPath(change, expression);
            return exclude ? !matches : matches;
        });
    }

    /**
     * Filter by custom rule
     */
    filterByCustomRule(changes, options) {
        const { ruleName = '', exclude = false } = options;

        const rule = this.customRules.get(ruleName);
        if (!rule) return changes;

        return changes.filter(change => {
            const matches = this.matchesCustomRule(change, rule);
            return exclude ? !matches : matches;
        });
    }

    /**
     * Filter by ignore patterns
     */
    filterByIgnorePatterns(changes, options) {
        const { enabled = true } = options;

        if (!enabled) return changes;

        return changes.filter(change => {
            return !this.matchesIgnorePattern(change);
        });
    }

    /**
     * Filter by framework-specific patterns
     */
    filterByFramework(changes, options) {
        const { frameworks = [], exclude = false } = options;

        if (frameworks.length === 0) return changes;

        return changes.filter(change => {
            const matchesFramework = frameworks.some(framework =>
                this.matchesFrameworkPattern(change, framework)
            );
            return exclude ? !matchesFramework : matchesFramework;
        });
    }

    /**
     * Filter by specific attributes
     */
    filterByAttribute(changes, options) {
        const { attributes = [], values = [], exclude = false } = options;

        if (attributes.length === 0) return changes;

        return changes.filter(change => {
            const matchesAttribute = this.matchesAttributeFilter(change, attributes, values);
            return exclude ? !matchesAttribute : matchesAttribute;
        });
    }

    /**
     * Perform advanced search with multiple criteria
     */
    advancedSearch(changes, searchCriteria) {
        const {
            query = '',
            filters = {},
            sortBy = 'timestamp',
            sortOrder = 'desc',
            limit = null,
            highlight = this.options.highlightMatches
        } = searchCriteria;

        // Save search to history
        if (query.trim()) {
            this.addToSearchHistory(query);
        }

        // Apply filters
        let results = this.applyFilters(changes, filters);

        // Apply text search if query provided
        if (query.trim()) {
            const textFilter = {
                enabled: true,
                query: query,
                caseSensitive: filters.caseSensitive || false,
                wholeWord: filters.wholeWord || false
            };
            results = this.filterByTextSearch(results, textFilter);
        }

        // Sort results
        results = this.sortResults(results, sortBy, sortOrder);

        // Apply limit
        if (limit && limit > 0) {
            results = results.slice(0, limit);
        }

        // Add highlighting
        if (highlight && query.trim()) {
            results = results.map(change => ({
                ...change,
                highlighted: this.highlightMatches(change, query)
            }));
        }

        return {
            results,
            totalMatches: results.length,
            query,
            filters: filters,
            appliedAt: Date.now()
        };
    }

    /**
     * Get search suggestions based on input
     */
    getSearchSuggestions(input, type = 'all') {
        const suggestions = [];
        const lowerInput = input.toLowerCase();

        switch (type) {
            case 'tags':
                this.suggestions.tags.forEach(tag => {
                    if (tag.toLowerCase().includes(lowerInput)) {
                        suggestions.push({ type: 'tag', value: tag, description: `<${tag}> elements` });
                    }
                });
                break;

            case 'classes':
                this.suggestions.classes.forEach(className => {
                    if (className.toLowerCase().includes(lowerInput)) {
                        suggestions.push({ type: 'class', value: `.${className}`, description: `Class: ${className}` });
                    }
                });
                break;

            case 'ids':
                this.suggestions.ids.forEach(id => {
                    if (id.toLowerCase().includes(lowerInput)) {
                        suggestions.push({ type: 'id', value: `#${id}`, description: `ID: ${id}` });
                    }
                });
                break;

            case 'attributes':
                this.suggestions.attributes.forEach(attr => {
                    if (attr.toLowerCase().includes(lowerInput)) {
                        suggestions.push({ type: 'attribute', value: `[${attr}]`, description: `Attribute: ${attr}` });
                    }
                });
                break;

            default:
                // Return all suggestions
                suggestions.push(
                    ...this.getSearchSuggestions(input, 'tags'),
                    ...this.getSearchSuggestions(input, 'classes'),
                    ...this.getSearchSuggestions(input, 'ids'),
                    ...this.getSearchSuggestions(input, 'attributes')
                );
                break;
        }

        return suggestions.slice(0, 20); // Limit suggestions
    }

    /**
     * Build suggestion database from changes
     */
    buildSuggestions(changes) {
        changes.forEach(change => {
            // Extract tag names
            const tagName = this.getElementTagName(change);
            if (tagName) {
                this.suggestions.tags.add(tagName);
            }

            // Extract classes from path or attributes
            const classes = this.extractClasses(change);
            classes.forEach(className => {
                this.suggestions.classes.add(className);
            });

            // Extract IDs
            const ids = this.extractIds(change);
            ids.forEach(id => {
                this.suggestions.ids.add(id);
            });

            // Extract attribute names
            const attributes = this.extractAttributes(change);
            attributes.forEach(attr => {
                this.suggestions.attributes.add(attr);
            });
        });
    }

    /**
     * Helper methods
     */
    getDefaultFilters() {
        return {
            changeType: { enabled: false, types: [] },
            elementType: { enabled: false, elements: [] },
            textSearch: { enabled: false, query: '' },
            regexPattern: { enabled: false, pattern: '', flags: 'i' },
            cssSelector: { enabled: false, selector: '' },
            xpathExpression: { enabled: false, expression: '' },
            customRule: { enabled: false, ruleName: '' },
            ignorePatterns: { enabled: true },
            framework: { enabled: false, frameworks: [] },
            attribute: { enabled: false, attributes: [], values: [] }
        };
    }

    getElementTagName(change) {
        // Extract tag name from change object
        if (change.tagName) return change.tagName;
        if (change.path) {
            const match = change.path.match(/<(\w+)/);
            return match ? match[1] : '';
        }
        return change.nodeType || '';
    }

    getSearchFieldValue(change, field) {
        switch (field) {
            case 'path':
                return change.path || '';
            case 'text':
                return change.text || change.textContent || '';
            case 'attributes':
                return JSON.stringify(change.attributes || {});
            case 'before':
                return JSON.stringify(change.before || {});
            case 'after':
                return JSON.stringify(change.after || {});
            default:
                return JSON.stringify(change);
        }
    }

    createTextSearchRegex(query, caseSensitive, wholeWord) {
        let pattern = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // Escape special chars

        if (wholeWord) {
            pattern = `\\b${pattern}\\b`;
        }

        const flags = caseSensitive ? 'g' : 'gi';
        return new RegExp(pattern, flags);
    }

    getCompiledRegex(pattern, flags) {
        const key = `${pattern}:${flags}`;

        if (!this.compiledRegexCache.has(key)) {
            const regex = new RegExp(pattern, flags);
            this.compiledRegexCache.set(key, regex);
        }

        return this.compiledRegexCache.get(key);
    }

    matchesCSSSelector(change, selector) {
        // Simplified CSS selector matching
        // In a real implementation, you'd use a proper CSS selector engine
        const path = change.path || '';

        // Basic selectors
        if (selector.startsWith('#')) {
            const id = selector.substring(1);
            return path.includes(`id="${id}"`);
        }

        if (selector.startsWith('.')) {
            const className = selector.substring(1);
            return path.includes(`class="${className}"`) || path.includes(`class=".*${className}.*"`);
        }

        // Tag selector
        return path.includes(`<${selector}`) || path.includes(`<${selector.toUpperCase()}`);
    }

    matchesXPath(change, expression) {
        // Simplified XPath matching
        // In a real implementation, you'd use a proper XPath evaluator
        const path = change.path || '';

        // Basic XPath expressions
        if (expression.includes('//')) {
            const tagName = expression.split('//')[1].split('[')[0];
            return path.includes(`<${tagName}`);
        }

        return false;
    }

    matchesCustomRule(change, rule) {
        const value = this.getSearchFieldValue(change, 'path');
        return rule.pattern.test(value);
    }

    matchesIgnorePattern(change) {
        const value = this.getSearchFieldValue(change, 'path');

        for (const pattern of this.ignoredPatterns) {
            if (pattern.test(value)) {
                return true;
            }
        }

        return false;
    }

    matchesFrameworkPattern(change, framework) {
        const patterns = {
            'react': /react-|data-react/i,
            'vue': /v-|data-v-/i,
            'angular': /ng-|data-ng-|\[.*\]|\(.*\)/i,
            'jquery': /jquery|\$\(/i,
            'bootstrap': /bootstrap|bs-/i
        };

        const pattern = patterns[framework.toLowerCase()];
        if (!pattern) return false;

        const value = this.getSearchFieldValue(change, 'path');
        return pattern.test(value);
    }

    matchesAttributeFilter(change, attributes, values) {
        const changeAttrs = change.attributes || {};

        return attributes.some(attr => {
            if (!(attr in changeAttrs)) return false;

            if (values.length === 0) return true;

            const attrValue = changeAttrs[attr];
            return values.some(value =>
                String(attrValue).toLowerCase().includes(String(value).toLowerCase())
            );
        });
    }

    extractClasses(change) {
        const classes = [];
        const value = this.getSearchFieldValue(change, 'path');
        const classMatches = value.match(/class="([^"]*)"/g) || [];

        classMatches.forEach(match => {
            const classNames = match.replace(/class="([^"]*)"/, '$1').split(/\s+/);
            classes.push(...classNames.filter(name => name.trim()));
        });

        return classes;
    }

    extractIds(change) {
        const ids = [];
        const value = this.getSearchFieldValue(change, 'path');
        const idMatches = value.match(/id="([^"]*)"/g) || [];

        idMatches.forEach(match => {
            const id = match.replace(/id="([^"]*)"/, '$1');
            if (id.trim()) ids.push(id);
        });

        return ids;
    }

    extractAttributes(change) {
        const attributes = [];
        const changeAttrs = change.attributes || {};

        Object.keys(changeAttrs).forEach(attr => {
            attributes.push(attr);
        });

        return attributes;
    }

    addToSearchHistory(query) {
        const trimmedQuery = query.trim();
        if (!trimmedQuery) return;

        // Remove if already exists
        const index = this.searchHistory.indexOf(trimmedQuery);
        if (index > -1) {
            this.searchHistory.splice(index, 1);
        }

        // Add to beginning
        this.searchHistory.unshift(trimmedQuery);

        // Limit history size
        if (this.searchHistory.length > this.options.maxSearchHistory) {
            this.searchHistory.pop();
        }
    }

    sortResults(results, sortBy, sortOrder) {
        return results.sort((a, b) => {
            let aVal, bVal;

            switch (sortBy) {
                case 'timestamp':
                    aVal = a.timestamp || 0;
                    bVal = b.timestamp || 0;
                    break;
                case 'type':
                    aVal = a.type || '';
                    bVal = b.type || '';
                    break;
                case 'path':
                    aVal = a.path || '';
                    bVal = b.path || '';
                    break;
                default:
                    return 0;
            }

            if (sortOrder === 'desc') {
                return aVal < bVal ? 1 : (aVal > bVal ? -1 : 0);
            } else {
                return aVal > bVal ? 1 : (aVal < bVal ? -1 : 0);
            }
        });
    }

    highlightMatches(change, query) {
        const highlighted = {};
        const searchRegex = this.createTextSearchRegex(query, false, false);

        ['path', 'text', 'attributes'].forEach(field => {
            const value = this.getSearchFieldValue(change, field);
            highlighted[field] = value.replace(searchRegex, '<mark>$&</mark>');
        });

        return highlighted;
    }

    /**
     * Public API methods
     */
    addIgnorePattern(pattern) {
        if (typeof pattern === 'string') {
            pattern = new RegExp(pattern, 'i');
        }
        this.ignoredPatterns.add(pattern);
    }

    removeIgnorePattern(pattern) {
        this.ignoredPatterns.delete(pattern);
    }

    addCustomRule(name, rule) {
        this.customRules.set(name, rule);
    }

    removeCustomRule(name) {
        this.customRules.delete(name);
    }

    getCustomRules() {
        return Array.from(this.customRules.entries()).map(([name, rule]) => ({
            name,
            ...rule
        }));
    }

    getSearchHistory() {
        return [...this.searchHistory];
    }

    clearSearchHistory() {
        this.searchHistory.length = 0;
    }

    clearCache() {
        this.compiledRegexCache.clear();
        this.selectorCache.clear();
    }

    getStats() {
        return {
            ignorePatterns: this.ignoredPatterns.size,
            customRules: this.customRules.size,
            searchHistory: this.searchHistory.length,
            cachedRegex: this.compiledRegexCache.size,
            suggestions: {
                tags: this.suggestions.tags.size,
                classes: this.suggestions.classes.size,
                ids: this.suggestions.ids.size,
                attributes: this.suggestions.attributes.size
            }
        };
    }

    /**
     * Destroy filter engine
     */
    destroy() {
        this.activeFilters.clear();
        this.ignoredPatterns.clear();
        this.customRules.clear();
        this.compiledRegexCache.clear();
        this.selectorCache.clear();
        this.searchHistory.length = 0;

        Object.keys(this.suggestions).forEach(key => {
            this.suggestions[key].clear();
        });
    }
}

// Export for use in extension context
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AdvancedFilterEngine;
} else if (typeof window !== 'undefined') {
    window.AdvancedFilterEngine = AdvancedFilterEngine;
}