/**
 * Playwright Configuration for DOMtrack Chrome Extension E2E Testing
 * Configures browser contexts, extension loading, and test execution
 */

import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: './tests/e2e',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 1 : undefined,
    reporter: [
        ['html'],
        ['json', { outputFile: 'test-results/results.json' }],
        ['junit', { outputFile: 'test-results/results.xml' }]
    ],
    use: {
        baseURL: 'http://localhost:3000',
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        video: 'retain-on-failure'
    },

    projects: [
        {
            name: 'chromium-extension',
            use: {
                ...devices['Desktop Chrome'],
                channel: 'chrome',
                launchOptions: {
                    args: [
                        '--disable-extensions-except=./dist',
                        '--load-extension=./dist',
                        '--disable-web-security',
                        '--disable-dev-shm-usage',
                        '--no-sandbox'
                    ]
                },
                contextOptions: {
                    permissions: ['storage', 'tabs', 'activeTab']
                }
            }
        }
    ],

    webServer: {
        command: 'npm run test:server',
        port: 3000,
        reuseExistingServer: !process.env.CI,
        timeout: 120000
    }
});

/**
 * Test server setup for serving test pages
 */
export const testServerConfig = {
    port: 3000,
    routes: {
        '/': 'tests/fixtures/simple-page.html',
        '/react-app': 'tests/fixtures/react-app.html',
        '/vue-app': 'tests/fixtures/vue-app.html',
        '/spa': 'tests/fixtures/spa.html',
        '/dynamic': 'tests/fixtures/dynamic-page.html'
    }
};