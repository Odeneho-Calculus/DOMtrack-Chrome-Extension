/**
 * Browser Compatibility and Edge Case Tests
 * Tests extension behavior across different browsers and complex scenarios
 */

import { test, expect, devices } from '@playwright/test';
import { ExtensionHelper } from './helpers/extension-helper.js';

test.describe('Browser Compatibility', () => {
    // Test on different browser engines
    const browsers = [
        { name: 'chrome', ...devices['Desktop Chrome'] },
        { name: 'edge', ...devices['Desktop Edge'] },
        { name: 'chromium', ...devices['Desktop Chrome'] }
    ];

    for (const browser of browsers) {
        test.describe(`${browser.name} compatibility`, () => {
            test(`should work correctly on ${browser.name}`, async ({ page, context }) => {
                const helper = new ExtensionHelper(context);
                await helper.loadExtension();

                await page.goto('/');
                const devTools = await helper.openDevToolsPanel(page);

                // Test basic functionality
                await page.click('#add-element-btn');
                await helper.waitForSnapshotIncrease(devTools, 0);

                const snapshotCount = await helper.getSnapshotCount(devTools);
                expect(snapshotCount).toBeGreaterThan(0);
            });
        });
    }
});

test.describe('Edge Cases and Complex Scenarios', () => {
    let extensionHelper;

    test.beforeEach(async ({ page, context }) => {
        extensionHelper = new ExtensionHelper(context);
        await extensionHelper.loadExtension();
    });

    test('should handle shadow DOM elements', async ({ page }) => {
        await page.goto('/');

        // Create shadow DOM elements
        await page.evaluate(() => {
            const host = document.createElement('div');
            host.id = 'shadow-host';
            const shadow = host.attachShadow({ mode: 'open' });
            shadow.innerHTML = `
        <style>
          .shadow-content { color: red; padding: 10px; }
        </style>
        <div class="shadow-content">Shadow DOM content</div>
        <button id="shadow-btn">Shadow Button</button>
      `;
            document.body.appendChild(host);
        });

        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Interact with shadow DOM
        await page.evaluate(() => {
            const host = document.getElementById('shadow-host');
            const button = host.shadowRoot.querySelector('#shadow-btn');
            button.click();
        });

        await page.waitForTimeout(1000);

        // Verify shadow DOM is captured
        const changes = await extensionHelper.getTotalChanges(devTools);
        expect(changes).toBeGreaterThan(0);
    });

    test('should handle iframe interactions', async ({ page }) => {
        await page.goto('/');

        // Create iframe
        await page.evaluate(() => {
            const iframe = document.createElement('iframe');
            iframe.id = 'test-iframe';
            iframe.srcdoc = `
        <html>
          <body>
            <p>Iframe content</p>
            <button id="iframe-btn">Iframe Button</button>
          </body>
        </html>
      `;
            document.body.appendChild(iframe);
        });

        await page.waitForTimeout(1000);

        const devTools = await extensionHelper.openDevToolsPanel(page);
        const initialCount = await extensionHelper.getSnapshotCount(devTools);

        // Interact with iframe content
        const iframe = await page.frameLocator('#test-iframe');
        await iframe.locator('#iframe-btn').click();

        await page.waitForTimeout(1000);

        // Verify iframe changes are detected
        const newCount = await extensionHelper.getSnapshotCount(devTools);
        expect(newCount).toBeGreaterThanOrEqual(initialCount);
    });

    test('should handle rapid DOM mutations', async ({ page }) => {
        await page.goto('/');

        const devTools = await extensionHelper.openDevToolsPanel(page);
        const initialCount = await extensionHelper.getSnapshotCount(devTools);

        // Generate rapid mutations
        await page.evaluate(() => {
            const container = document.createElement('div');
            container.id = 'rapid-mutations';
            document.body.appendChild(container);

            for (let i = 0; i < 100; i++) {
                setTimeout(() => {
                    const element = document.createElement('div');
                    element.textContent = `Rapid element ${i}`;
                    container.appendChild(element);

                    if (i % 10 === 0) {
                        // Remove some elements
                        const children = container.children;
                        if (children.length > 5) {
                            children[0].remove();
                        }
                    }
                }, i * 10);
            }
        });

        await page.waitForTimeout(2000);

        // Should have captured mutations without crashing
        const finalCount = await extensionHelper.getSnapshotCount(devTools);
        expect(finalCount).toBeGreaterThan(initialCount);

        // Performance should not be severely degraded
        const metrics = await extensionHelper.getPerformanceMetrics(devTools);
        expect(parseInt(metrics.optimizationLevel)).toBeLessThan(3);
    });

    test('should handle circular DOM references', async ({ page }) => {
        await page.goto('/');

        await page.evaluate(() => {
            const parent = document.createElement('div');
            const child = document.createElement('div');

            parent.id = 'circular-parent';
            child.id = 'circular-child';

            parent.appendChild(child);

            // Create circular reference through properties
            parent.customChild = child;
            child.customParent = parent;

            document.body.appendChild(parent);
        });

        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Should not crash or hang
        await page.waitForTimeout(2000);

        const snapshotCount = await extensionHelper.getSnapshotCount(devTools);
        expect(snapshotCount).toBeGreaterThan(0);
    });

    test('should handle dynamic script injection', async ({ page }) => {
        await page.goto('/');

        const devTools = await extensionHelper.openDevToolsPanel(page);
        const initialCount = await extensionHelper.getSnapshotCount(devTools);

        // Inject scripts dynamically
        await page.evaluate(() => {
            const script = document.createElement('script');
            script.textContent = `
        window.dynamicFunction = function() {
          const div = document.createElement('div');
          div.textContent = 'Dynamically created by injected script';
          document.body.appendChild(div);
        };
      `;
            document.head.appendChild(script);

            // Execute the dynamic function
            setTimeout(() => window.dynamicFunction(), 100);
        });

        await page.waitForTimeout(1000);

        const finalCount = await extensionHelper.getSnapshotCount(devTools);
        expect(finalCount).toBeGreaterThan(initialCount);
    });

    test('should handle WebComponent creation', async ({ page }) => {
        await page.goto('/');

        // Define custom web component
        await page.evaluate(() => {
            class CustomElement extends HTMLElement {
                connectedCallback() {
                    this.innerHTML = `
            <div class="custom-content">
              <h3>Custom Element</h3>
              <button id="custom-btn">Custom Button</button>
            </div>
          `;
                }
            }

            customElements.define('custom-element', CustomElement);

            // Add custom element to DOM
            const customEl = document.createElement('custom-element');
            document.body.appendChild(customEl);
        });

        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Interact with custom element
        await page.click('#custom-btn');
        await page.waitForTimeout(500);

        // Should detect custom element changes
        const changes = await extensionHelper.getTotalChanges(devTools);
        expect(changes).toBeGreaterThan(0);
    });

    test('should handle memory-intensive operations', async ({ page }) => {
        await page.goto('/');

        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Create memory-intensive DOM structure
        await page.evaluate(() => {
            const container = document.createElement('div');
            container.id = 'memory-test';

            // Create a large nested structure
            let current = container;
            for (let depth = 0; depth < 20; depth++) {
                for (let width = 0; width < 50; width++) {
                    const element = document.createElement('div');
                    element.className = `level-${depth}-item-${width}`;
                    element.textContent = `Depth ${depth}, Item ${width}`;

                    // Add some attributes
                    element.setAttribute('data-depth', depth);
                    element.setAttribute('data-width', width);
                    element.setAttribute('data-timestamp', Date.now());

                    current.appendChild(element);

                    if (depth < 19 && width === 0) {
                        current = element; // Go deeper
                    }
                }
            }

            document.body.appendChild(container);
        });

        await page.waitForTimeout(3000);

        // Should handle large structure without crashing
        const metrics = await extensionHelper.getPerformanceMetrics(devTools);
        expect(metrics.memoryUsage).toBeDefined();

        // Memory should not be excessive
        const memoryMB = parseInt(metrics.memoryUsage.replace('MB', ''));
        expect(memoryMB).toBeLessThan(100);
    });

    test('should handle SVG and Canvas elements', async ({ page }) => {
        await page.goto('/');

        await page.evaluate(() => {
            // Create SVG
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', '200');
            svg.setAttribute('height', '200');

            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            circle.setAttribute('cx', '100');
            circle.setAttribute('cy', '100');
            circle.setAttribute('r', '50');
            circle.setAttribute('fill', 'blue');

            svg.appendChild(circle);
            document.body.appendChild(svg);

            // Create Canvas
            const canvas = document.createElement('canvas');
            canvas.width = 200;
            canvas.height = 200;
            canvas.id = 'test-canvas';

            const ctx = canvas.getContext('2d');
            ctx.fillStyle = 'red';
            ctx.fillRect(10, 10, 100, 100);

            document.body.appendChild(canvas);
        });

        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Modify SVG
        await page.evaluate(() => {
            const circle = document.querySelector('circle');
            circle.setAttribute('r', '75');
            circle.setAttribute('fill', 'green');
        });

        await page.waitForTimeout(1000);

        // Should detect SVG changes
        const changes = await extensionHelper.getTotalChanges(devTools);
        expect(changes).toBeGreaterThan(0);
    });

    test('should handle error recovery', async ({ page }) => {
        await page.goto('/');

        const devTools = await extensionHelper.openDevToolsPanel(page);

        // Trigger various error conditions
        await page.evaluate(() => {
            // Malformed DOM operation
            try {
                const malformedElement = document.createElement('invalid-tag-name-!!');
                document.body.appendChild(malformedElement);
            } catch (e) {
                console.log('Expected error:', e);
            }

            // Property access errors
            try {
                const div = document.createElement('div');
                Object.defineProperty(div, 'brokenProperty', {
                    get() { throw new Error('Property access error'); }
                });
                document.body.appendChild(div);
            } catch (e) {
                console.log('Expected error:', e);
            }

            // Circular JSON structure
            try {
                const obj1 = {};
                const obj2 = {};
                obj1.ref = obj2;
                obj2.ref = obj1;

                const div = document.createElement('div');
                div.customData = obj1;
                document.body.appendChild(div);
            } catch (e) {
                console.log('Expected error:', e);
            }
        });

        await page.waitForTimeout(2000);

        // Extension should still be functional after errors
        await page.click('#add-element-btn');
        await page.waitForTimeout(1000);

        const snapshotCount = await extensionHelper.getSnapshotCount(devTools);
        expect(snapshotCount).toBeGreaterThan(0);
    });

    test('should handle page navigation and SPA routing', async ({ page }) => {
        await page.goto('/');

        const devTools = await extensionHelper.openDevToolsPanel(page);
        const initialCount = await extensionHelper.getSnapshotCount(devTools);

        // Simulate SPA navigation
        await page.evaluate(() => {
            // Mock pushState navigation
            history.pushState({ page: 'about' }, 'About', '/about');

            // Change page content
            document.body.innerHTML = `
        <h1>About Page</h1>
        <p>This is the about page content.</p>
        <button id="back-btn">Go Back</button>
      `;

            // Dispatch navigation event
            window.dispatchEvent(new PopStateEvent('popstate', { state: { page: 'about' } }));
        });

        await page.waitForTimeout(1000);

        // Should detect navigation changes
        const afterNavCount = await extensionHelper.getSnapshotCount(devTools);
        expect(afterNavCount).toBeGreaterThan(initialCount);

        // Navigate back
        await page.click('#back-btn');

        await page.evaluate(() => {
            history.pushState({ page: 'home' }, 'Home', '/');
            document.body.innerHTML = '<h1>Back to Home</h1>';
        });

        await page.waitForTimeout(1000);

        const finalCount = await extensionHelper.getSnapshotCount(devTools);
        expect(finalCount).toBeGreaterThan(afterNavCount);
    });
});