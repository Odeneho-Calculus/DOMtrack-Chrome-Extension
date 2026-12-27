/**
 * Global Test Setup
 * Runs before all tests begin
 */

export default async function globalSetup() {
    console.log('🔧 Setting up test environment...');

    // Set test environment variables
    process.env.NODE_ENV = 'test';
    process.env.TESTING = 'true';

    // Increase test timeout for slower systems
    if (process.env.CI) {
        jest.setTimeout(30000);
    }

    // Setup global test utilities
    global.testStartTime = Date.now();

    console.log('✅ Global test setup complete');
}