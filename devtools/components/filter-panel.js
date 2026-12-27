/**
 * DOMtrack - Advanced Filter Panel Component
 * Phase 4: DevTools Panel UI - Advanced filtering and search capabilities
 */

class FilterPanel {
    constructor(container, options = {}) {
        this.container = container;
        this.options = {
            enableRegex: true,
            enableXPath: true,
            enableCSS: true,
            maxSearchHistory: 20,
            autoComplete: true,
            caseSensitive: false,
            highlightMatches: true,
            ...options
        };

        // State
        this.filters = {
            text: '',
            elementTypes: new Set(['div', 'span', 'a', 'img', 'input', 'button']),
            changeTypes: new Set(['added', 'removed', 'modified', 'moved']),
            attributes: new Map(),
            framework: null,
            depth: { min: 0, max: Infinity },
            nodeCount: { min: 0, max: Infinity }
        };

        this.searchHistory = [];
        this.activeFilters = new Map();
        this.suggestions = [];

        // Event callbacks
        this.callbacks = {
            onFilterChange: null,
            onSearchExecute: null,
            onFilterReset: null
        };

        // DOM elements
        this.elements = {};

        this.initialize();
    }

    /**
     * Initialize the filter panel
     */
    initialize() {
        this.createDOM();
        this.setupEventListeners();
        this.loadSearchHistory();
        this.setupAutoComplete();

        console.log('FilterPanel initialized');
    }

    /**
     * Create the DOM structure
     */
    createDOM() {
        this.container.innerHTML = `
            <div class="filter-panel">
                <!-- Filter Header -->
                <div class="filter-header">
                    <h3>Filters & Search</h3>
                    <div class="filter-header-actions">
                        <button class="btn btn-icon toggle-advanced" title="Toggle advanced filters" aria-expanded="false">
                            <svg class="icon" viewBox="0 0 24 24">
                                <path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/>
                            </svg>
                        </button>
                        <button class="btn btn-sm reset-filters" title="Reset all filters">
                            Reset
                        </button>
                    </div>
                </div>

                <!-- Quick Search -->
                <div class="quick-search">
                    <div class="search-input-container">
                        <input type="text"
                               class="search-input"
                               placeholder="Search elements, attributes, or content..."
                               aria-label="Search DOM elements"
                               autocomplete="off"
                               spellcheck="false">

                        <div class="search-input-actions">
                            <button class="btn btn-icon search-mode-toggle" title="Toggle search mode" data-mode="text">
                                <svg class="icon" viewBox="0 0 24 24">
                                    <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
                                </svg>
                            </button>

                            <button class="btn btn-icon search-execute" title="Execute search">
                                <svg class="icon" viewBox="0 0 24 24">
                                    <path d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"/>
                                </svg>
                            </button>
                        </div>
                    </div>

                    <!-- Search Mode Indicator -->
                    <div class="search-mode-indicator">
                        <span class="mode-label">Text Search</span>
                        <div class="mode-options">
                            <button class="mode-option active" data-mode="text" title="Text search">
                                <span>TEXT</span>
                            </button>
                            <button class="mode-option" data-mode="regex" title="Regular expression">
                                <span>REGEX</span>
                            </button>
                            <button class="mode-option" data-mode="xpath" title="XPath expression">
                                <span>XPATH</span>
                            </button>
                            <button class="mode-option" data-mode="css" title="CSS selector">
                                <span>CSS</span>
                            </button>
                        </div>
                    </div>

                    <!-- Search Options -->
                    <div class="search-options">
                        <label class="search-option">
                            <input type="checkbox" class="case-sensitive-toggle">
                            <span>Case sensitive</span>
                        </label>
                        <label class="search-option">
                            <input type="checkbox" class="whole-word-toggle">
                            <span>Whole word</span>
                        </label>
                        <label class="search-option">
                            <input type="checkbox" class="highlight-matches-toggle" checked>
                            <span>Highlight matches</span>
                        </label>
                    </div>

                    <!-- Autocomplete Dropdown -->
                    <div class="autocomplete-dropdown" style="display: none;">
                        <div class="autocomplete-section">
                            <div class="autocomplete-header">Recent Searches</div>
                            <div class="autocomplete-items recent-searches"></div>
                        </div>
                        <div class="autocomplete-section">
                            <div class="autocomplete-header">Suggestions</div>
                            <div class="autocomplete-items suggestions"></div>
                        </div>
                    </div>
                </div>

                <!-- Quick Filters -->
                <div class="quick-filters">
                    <div class="filter-group">
                        <div class="filter-group-header">
                            <span class="filter-group-title">Change Types</span>
                            <button class="filter-group-toggle" data-group="change-types">
                                <svg class="icon" viewBox="0 0 24 24">
                                    <path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/>
                                </svg>
                            </button>
                        </div>
                        <div class="filter-group-content">
                            <label class="filter-checkbox">
                                <input type="checkbox" data-filter="change-type" data-value="added" checked>
                                <span class="filter-label added">
                                    <span class="filter-color"></span>
                                    Added
                                    <span class="filter-count">0</span>
                                </span>
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" data-filter="change-type" data-value="removed" checked>
                                <span class="filter-label removed">
                                    <span class="filter-color"></span>
                                    Removed
                                    <span class="filter-count">0</span>
                                </span>
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" data-filter="change-type" data-value="modified" checked>
                                <span class="filter-label modified">
                                    <span class="filter-color"></span>
                                    Modified
                                    <span class="filter-count">0</span>
                                </span>
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" data-filter="change-type" data-value="moved" checked>
                                <span class="filter-label moved">
                                    <span class="filter-color"></span>
                                    Moved
                                    <span class="filter-count">0</span>
                                </span>
                            </label>
                        </div>
                    </div>

                    <div class="filter-group">
                        <div class="filter-group-header">
                            <span class="filter-group-title">Element Types</span>
                            <button class="filter-group-toggle" data-group="element-types">
                                <svg class="icon" viewBox="0 0 24 24">
                                    <path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/>
                                </svg>
                            </button>
                        </div>
                        <div class="filter-group-content">
                            <div class="element-type-filters">
                                <!-- Will be populated dynamically -->
                            </div>
                            <div class="element-type-input">
                                <input type="text" class="element-type-add" placeholder="Add element type..." maxlength="20">
                                <button class="btn btn-sm add-element-type">Add</button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Advanced Filters (initially hidden) -->
                <div class="advanced-filters" style="display: none;">
                    <!-- Attribute Filters -->
                    <div class="filter-group">
                        <div class="filter-group-header">
                            <span class="filter-group-title">Attributes</span>
                        </div>
                        <div class="filter-group-content">
                            <div class="attribute-filters">
                                <!-- Dynamic attribute filters -->
                            </div>
                            <div class="attribute-filter-input">
                                <input type="text" class="attr-name" placeholder="Attribute name">
                                <select class="attr-operator">
                                    <option value="exists">exists</option>
                                    <option value="equals">equals</option>
                                    <option value="contains">contains</option>
                                    <option value="starts">starts with</option>
                                    <option value="ends">ends with</option>
                                    <option value="regex">matches regex</option>
                                </select>
                                <input type="text" class="attr-value" placeholder="Value (if applicable)">
                                <button class="btn btn-sm add-attribute-filter">Add</button>
                            </div>
                        </div>
                    </div>

                    <!-- Framework Filter -->
                    <div class="filter-group">
                        <div class="filter-group-header">
                            <span class="filter-group-title">Framework</span>
                        </div>
                        <div class="filter-group-content">
                            <select class="framework-filter">
                                <option value="">Any framework</option>
                                <option value="react">React</option>
                                <option value="vue">Vue.js</option>
                                <option value="angular">Angular</option>
                                <option value="svelte">Svelte</option>
                                <option value="ember">Ember.js</option>
                                <option value="backbone">Backbone.js</option>
                            </select>
                        </div>
                    </div>

                    <!-- Depth Filter -->
                    <div class="filter-group">
                        <div class="filter-group-header">
                            <span class="filter-group-title">Depth Range</span>
                        </div>
                        <div class="filter-group-content">
                            <div class="range-filter">
                                <label>Min: <input type="number" class="depth-min" value="0" min="0"></label>
                                <label>Max: <input type="number" class="depth-max" value="50" min="0"></label>
                            </div>
                        </div>
                    </div>

                    <!-- Node Count Filter -->
                    <div class="filter-group">
                        <div class="filter-group-header">
                            <span class="filter-group-title">Children Count</span>
                        </div>
                        <div class="filter-group-content">
                            <div class="range-filter">
                                <label>Min: <input type="number" class="nodes-min" value="0" min="0"></label>
                                <label>Max: <input type="number" class="nodes-max" value="1000" min="0"></label>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Active Filters Display -->
                <div class="active-filters">
                    <div class="active-filters-header">
                        <span class="active-filters-title">Active Filters</span>
                        <span class="active-filters-count">0</span>
                    </div>
                    <div class="active-filters-list">
                        <!-- Active filter chips will be added here -->
                    </div>
                </div>

                <!-- Filter Actions -->
                <div class="filter-actions">
                    <button class="btn btn-primary apply-filters">Apply Filters</button>
                    <button class="btn btn-secondary save-filter-preset">Save Preset</button>
                    <button class="btn btn-secondary load-filter-preset">Load Preset</button>
                </div>

                <!-- Filter Presets Dropdown -->
                <div class="filter-presets-dropdown" style="display: none;">
                    <div class="preset-section">
                        <div class="preset-header">Saved Presets</div>
                        <div class="preset-items">
                            <!-- Saved presets will be listed here -->
                        </div>
                    </div>
                    <div class="preset-actions">
                        <input type="text" class="preset-name-input" placeholder="Preset name...">
                        <button class="btn btn-sm save-preset">Save</button>
                    </div>
                </div>

                <!-- Search Results Summary -->
                <div class="search-results-summary" style="display: none;">
                    <div class="results-info">
                        <span class="results-count">0 results found</span>
                        <span class="results-time">in 0ms</span>
                    </div>
                    <div class="results-actions">
                        <button class="btn btn-sm expand-results">Expand All Results</button>
                        <button class="btn btn-sm export-results">Export Results</button>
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
        const root = this.container.querySelector('.filter-panel');

        this.elements = {
            root,
            searchInput: root.querySelector('.search-input'),
            searchExecute: root.querySelector('.search-execute'),
            toggleAdvanced: root.querySelector('.toggle-advanced'),
            advancedFilters: root.querySelector('.advanced-filters'),
            quickFilters: root.querySelector('.quick-filters'),
            resetFilters: root.querySelector('.reset-filters'),
            applyFilters: root.querySelector('.apply-filters'),

            // Search mode
            modeOptions: root.querySelectorAll('.mode-option'),
            modeLabel: root.querySelector('.mode-label'),

            // Search options
            caseSensitive: root.querySelector('.case-sensitive-toggle'),
            wholeWord: root.querySelector('.whole-word-toggle'),
            highlightMatches: root.querySelector('.highlight-matches-toggle'),

            // Autocomplete
            autocompleteDropdown: root.querySelector('.autocomplete-dropdown'),
            recentSearches: root.querySelector('.recent-searches'),
            suggestions: root.querySelector('.suggestions'),

            // Filter groups
            changeTypeFilters: root.querySelectorAll('[data-filter="change-type"]'),
            elementTypeFilters: root.querySelector('.element-type-filters'),
            elementTypeInput: root.querySelector('.element-type-add'),
            addElementType: root.querySelector('.add-element-type'),

            // Attribute filters
            attributeFilters: root.querySelector('.attribute-filters'),
            attrName: root.querySelector('.attr-name'),
            attrOperator: root.querySelector('.attr-operator'),
            attrValue: root.querySelector('.attr-value'),
            addAttributeFilter: root.querySelector('.add-attribute-filter'),

            // Other filters
            frameworkFilter: root.querySelector('.framework-filter'),
            depthMin: root.querySelector('.depth-min'),
            depthMax: root.querySelector('.depth-max'),
            nodesMin: root.querySelector('.nodes-min'),
            nodesMax: root.querySelector('.nodes-max'),

            // Active filters
            activeFiltersList: root.querySelector('.active-filters-list'),
            activeFiltersCount: root.querySelector('.active-filters-count'),

            // Results
            resultsSection: root.querySelector('.search-results-summary'),
            resultsCount: root.querySelector('.results-count'),
            resultsTime: root.querySelector('.results-time')
        };
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Search input
        this.elements.searchInput.addEventListener('input', this.handleSearchInput.bind(this));
        this.elements.searchInput.addEventListener('keydown', this.handleSearchKeydown.bind(this));
        this.elements.searchInput.addEventListener('focus', this.showAutoComplete.bind(this));

        // Search execution
        this.elements.searchExecute.addEventListener('click', this.executeSearch.bind(this));

        // Search modes
        this.elements.modeOptions.forEach(option => {
            option.addEventListener('click', (e) => {
                this.setSearchMode(e.target.dataset.mode);
            });
        });

        // Toggle advanced filters
        this.elements.toggleAdvanced.addEventListener('click', this.toggleAdvanced.bind(this));

        // Filter controls
        this.elements.resetFilters.addEventListener('click', this.resetAllFilters.bind(this));
        this.elements.applyFilters.addEventListener('click', this.applyFilters.bind(this));

        // Change type filters
        this.elements.changeTypeFilters.forEach(filter => {
            filter.addEventListener('change', this.handleFilterChange.bind(this));
        });

        // Element type management
        this.elements.addElementType.addEventListener('click', this.addElementType.bind(this));
        this.elements.elementTypeInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                this.addElementType();
            }
        });

        // Attribute filter management
        this.elements.addAttributeFilter.addEventListener('click', this.addAttributeFilter.bind(this));

        // Framework and range filters
        this.elements.frameworkFilter.addEventListener('change', this.handleFilterChange.bind(this));
        [this.elements.depthMin, this.elements.depthMax, this.elements.nodesMin, this.elements.nodesMax].forEach(input => {
            input.addEventListener('input', this.handleFilterChange.bind(this));
        });

        // Filter group toggles
        this.container.addEventListener('click', (e) => {
            if (e.target.matches('.filter-group-toggle')) {
                this.toggleFilterGroup(e.target);
            }
        });

        // Outside clicks
        document.addEventListener('click', this.handleOutsideClick.bind(this));

        // Search options
        [this.elements.caseSensitive, this.elements.wholeWord, this.elements.highlightMatches].forEach(option => {
            option.addEventListener('change', this.handleSearchOptionsChange.bind(this));
        });
    }

    /**
     * Setup autocomplete functionality
     */
    setupAutoComplete() {
        // Common element selectors and patterns for suggestions
        this.commonSuggestions = [
            // Common element types
            'div', 'span', 'a', 'img', 'input', 'button', 'form', 'table', 'ul', 'li',
            'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'footer', 'nav', 'section',

            // Common attributes
            'id=', 'class=', 'data-', 'aria-', 'role=', 'href=', 'src=', 'alt=', 'title=',

            // CSS selectors
            '.class-name', '#element-id', '[attribute]', '[attribute=value]', ':hover', ':focus',

            // XPath expressions
            '//div', '//span', '//*[@class]', '//*[@id]', '//button[contains(@class, "btn")]',

            // Regex patterns
            '^text', 'text$', '.*text.*', '\\d+', '[a-zA-Z]+', '\\w+'
        ];
    }

    /**
     * Handle search input changes
     */
    handleSearchInput(e) {
        const query = e.target.value;

        if (query.length >= 2) {
            this.updateAutoComplete(query);
            this.showAutoComplete();
        } else {
            this.hideAutoComplete();
        }
    }

    /**
     * Handle search input keyboard navigation
     */
    handleSearchKeydown(e) {
        switch (e.key) {
            case 'Enter':
                e.preventDefault();
                this.executeSearch();
                break;
            case 'Escape':
                this.hideAutoComplete();
                break;
            case 'ArrowDown':
                e.preventDefault();
                this.navigateAutoComplete('down');
                break;
            case 'ArrowUp':
                e.preventDefault();
                this.navigateAutoComplete('up');
                break;
        }
    }

    /**
     * Execute search with current filters
     */
    executeSearch() {
        const query = this.elements.searchInput.value.trim();
        if (!query && !this.hasActiveFilters()) {
            return;
        }

        const startTime = performance.now();

        // Build search criteria
        const searchCriteria = this.buildSearchCriteria(query);

        // Add to search history
        if (query) {
            this.addToSearchHistory(query);
        }

        // Execute callback
        if (this.callbacks.onSearchExecute) {
            const results = this.callbacks.onSearchExecute(searchCriteria);

            // Update results display
            const endTime = performance.now();
            this.updateSearchResults(results, endTime - startTime);
        }

        this.hideAutoComplete();
    }

    /**
     * Build search criteria object
     */
    buildSearchCriteria(query) {
        const criteria = {
            query: query,
            mode: this.getCurrentSearchMode(),
            options: {
                caseSensitive: this.elements.caseSensitive.checked,
                wholeWord: this.elements.wholeWord.checked,
                highlightMatches: this.elements.highlightMatches.checked
            },
            filters: {
                changeTypes: Array.from(this.elements.changeTypeFilters)
                    .filter(cb => cb.checked)
                    .map(cb => cb.dataset.value),
                elementTypes: this.getActiveElementTypes(),
                attributes: this.getActiveAttributeFilters(),
                framework: this.elements.frameworkFilter.value || null,
                depth: {
                    min: parseInt(this.elements.depthMin.value) || 0,
                    max: parseInt(this.elements.depthMax.value) || Infinity
                },
                nodeCount: {
                    min: parseInt(this.elements.nodesMin.value) || 0,
                    max: parseInt(this.elements.nodesMax.value) || Infinity
                }
            }
        };

        return criteria;
    }

    /**
     * Set search mode
     */
    setSearchMode(mode) {
        // Update UI
        this.elements.modeOptions.forEach(option => {
            option.classList.toggle('active', option.dataset.mode === mode);
        });

        // Update search input placeholder and validation
        const placeholders = {
            text: 'Search elements, attributes, or content...',
            regex: 'Enter regular expression pattern...',
            xpath: 'Enter XPath expression...',
            css: 'Enter CSS selector...'
        };

        this.elements.searchInput.placeholder = placeholders[mode];
        this.elements.modeLabel.textContent = mode.toUpperCase() + ' Search';

        // Update autocomplete suggestions
        this.updateAutoComplete(this.elements.searchInput.value);
    }

    /**
     * Get current search mode
     */
    getCurrentSearchMode() {
        const activeMode = this.container.querySelector('.mode-option.active');
        return activeMode ? activeMode.dataset.mode : 'text';
    }

    /**
     * Update autocomplete suggestions
     */
    updateAutoComplete(query) {
        const mode = this.getCurrentSearchMode();
        let suggestions = [];

        // Get mode-specific suggestions
        switch (mode) {
            case 'css':
                suggestions = this.getCSSSelectors(query);
                break;
            case 'xpath':
                suggestions = this.getXPathExpressions(query);
                break;
            case 'regex':
                suggestions = this.getRegexPatterns(query);
                break;
            default:
                suggestions = this.getTextSuggestions(query);
        }

        this.renderAutoComplete(suggestions);
    }

    /**
     * Get CSS selector suggestions
     */
    getCSSSelectors(query) {
        return this.commonSuggestions
            .filter(s => s.includes('.') || s.includes('#') || s.includes('[') || s.includes(':'))
            .filter(s => s.toLowerCase().includes(query.toLowerCase()))
            .slice(0, 8);
    }

    /**
     * Get XPath expression suggestions
     */
    getXPathExpressions(query) {
        return this.commonSuggestions
            .filter(s => s.startsWith('//') || s.startsWith('//*'))
            .filter(s => s.toLowerCase().includes(query.toLowerCase()))
            .slice(0, 8);
    }

    /**
     * Get regex pattern suggestions
     */
    getRegexPatterns(query) {
        return this.commonSuggestions
            .filter(s => s.includes('\\') || s.includes('^') || s.includes('$') || s.includes('.*'))
            .filter(s => s.toLowerCase().includes(query.toLowerCase()))
            .slice(0, 8);
    }

    /**
     * Get text search suggestions
     */
    getTextSuggestions(query) {
        return this.commonSuggestions
            .filter(s => !s.includes('\\') && !s.startsWith('//'))
            .filter(s => s.toLowerCase().includes(query.toLowerCase()))
            .slice(0, 8);
    }

    /**
     * Show autocomplete dropdown
     */
    showAutoComplete() {
        this.elements.autocompleteDropdown.style.display = 'block';
        this.renderRecentSearches();
    }

    /**
     * Hide autocomplete dropdown
     */
    hideAutoComplete() {
        this.elements.autocompleteDropdown.style.display = 'none';
    }

    /**
     * Render autocomplete suggestions
     */
    renderAutoComplete(suggestions) {
        this.elements.suggestions.innerHTML = suggestions.map(suggestion => `
            <div class="autocomplete-item" data-value="${suggestion}">
                <span class="suggestion-text">${this.highlightQuery(suggestion)}</span>
                <span class="suggestion-type">${this.getSuggestionType(suggestion)}</span>
            </div>
        `).join('');
    }

    /**
     * Render recent searches
     */
    renderRecentSearches() {
        this.elements.recentSearches.innerHTML = this.searchHistory.slice(0, 5).map(search => `
            <div class="autocomplete-item" data-value="${search}">
                <span class="suggestion-text">${search}</span>
                <span class="suggestion-type">recent</span>
            </div>
        `).join('');
    }

    /**
     * Add element type filter
     */
    addElementType() {
        const elementType = this.elements.elementTypeInput.value.trim();
        if (!elementType) return;

        const filterHTML = `
            <label class="filter-checkbox">
                <input type="checkbox" data-filter="element-type" data-value="${elementType}" checked>
                <span class="filter-label">
                    ${elementType}
                    <button class="filter-remove" title="Remove filter">×</button>
                </span>
            </label>
        `;

        this.elements.elementTypeFilters.insertAdjacentHTML('beforeend', filterHTML);
        this.elements.elementTypeInput.value = '';

        this.handleFilterChange();
    }

    /**
     * Add attribute filter
     */
    addAttributeFilter() {
        const name = this.elements.attrName.value.trim();
        const operator = this.elements.attrOperator.value;
        const value = this.elements.attrValue.value.trim();

        if (!name) return;

        const filterId = `attr_${Date.now()}`;
        const displayText = value ? `${name} ${operator} "${value}"` : `${name} ${operator}`;

        const filterHTML = `
            <div class="attribute-filter" data-filter-id="${filterId}">
                <span class="filter-text">${displayText}</span>
                <button class="filter-remove" title="Remove filter">×</button>
            </div>
        `;

        this.elements.attributeFilters.insertAdjacentHTML('beforeend', filterHTML);

        // Store filter data
        this.activeFilters.set(filterId, { name, operator, value });

        // Clear inputs
        this.elements.attrName.value = '';
        this.elements.attrValue.value = '';

        this.handleFilterChange();
    }

    /**
     * Handle filter changes
     */
    handleFilterChange() {
        this.updateActiveFilters();

        if (this.callbacks.onFilterChange) {
            this.callbacks.onFilterChange(this.buildSearchCriteria(''));
        }
    }

    /**
     * Update active filters display
     */
    updateActiveFilters() {
        const activeCount = this.getActiveFilterCount();
        this.elements.activeFiltersCount.textContent = activeCount;

        // Update apply button state
        this.elements.applyFilters.disabled = !this.hasActiveFilters() && !this.elements.searchInput.value.trim();
    }

    /**
     * Get active filter count
     */
    getActiveFilterCount() {
        let count = 0;

        // Change type filters
        count += Array.from(this.elements.changeTypeFilters).filter(cb => cb.checked).length;

        // Element type filters
        count += this.elements.elementTypeFilters.querySelectorAll('input:checked').length;

        // Attribute filters
        count += this.elements.attributeFilters.children.length;

        // Framework filter
        if (this.elements.frameworkFilter.value) count++;

        // Depth and node count filters
        const depthMin = parseInt(this.elements.depthMin.value);
        const depthMax = parseInt(this.elements.depthMax.value);
        if (depthMin > 0 || depthMax < 50) count++;

        const nodesMin = parseInt(this.elements.nodesMin.value);
        const nodesMax = parseInt(this.elements.nodesMax.value);
        if (nodesMin > 0 || nodesMax < 1000) count++;

        return count;
    }

    /**
     * Check if there are active filters
     */
    hasActiveFilters() {
        return this.getActiveFilterCount() > 0;
    }

    /**
     * Get active element types
     */
    getActiveElementTypes() {
        return Array.from(this.elements.elementTypeFilters.querySelectorAll('input:checked'))
            .map(input => input.dataset.value);
    }

    /**
     * Get active attribute filters
     */
    getActiveAttributeFilters() {
        return Array.from(this.activeFilters.entries()).map(([id, filter]) => filter);
    }

    /**
     * Toggle advanced filters visibility
     */
    toggleAdvanced() {
        const isExpanded = this.elements.advancedFilters.style.display === 'block';
        this.elements.advancedFilters.style.display = isExpanded ? 'none' : 'block';
        this.elements.toggleAdvanced.setAttribute('aria-expanded', !isExpanded);

        // Rotate arrow icon
        const icon = this.elements.toggleAdvanced.querySelector('.icon');
        icon.style.transform = isExpanded ? 'rotate(0deg)' : 'rotate(180deg)';
    }

    /**
     * Toggle filter group visibility
     */
    toggleFilterGroup(toggle) {
        const content = toggle.closest('.filter-group').querySelector('.filter-group-content');
        const isExpanded = content.style.display !== 'none';
        content.style.display = isExpanded ? 'none' : 'block';

        const icon = toggle.querySelector('.icon');
        icon.style.transform = isExpanded ? 'rotate(0deg)' : 'rotate(180deg)';
    }

    /**
     * Reset all filters
     */
    resetAllFilters() {
        // Reset search
        this.elements.searchInput.value = '';

        // Reset change type filters
        this.elements.changeTypeFilters.forEach(cb => cb.checked = true);

        // Clear element type filters
        this.elements.elementTypeFilters.innerHTML = '';

        // Clear attribute filters
        this.elements.attributeFilters.innerHTML = '';
        this.activeFilters.clear();

        // Reset framework filter
        this.elements.frameworkFilter.value = '';

        // Reset range filters
        this.elements.depthMin.value = '0';
        this.elements.depthMax.value = '50';
        this.elements.nodesMin.value = '0';
        this.elements.nodesMax.value = '1000';

        // Reset search options
        this.elements.caseSensitive.checked = false;
        this.elements.wholeWord.checked = false;
        this.elements.highlightMatches.checked = true;

        this.handleFilterChange();

        if (this.callbacks.onFilterReset) {
            this.callbacks.onFilterReset();
        }
    }

    /**
     * Apply current filters
     */
    applyFilters() {
        this.executeSearch();
    }

    /**
     * Update search results display
     */
    updateSearchResults(results, timeMs) {
        const count = results ? results.length : 0;
        this.elements.resultsCount.textContent = `${count} result${count === 1 ? '' : 's'} found`;
        this.elements.resultsTime.textContent = `in ${Math.round(timeMs)}ms`;
        this.elements.resultsSection.style.display = 'block';
    }

    /**
     * Add to search history
     */
    addToSearchHistory(query) {
        // Remove if already exists
        const index = this.searchHistory.indexOf(query);
        if (index > -1) {
            this.searchHistory.splice(index, 1);
        }

        // Add to beginning
        this.searchHistory.unshift(query);

        // Limit size
        if (this.searchHistory.length > this.options.maxSearchHistory) {
            this.searchHistory.pop();
        }

        this.saveSearchHistory();
    }

    /**
     * Load search history from storage
     */
    loadSearchHistory() {
        try {
            const stored = localStorage.getItem('domtrack_search_history');
            if (stored) {
                this.searchHistory = JSON.parse(stored);
            }
        } catch (error) {
            console.warn('Failed to load search history:', error);
        }
    }

    /**
     * Save search history to storage
     */
    saveSearchHistory() {
        try {
            localStorage.setItem('domtrack_search_history', JSON.stringify(this.searchHistory));
        } catch (error) {
            console.warn('Failed to save search history:', error);
        }
    }

    /**
     * Utility methods
     */
    highlightQuery(text) {
        const query = this.elements.searchInput.value.toLowerCase();
        if (!query) return text;

        const index = text.toLowerCase().indexOf(query);
        if (index === -1) return text;

        return text.substring(0, index) +
            `<mark>${text.substring(index, index + query.length)}</mark>` +
            text.substring(index + query.length);
    }

    getSuggestionType(suggestion) {
        if (suggestion.includes('.') || suggestion.includes('#')) return 'css';
        if (suggestion.startsWith('//')) return 'xpath';
        if (suggestion.includes('\\') || suggestion.includes('.*')) return 'regex';
        return 'element';
    }

    handleOutsideClick(e) {
        if (!this.container.contains(e.target)) {
            this.hideAutoComplete();
        }
    }

    handleSearchOptionsChange() {
        // Trigger search if there's a query
        if (this.elements.searchInput.value.trim()) {
            this.executeSearch();
        }
    }

    navigateAutoComplete(direction) {
        // Implementation for keyboard navigation in autocomplete
        // Would handle up/down arrow navigation
    }

    /**
     * Public API
     */
    setCallback(event, callback) {
        this.callbacks[event] = callback;
    }

    getCurrentFilters() {
        return this.buildSearchCriteria(this.elements.searchInput.value);
    }

    setFilters(filters) {
        // Implementation to set filters programmatically
    }

    /**
     * Cleanup
     */
    destroy() {
        this.saveSearchHistory();
        this.container.innerHTML = '';
    }
}

// Export for use in other modules
window.FilterPanel = FilterPanel;