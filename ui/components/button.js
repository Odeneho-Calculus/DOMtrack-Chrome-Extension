/**
 * DOMtrack - Button Component
 * Reusable button component with consistent styling
 */

class Button {
    constructor(options = {}) {
        this.options = {
            text: options.text || '',
            icon: options.icon || null,
            variant: options.variant || 'primary', // primary, secondary, danger, ghost
            size: options.size || 'medium', // small, medium, large
            disabled: options.disabled || false,
            loading: options.loading || false,
            onClick: options.onClick || null,
            className: options.className || '',
            ...options
        };

        this.element = this._createElement();
        this._bindEvents();
    }

    /**
     * Create button element
     * @private
     */
    _createElement() {
        const button = document.createElement('button');
        button.className = this._getClassNames();
        button.innerHTML = this._getContent();
        button.disabled = this.options.disabled || this.options.loading;

        if (this.options.title) {
            button.title = this.options.title;
        }

        return button;
    }

    /**
     * Get button class names
     * @private
     */
    _getClassNames() {
        const classes = [
            'dt-button',
            `dt-button--${this.options.variant}`,
            `dt-button--${this.options.size}`
        ];

        if (this.options.loading) {
            classes.push('dt-button--loading');
        }

        if (this.options.className) {
            classes.push(this.options.className);
        }

        return classes.join(' ');
    }

    /**
     * Get button content HTML
     * @private
     */
    _getContent() {
        let content = '';

        if (this.options.loading) {
            content += '<span class="dt-button__spinner"></span>';
        } else if (this.options.icon) {
            content += `<span class="dt-button__icon">${this._getIcon(this.options.icon)}</span>`;
        }

        if (this.options.text) {
            content += `<span class="dt-button__text">${this.options.text}</span>`;
        }

        return content;
    }

    /**
     * Get icon SVG
     * @private
     */
    _getIcon(iconName) {
        const icons = {
            'play': '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
            'pause': '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/></svg>',
            'stop': '<svg viewBox="0 0 24 24"><path d="M6 6h12v12H6z"/></svg>',
            'refresh': '<svg viewBox="0 0 24 24"><path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>',
            'clear': '<svg viewBox="0 0 24 24"><path d="M19 7v10.5c0 .8-.7 1.5-1.5 1.5h-11c-.8 0-1.5-.7-1.5-1.5V7H19m-2.5-3h-9l-1 1H3v2h18V5h-3.5l-1-1z"/></svg>',
            'compare': '<svg viewBox="0 0 24 24"><path d="M3 3h8v18H3V3zm10 0h8v18h-8V3z"/></svg>',
            'download': '<svg viewBox="0 0 24 24"><path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z"/></svg>',
            'settings': '<svg viewBox="0 0 24 24"><path d="M12,8A4,4 0 0,1 16,12A4,4 0 0,1 12,16A4,4 0 0,1 8,12A4,4 0 0,1 12,8M12,10A2,2 0 0,0 10,12A2,2 0 0,0 12,14A2,2 0 0,0 14,12A2,2 0 0,0 12,10M10,22C9.75,22 9.54,21.82 9.5,21.58L9.13,18.93C8.5,18.68 7.96,18.34 7.44,17.94L4.95,18.95C4.73,19.03 4.46,18.95 4.34,18.73L2.34,15.27C2.21,15.05 2.27,14.78 2.46,14.63L4.57,12.97L4.5,12L4.57,11L2.46,9.37C2.27,9.22 2.21,8.95 2.34,8.73L4.34,5.27C4.46,5.05 4.73,4.96 4.95,5.05L7.44,6.05C7.96,5.66 8.5,5.32 9.13,5.07L9.5,2.42C9.54,2.18 9.75,2 10,2H14C14.25,2 14.46,2.18 14.5,2.42L14.87,5.07C15.5,5.32 16.04,5.66 16.56,6.05L19.05,5.05C19.27,4.96 19.54,5.05 19.66,5.27L21.66,8.73C21.79,8.95 21.73,9.22 21.54,9.37L19.43,11L19.5,12L19.43,13L21.54,14.63C21.73,14.78 21.79,15.05 21.66,15.27L19.66,18.73C19.54,18.95 19.27,19.04 19.05,18.95L16.56,17.95C16.04,18.34 15.5,18.68 14.87,18.93L14.5,21.58C14.46,21.82 14.25,22 14,22H10M11.25,4L10.88,6.61C9.68,6.86 8.62,7.5 7.85,8.39L5.44,7.35L4.69,8.65L6.8,10.2C6.4,11.37 6.4,12.64 6.8,13.8L4.68,15.36L5.43,16.66L7.86,15.62C8.63,16.5 9.68,17.14 10.87,17.38L11.24,20H12.76L13.13,17.39C14.32,17.14 15.37,16.5 16.14,15.62L18.57,16.66L19.32,15.36L17.2,13.81C17.6,12.64 17.6,11.37 17.2,10.2L19.31,8.65L18.56,7.35L16.15,8.39C15.38,7.5 14.32,6.86 13.12,6.62L12.75,4H11.25Z"/></svg>'
        };

        return icons[iconName] || iconName;
    }

    /**
     * Bind button events
     * @private
     */
    _bindEvents() {
        this.element.addEventListener('click', (e) => {
            if (this.options.disabled || this.options.loading) {
                e.preventDefault();
                return;
            }

            if (this.options.onClick) {
                this.options.onClick(e);
            }
        });
    }

    /**
     * Set button text
     */
    setText(text) {
        this.options.text = text;
        this.element.innerHTML = this._getContent();
    }

    /**
     * Set button icon
     */
    setIcon(icon) {
        this.options.icon = icon;
        this.element.innerHTML = this._getContent();
    }

    /**
     * Set button loading state
     */
    setLoading(loading) {
        this.options.loading = loading;
        this.element.disabled = this.options.disabled || loading;
        this.element.className = this._getClassNames();
        this.element.innerHTML = this._getContent();
    }

    /**
     * Set button disabled state
     */
    setDisabled(disabled) {
        this.options.disabled = disabled;
        this.element.disabled = disabled || this.options.loading;
        this.element.className = this._getClassNames();
    }

    /**
     * Set button variant
     */
    setVariant(variant) {
        this.options.variant = variant;
        this.element.className = this._getClassNames();
    }

    /**
     * Get button element
     */
    getElement() {
        return this.element;
    }

    /**
     * Destroy button
     */
    destroy() {
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
        this.element = null;
    }
}

// Export for use in Chrome extension context
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Button;
} else {
    window.Button = Button;
}