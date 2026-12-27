/**
 * E2E Tests for Basic Extension Functionality
 * Tests extension installation, DevTools integration, and core features
 */

import { test, expect } from '@playwright/test';
import { ExtensionHelper } from './helpers/extension-helper.js';

test.describe('DOMtrack Extension - Basic Functionality', () => {
    let extensionHelper;

    test.beforeEach(async ({ page, context }) => {
        extensionHelper = new ExtensionHelper(context);
        await extensionHelper.loadExtension();
        await page.goto('/');
    });

    test('should load extension successfully', async ({ page }) => {
        // Check if extension is loaded by looking for the DevTools panel
        const devToolsPanel = await extensionHelper.getDevToolsPanel(page);
        expect(devToolsPanel).toBeTruthy();

        // Verify extension icon is present
        const extensionIcon = await extensionHelper.getExtensionIcon();
        expect(extensionIcon).toBeTruthy();
    });

    test('should create DevTools panel', async ({ page }) => {
        await page.goto('/');

        // Open DevTools
        await page.keyboard.press('F12');

        // Wait for DevTools to load and look for DOMtrack panel
        const devTools = await extensionHelper.waitForDevTools(page);
        const domtrackTab = await devTools.waitForSelector('[aria-label="DOMtrack"]');

        expect(domtrackTab).toBeTruthy();

        // Click on DOMtrack tab
        await domtrackTab.click();

        // Verify panel content loads
        const panelContent = await devTools.waitForSelector('#domtrack-panel');
        expect(panelContent).toBeTruthy();
    });

    test('should capture initial DOM snapshot', async ({ page }) => {
        // Navigate to test page
        await page.goto('/');

        // Open DevTools and DOMtrack panel
        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Wait for initial snapshot to be captured
        const snapshotIndicator = await devTools.waitForSelector('.snapshot-count');
        const snapshotCount = await snapshotIndicator.textContent();

        expect(parseInt(snapshotCount)).toBeGreaterThan(0);

        // Verify snapshot appears in timeline
        const timelineItems = await devTools.$$('.timeline-item');
        expect(timelineItems.length).toBeGreaterThan(0);
    });

    test('should detect DOM mutations', async ({ page }) => {
        await page.goto('/dynamic');

        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Get initial snapshot count
        const initialCount = await extensionHelper.getSnapshotCount(devTools);

        // Trigger DOM mutation
        await page.click('#add-element-btn');

        // Wait for mutation to be detected
        await page.waitForTimeout(1000);

        // Verify new snapshot was created
        const newCount = await extensionHelper.getSnapshotCount(devTools);
        expect(newCount).toBeGreaterThan(initialCount);

        // Check if diff is computed
        const diffIndicator = await devTools.waitForSelector('.diff-indicator.new');
        expect(diffIndicator).toBeTruthy();
    });

    test('should display diff visualization', async ({ page }) => {
        await page.goto('/dynamic');

        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Make a change to trigger diff
        await page.click('#modify-element-btn');
        await page.waitForTimeout(1000);

        // Select two snapshots for comparison
        const timelineItems = await devTools.$$('.timeline-item');
        if (timelineItems.length >= 2) {
            await timelineItems[0].click();
            await timelineItems[1].click({ modifiers: ['Control'] });

            // Verify diff viewer shows changes
            const diffViewer = await devTools.waitForSelector('.diff-viewer');
            expect(diffViewer).toBeTruthy();

            // Check for change indicators
            const addedElements = await devTools.$$('.change-indicator.added');
            const modifiedElements = await devTools.$$('.change-indicator.modified');

            expect(addedElements.length + modifiedElements.length).toBeGreaterThan(0);
        }
    });

    test('should handle popup interaction', async ({ page }) => {
        await page.goto('/');

        // Click extension icon to open popup
        const popup = await extensionHelper.openExtensionPopup();

        // Verify popup content
        const popupTitle = await popup.waitForSelector('.popup-title');
        expect(await popupTitle.textContent()).toContain('DOMtrack');

        // Test toggle functionality
        const toggleButton = await popup.waitForSelector('#toggle-tracking');
        await toggleButton.click();

        // Verify state change
        const statusIndicator = await popup.waitForSelector('.status-indicator');
        const status = await statusIndicator.getAttribute('data-status');
        expect(['enabled', 'disabled']).toContain(status);
    });
});

test.describe('DOMtrack Extension - Advanced Features', () => {
    let extensionHelper;

    test.beforeEach(async ({ page, context }) => {
        extensionHelper = new ExtensionHelper(context);
        await extensionHelper.loadExtension();
    });

    test('should filter DOM changes', async ({ page }) => {
        await page.goto('/dynamic');

        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Generate multiple types of changes
        await page.click('#add-element-btn');
        await page.click('#modify-style-btn');
        await page.click('#remove-element-btn');

        await page.waitForTimeout(2000);

        // Open filter panel
        const filterButton = await devTools.waitForSelector('#filter-toggle');
        await filterButton.click();

        // Apply filter for only additions
        const addedFilter = await devTools.waitForSelector('#filter-added');
        await addedFilter.check();

        // Verify only added elements are shown
        const visibleChanges = await devTools.$$('.change-indicator:visible');
        const addedChanges = await devTools.$$('.change-indicator.added:visible');

        expect(visibleChanges.length).toBe(addedChanges.length);
    });

    test('should export snapshots', async ({ page }) => {
        await page.goto('/');

        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Generate a few snapshots
        await page.click('#add-element-btn');
        await page.waitForTimeout(1000);

        // Open export dialog
        const exportButton = await devTools.waitForSelector('#export-btn');
        await exportButton.click();

        const exportDialog = await devTools.waitForSelector('.export-dialog');

        // Select HTML format
        const htmlFormat = await exportDialog.waitForSelector('#export-html');
        await htmlFormat.check();

        // Trigger export
        const confirmExport = await exportDialog.waitForSelector('#confirm-export');
        await confirmExport.click();

        // Wait for download (in real scenario, would verify download)
        await page.waitForTimeout(2000);

        // Verify export success message
        const successMessage = await devTools.waitForSelector('.export-success');
        expect(successMessage).toBeTruthy();
    });

    test('should handle performance optimization', async ({ page }) => {
        await page.goto('/');

        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Simulate performance degradation by rapid DOM changes
        for (let i = 0; i < 20; i++) {
            await page.evaluate(() => {
                const div = document.createElement('div');
                div.textContent = `Dynamic element ${Date.now()}`;
                document.body.appendChild(div);
            });
            await page.waitForTimeout(50);
        }

        // Check if performance optimization was triggered
        const performanceIndicator = await devTools.waitForSelector('.performance-status');
        const status = await performanceIndicator.getAttribute('data-level');

        // Should have escalated optimization level
        expect(parseInt(status)).toBeGreaterThan(0);

        // Verify optimization message
        const optimizationMessage = await devTools.$$('.optimization-notification');
        expect(optimizationMessage.length).toBeGreaterThan(0);
    });

    test('should work with React applications', async ({ page }) => {
        await page.goto('/react-app');

        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Wait for React app to initialize
        await page.waitForSelector('[data-reactroot]');

        // Trigger React state change
        await page.click('#react-counter-btn');
        await page.waitForTimeout(1000);

        // Verify component change detection
        const componentIndicator = await devTools.waitForSelector('.framework-component');
        expect(componentIndicator).toBeTruthy();

        // Check for React-specific information
        const reactInfo = await devTools.waitForSelector('.react-component-info');
        const componentName = await reactInfo.textContent();
        expect(componentName).toContain('Counter');
    });

    test('should handle large DOM trees efficiently', async ({ page }) => {
        await page.goto('/');

        // Create a large DOM structure
        await page.evaluate(() => {
            const container = document.createElement('div');
            container.id = 'large-container';

            for (let i = 0; i < 1000; i++) {
                const div = document.createElement('div');
                div.className = `item-${i}`;
                div.textContent = `Item ${i}`;
                container.appendChild(div);
            }

            document.body.appendChild(container);
        });

        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Wait for snapshot to be processed
        await page.waitForTimeout(3000);

        // Verify virtual scrolling is enabled
        const virtualScroll = await devTools.waitForSelector('.virtual-scroll-container');
        expect(virtualScroll).toBeTruthy();

        // Check that only visible items are rendered
        const renderedItems = await devTools.$$('.tree-node:visible');
        expect(renderedItems.length).toBeLessThan(1000); // Should be virtualized

        // Verify performance metrics are acceptable
        const performanceStatus = await devTools.waitForSelector('.performance-status');
        const level = await performanceStatus.getAttribute('data-level');
        expect(parseInt(level)).toBeLessThanOrEqual(2); // Not in emergency mode
    });
});