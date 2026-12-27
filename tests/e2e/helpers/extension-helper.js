/**
 * Extension Helper for E2E Testing
 * Provides utilities for interacting with Chrome extension during tests
 */

export class ExtensionHelper {
    constructor(context) {
        this.context = context;
        this.extensionId = null;
    }

    async loadExtension() {
        // In real implementation, the extension would be loaded via Chrome args
        // This simulates extension loading
        this.extensionId = 'domtrack-extension-id';
        return this.extensionId;
    }

    async getExtensionIcon() {
        // Find extension icon in Chrome toolbar
        const pages = await this.context.pages();
        const extensionPage = pages.find(page =>
            page.url().includes('chrome-extension://') ||
            page.url().includes(this.extensionId)
        );
        return extensionPage;
    }

    async openExtensionPopup() {
        // Create new page for extension popup
        const popup = await this.context.newPage();
        await popup.goto(`chrome-extension://${this.extensionId}/popup/popup.html`);
        await popup.waitForLoadState('domcontentloaded');
        return popup;
    }

    async getDevToolsPanel(page) {
        // Check if DevTools panel is available
        const devToolsPanel = await page.evaluate(() => {
            return new Promise((resolve) => {
                if (typeof chrome !== 'undefined' && chrome.devtools) {
                    resolve(true);
                } else {
                    resolve(false);
                }
            });
        });
        return devToolsPanel;
    }

    async waitForDevTools(page, timeout = 10000) {
        // Wait for DevTools to be available
        await page.waitForFunction(() => {
            return typeof chrome !== 'undefined' &&
                chrome.devtools &&
                chrome.devtools.panels;
        }, { timeout });

        // Create DevTools panel page
        const devToolsPage = await this.context.newPage();
        await devToolsPage.goto(`chrome-extension://${this.extensionId}/devtools/panel.html`);
        await devToolsPage.waitForLoadState('domcontentloaded');

        return devToolsPage;
    }

    async openDevToolsPanel(page) {
        const devTools = await this.waitForDevTools(page);

        // Wait for panel to initialize
        await devTools.waitForSelector('#domtrack-panel', { timeout: 10000 });

        // Wait for initial snapshot
        await devTools.waitForFunction(() => {
            const snapshotCount = document.querySelector('.snapshot-count');
            return snapshotCount && parseInt(snapshotCount.textContent) > 0;
        }, { timeout: 15000 });

        return devTools;
    }

    async getSnapshotCount(devToolsPage) {
        const countElement = await devToolsPage.waitForSelector('.snapshot-count');
        const countText = await countElement.textContent();
        return parseInt(countText) || 0;
    }

    async waitForSnapshotIncrease(devToolsPage, currentCount, timeout = 5000) {
        await devToolsPage.waitForFunction(
            (expected) => {
                const snapshotCount = document.querySelector('.snapshot-count');
                return snapshotCount && parseInt(snapshotCount.textContent) > expected;
            },
            currentCount,
            { timeout }
        );
    }

    async selectSnapshots(devToolsPage, indices) {
        const timelineItems = await devToolsPage.$$('.timeline-item');

        for (let i = 0; i < indices.length; i++) {
            const index = indices[i];
            if (index < timelineItems.length) {
                const modifiers = i === 0 ? [] : ['Control'];
                await timelineItems[index].click({ modifiers });
            }
        }

        // Wait for diff computation
        await devToolsPage.waitForSelector('.diff-viewer', { timeout: 5000 });
    }

    async waitForDiffComputation(devToolsPage, timeout = 10000) {
        // Wait for diff loading indicator to appear and disappear
        try {
            await devToolsPage.waitForSelector('.diff-loading', { timeout: 1000 });
        } catch (e) {
            // Loading indicator might not appear for fast computations
        }

        await devToolsPage.waitForSelector('.diff-viewer.loaded', { timeout });
    }

    async getTotalChanges(devToolsPage) {
        const changeElements = await devToolsPage.$$('.change-indicator');
        return changeElements.length;
    }

    async getChanges(devToolsPage, type = null) {
        let selector = '.change-indicator';
        if (type) {
            selector += `.${type}`;
        }

        const changes = await devToolsPage.$$(selector);
        return changes.map(async (change) => ({
            type: await change.getAttribute('data-change-type'),
            element: await change.getAttribute('data-element-id'),
            visible: await change.isVisible()
        }));
    }

    async applyFilter(devToolsPage, filterType, enabled = true) {
        // Open filter panel if not already open
        const filterPanel = await devToolsPage.$('.filter-panel');
        if (!await filterPanel.isVisible()) {
            const filterToggle = await devToolsPage.$('#filter-toggle');
            await filterToggle.click();
        }

        // Apply filter
        const filterCheckbox = await devToolsPage.$(`#filter-${filterType}`);
        if (enabled) {
            await filterCheckbox.check();
        } else {
            await filterCheckbox.uncheck();
        }

        // Wait for filter to be applied
        await devToolsPage.waitForTimeout(500);
    }

    async exportSnapshots(devToolsPage, format = 'html') {
        // Open export dialog
        const exportButton = await devToolsPage.$('#export-btn');
        await exportButton.click();

        const exportDialog = await devToolsPage.waitForSelector('.export-dialog');

        // Select format
        const formatSelector = await exportDialog.$(`#export-${format}`);
        await formatSelector.check();

        // Configure options if needed
        if (format === 'html') {
            const includeStyles = await exportDialog.$('#include-styles');
            await includeStyles.check();
        }

        // Start export
        const confirmButton = await exportDialog.$('#confirm-export');
        await confirmButton.click();

        // Wait for export completion
        await devToolsPage.waitForSelector('.export-success', { timeout: 10000 });

        // Close dialog
        const closeButton = await exportDialog.$('.close-dialog');
        await closeButton.click();
    }

    async getPerformanceMetrics(devToolsPage) {
        const metrics = await devToolsPage.evaluate(() => {
            const performancePanel = document.querySelector('.performance-panel');
            if (!performancePanel) return null;

            return {
                captureTime: performancePanel.querySelector('.capture-time')?.textContent || '0ms',
                diffTime: performancePanel.querySelector('.diff-time')?.textContent || '0ms',
                renderTime: performancePanel.querySelector('.render-time')?.textContent || '0ms',
                memoryUsage: performancePanel.querySelector('.memory-usage')?.textContent || '0MB',
                optimizationLevel: performancePanel.querySelector('.optimization-level')?.getAttribute('data-level') || '0'
            };
        });

        return metrics;
    }

    async triggerPerformanceTest(page, iterations = 20) {
        // Generate rapid DOM changes to test performance
        await page.evaluate((count) => {
            const container = document.createElement('div');
            container.id = 'performance-test-container';
            document.body.appendChild(container);

            for (let i = 0; i < count; i++) {
                setTimeout(() => {
                    const element = document.createElement('div');
                    element.className = `perf-test-${i}`;
                    element.textContent = `Performance test element ${i}`;
                    container.appendChild(element);

                    if (i % 5 === 0) {
                        // Modify existing elements occasionally
                        const existing = container.children[Math.floor(i / 2)];
                        if (existing) {
                            existing.style.backgroundColor = `hsl(${i * 10}, 50%, 50%)`;
                        }
                    }
                }, i * 50);
            }
        }, iterations);

        // Wait for all changes to be processed
        await page.waitForTimeout(iterations * 50 + 2000);
    }

    async verifyFrameworkDetection(devToolsPage, framework) {
        const frameworkIndicator = await devToolsPage.waitForSelector('.framework-indicator');
        const detectedFramework = await frameworkIndicator.getAttribute('data-framework');
        return detectedFramework === framework;
    }

    async getComponentInfo(devToolsPage, componentId) {
        const componentElement = await devToolsPage.$(`[data-component-id="${componentId}"]`);
        if (!componentElement) return null;

        return await componentElement.evaluate((el) => ({
            name: el.getAttribute('data-component-name'),
            props: JSON.parse(el.getAttribute('data-props') || '{}'),
            state: JSON.parse(el.getAttribute('data-state') || '{}')
        }));
    }

    async verifyVirtualScrolling(devToolsPage) {
        const virtualContainer = await devToolsPage.$('.virtual-scroll-container');
        if (!virtualContainer) return false;

        const allItems = await virtualContainer.$$('.tree-node');
        const visibleItems = await virtualContainer.$$('.tree-node:visible');

        // Virtual scrolling should render fewer items than total
        return visibleItems.length < allItems.length;
    }

    async scrollVirtualList(devToolsPage, direction = 'down', amount = 500) {
        const virtualContainer = await devToolsPage.$('.virtual-scroll-container');
        if (virtualContainer) {
            await virtualContainer.scroll({
                top: direction === 'down' ? amount : -amount
            });

            // Wait for virtual scrolling to update
            await devToolsPage.waitForTimeout(100);
        }
    }

    async cleanup() {
        // Clean up any resources
        if (this.context) {
            // Close any extension-related pages
            const pages = await this.context.pages();
            for (const page of pages) {
                if (page.url().includes('chrome-extension://') ||
                    page.url().includes(this.extensionId)) {
                    await page.close();
                }
            }
        }
    }
}