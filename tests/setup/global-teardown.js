/**
 * Global Test Teardown
 * Runs after all tests complete
 */

export default async function globalTeardown() {
    const totalTime = Date.now() - (global.testStartTime || 0);

    console.log('🧹 Cleaning up test environment...');
    console.log(`📊 Total test execution time: ${Math.round(totalTime / 1000)}s`);

    // Cleanup any global resources
    if (global.testServer) {
        await global.testServer.close();
    }

    console.log('✅ Global test teardown complete');
}