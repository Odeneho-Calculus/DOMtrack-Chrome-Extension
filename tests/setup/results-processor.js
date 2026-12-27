/**
 * Test Results Processor
 * Post-processes test results for reporting
 */

export default function resultsProcessor(results) {
    // Calculate additional metrics
    const totalTests = results.numTotalTests;
    const passedTests = results.numPassedTests;
    const failedTests = results.numFailedTests;
    const skippedTests = results.numPendingTests;

    const successRate = totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0;

    // Add summary to results
    results.customSummary = {
        totalTests,
        passedTests,
        failedTests,
        skippedTests,
        successRate,
        executionTime: results.testResults.reduce((acc, result) =>
            acc + (result.perfStats.end - result.perfStats.start), 0
        )
    };

    // Generate test report
    if (process.env.CI) {
        console.log('\n📊 Test Summary:');
        console.log(`Total: ${totalTests}`);
        console.log(`Passed: ${passedTests}`);
        console.log(`Failed: ${failedTests}`);
        console.log(`Skipped: ${skippedTests}`);
        console.log(`Success Rate: ${successRate}%`);
    }

    return results;
}