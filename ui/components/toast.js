/**
 * DOMtrack - Toast Component
 * Toast notification system with queue management
 */

class Toast {
    static instance = null;
    static container = null;

    constructor() {
        if (Toast.instance) {
            return Toast.instance;
        }

        this.toasts = [];
        this.maxToasts = 5;
        this.defaultDuration = 5000;

        this._createContainer();
        Toast.instance = this;

        return this;
    }

    /**
     * Create toast container
     * @private
     */
    _createContainer() {
        if (Toast.container) return;

        Toast.container = document.createElement('div');
        Toast.container.className = 'dt-toast-container';
        Toast.container.innerHTML = '';

        document.body.appendChild(Toast.container);
    }

    /**
     * Show a toast notification
     */
    show(options = {}) {
        const config = {
            type: options.type || 'info', // success, error, warning, info
            title: options.title || '',
            message: options.message || '',
            duration: options.duration !== undefined ? options.duration : this.defaultDuration,
            actions: options.actions || [],
            persistent: options.persistent || false,
            ...options
        };

        const toast = this._createToast(config);
        this._addToast(toast);

        // Auto remove non-persistent toasts
        if (!config.persistent && config.duration > 0) {
            setTimeout(() => {
                this.remove(toast.id);
            }, config.duration);
        }

        return toast.id;
    }

    /**
     * Show success toast
     */
    success(message, options = {}) {
        return this.show({
            type: 'success',
            message,
            ...options
        });
    }

    /**
     * Show error toast
     */
    error(message, options = {}) {
        return this.show({
            type: 'error',
            message,
            persistent: true, // Errors should be persistent by default
            ...options
        });
    }

    /**
     * Show warning toast
     */
    warning(message, options = {}) {
        return this.show({
            type: 'warning',
            message,
            duration: 7000, // Longer duration for warnings
            ...options
        });
    }

    /**
     * Show info toast
     */
    info(message, options = {}) {
        return this.show({
            type: 'info',
            message,
            ...options
        });
    }

    /**
     * Remove a toast by ID
     */
    remove(toastId) {
        const toast = this.toasts.find(t => t.id === toastId);
        if (!toast) return;

        const element = toast.element;
        element.classList.add('dt-toast--removing');

        setTimeout(() => {
            if (element.parentNode) {
                element.parentNode.removeChild(element);
            }
            this.toasts = this.toasts.filter(t => t.id !== toastId);
        }, 300); // Match CSS animation duration
    }

    /**
     * Remove all toasts
     */
    clear() {
        this.toasts.forEach(toast => {
            this.remove(toast.id);
        });
    }

    /**
     * Create toast element
     * @private
     */
    _createToast(config) {
        const id = this._generateId();
        const element = document.createElement('div');

        element.className = `dt-toast dt-toast--${config.type}`;
        element.setAttribute('data-toast-id', id);

        element.innerHTML = `
            <div class="dt-toast__content">
                <div class="dt-toast__icon">
                    ${this._getIcon(config.type)}
                </div>

                <div class="dt-toast__body">
                    ${config.title ? `<div class="dt-toast__title">${config.title}</div>` : ''}
                    ${config.message ? `<div class="dt-toast__message">${config.message}</div>` : ''}
                </div>

                <div class="dt-toast__actions">
                    ${config.actions.map(action => `
                        <button class="dt-toast__action" data-action="${action.id || ''}">
                            ${action.label}
                        </button>
                    `).join('')}

                    <button class="dt-toast__close" aria-label="Close">
                        <svg viewBox="0 0 24 24">
                            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                        </svg>
                    </button>
                </div>
            </div>

            ${!config.persistent && config.duration > 0 ? `
                <div class="dt-toast__progress">
                    <div class="dt-toast__progress-bar" style="animation-duration: ${config.duration}ms;"></div>
                </div>
            ` : ''}
        `;

        // Bind events
        this._bindToastEvents(element, id, config);

        const toast = {
            id,
            element,
            config
        };

        return toast;
    }

    /**
     * Bind toast events
     * @private
     */
    _bindToastEvents(element, toastId, config) {
        // Close button
        const closeBtn = element.querySelector('.dt-toast__close');
        closeBtn.addEventListener('click', () => {
            this.remove(toastId);
        });

        // Action buttons
        const actionButtons = element.querySelectorAll('.dt-toast__action');
        actionButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const actionId = e.target.dataset.action;
                const action = config.actions.find(a => a.id === actionId);

                if (action && action.handler) {
                    action.handler(toastId);
                }

                // Auto-close unless action specifies otherwise
                if (!action || action.autoClose !== false) {
                    this.remove(toastId);
                }
            });
        });

        // Click to dismiss (optional)
        element.addEventListener('click', (e) => {
            if (e.target === element && config.clickToDismiss) {
                this.remove(toastId);
            }
        });
    }

    /**
     * Add toast to container and manage queue
     * @private
     */
    _addToast(toast) {
        // Remove oldest if at max capacity
        if (this.toasts.length >= this.maxToasts) {
            const oldest = this.toasts[0];
            this.remove(oldest.id);
        }

        this.toasts.push(toast);
        Toast.container.appendChild(toast.element);

        // Trigger animation
        requestAnimationFrame(() => {
            toast.element.classList.add('dt-toast--show');
        });
    }

    /**
     * Get icon for toast type
     * @private
     */
    _getIcon(type) {
        const icons = {
            success: '<svg viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>',
            error: '<svg viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
            warning: '<svg viewBox="0 0 24 24"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>',
            info: '<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>'
        };

        return icons[type] || icons.info;
    }

    /**
     * Generate unique toast ID
     * @private
     */
    _generateId() {
        return `toast_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Get singleton instance
     */
    static getInstance() {
        if (!Toast.instance) {
            new Toast();
        }
        return Toast.instance;
    }

    /**
     * Static helper methods
     */
    static show(options) {
        return Toast.getInstance().show(options);
    }

    static success(message, options) {
        return Toast.getInstance().success(message, options);
    }

    static error(message, options) {
        return Toast.getInstance().error(message, options);
    }

    static warning(message, options) {
        return Toast.getInstance().warning(message, options);
    }

    static info(message, options) {
        return Toast.getInstance().info(message, options);
    }

    static remove(toastId) {
        return Toast.getInstance().remove(toastId);
    }

    static clear() {
        return Toast.getInstance().clear();
    }

    /**
     * Destroy toast system
     */
    destroy() {
        this.clear();

        if (Toast.container && Toast.container.parentNode) {
            Toast.container.parentNode.removeChild(Toast.container);
        }

        Toast.container = null;
        Toast.instance = null;
        this.toasts = [];
    }
}

// Export for use in Chrome extension context
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Toast;
} else {
    window.Toast = Toast;
}