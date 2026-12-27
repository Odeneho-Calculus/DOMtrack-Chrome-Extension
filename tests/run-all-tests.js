#!/usr/bin/env node

/**
 * Test Runner for DOMtrack Chrome Extension
 * Orchestrates all test suites: unit, integration, e2e, and performance tests
 */

import { spawn } from 'child_process';
import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class TestRunner {
    constructor() {
        this.results = {
            unit: null,
            integration: null,
            e2e: null,
            performance: null
        };
        this.startTime = Date.now();
    }

    async runCommand(command, args = [], options = {}) {
        return new Promise((resolve, reject) => {
            console.log(`\n🔄 Running: ${command} ${args.join(' ')}`);

            const process = spawn(command, args, {
                stdio: 'inherit',
                shell: true,
                ...options
            });

            process.on('close', (code) => {
                if (code === 0) {
                    resolve({ success: true, code });
                } else {
                    resolve({ success: false, code });
                }
            });

            process.on('error', (error) => {
                reject(error);
            });
        });
    }

    async installDependencies() {
        console.log('\n📦 Installing dependencies...');

        if (!existsSync('node_modules')) {
            const result = await this.runCommand('npm', ['install']);
            if (!result.success) {
                throw new Error('Failed to install dependencies');
            }
        } else {
            console.log('✅ Dependencies already installed');
        }
    }

    async buildExtension() {
        console.log('\n🏗️  Building extension...');

        // Create dist directory and copy files (simplified build)
        const result = await this.runCommand('npm', ['run', 'build']);
        if (!result.success) {
            console.warn('⚠️  Build script not found, using source files directly');

            // Copy source files to dist for testing
            const copyCommand = process.platform === 'win32' ? 'xcopy' : 'cp';
            const copyArgs = process.platform === 'win32'
                ? ['.', 'dist', '/E', '/I', '/H', '/Y']
                : ['-r', '.', 'dist'];

            await this.runCommand(copyCommand, copyArgs);
        }
    }

    async runUnitTests() {
        console.log('\n🧪 Running Unit Tests...');

        try {
            const result = await this.runCommand('npm', ['run', 'test:unit']);
            this.results.unit = result;

            if (result.success) {
                console.log('✅ Unit tests passed');
            } else {
                console.log('❌ Unit tests failed');
            }
        } catch (error) {
            console.error('❌ Unit tests error:', error.message);
            this.results.unit = { success: false, error: error.message };
        }
    }

    async runIntegrationTests() {
        console.log('\n🔗 Running Integration Tests...');

        try {
            const result = await this.runCommand('npm', ['run', 'test:integration']);
            this.results.integration = result;

            if (result.success) {
                console.log('✅ Integration tests passed');
            } else {
                console.log('❌ Integration tests failed');
            }
        } catch (error) {
            console.error('❌ Integration tests error:', error.message);
            this.results.integration = { success: false, error: error.message };
        }
    }

    async startTestServer() {
        console.log('\n🌐 Starting test server...');

        // Start a simple HTTP server for test fixtures
        const serverProcess = spawn('python', ['-m', 'http.server', '3000', '--directory', 'tests/fixtures'], {
            stdio: 'pipe',
            shell: true
        });

        // Wait for server to start
        await new Promise(resolve => setTimeout(resolve, 2000));

        return serverProcess;
    }

    async runE2ETests() {
        console.log('\n🎭 Running E2E Tests...');

        let serverProcess = null;

        try {
            // Start test server
            serverProcess = await this.startTestServer();

            // Run Playwright tests
            const result = await this.runCommand('npx', ['playwright', 'test']);
            this.results.e2e = result;

            if (result.success) {
                console.log('✅ E2E tests passed');
            } else {
                console.log('❌ E2E tests failed');
            }
        } catch (error) {
            console.error('❌ E2E tests error:', error.message);
            this.results.e2e = { success: false, error: error.message };
        } finally {
            if (serverProcess) {
                serverProcess.kill();
            }
        }
    }

    async runPerformanceTests() {
        console.log('\n⚡ Running Performance Tests...');

        let serverProcess = null;

        try {
            // Start test server
            serverProcess = await this.startTestServer();

            // Run Lighthouse CI
            const result = await this.runCommand('npx', ['lhci', 'autorun']);
            this.results.performance = result;

            if (result.success) {
                console.log('✅ Performance tests passed');
            } else {
                console.log('❌ Performance tests failed');
            }
        } catch (error) {
            console.error('❌ Performance tests error:', error.message);
            this.results.performance = { success: false, error: error.message };
        } finally {
            if (serverProcess) {
                serverProcess.kill();
            }
        }
    }

    async generateCoverageReport() {
        console.log('\n📊 Generating coverage report...');

        try {
            await this.runCommand('npm', ['run', 'test:coverage']);
            console.log('✅ Coverage report generated');
            console.log('📁 Report available at: coverage/lcov-report/index.html');
        } catch (error) {
            console.warn('⚠️  Coverage report generation failed:', error.message);
        }
    }

    printSummary() {
        const endTime = Date.now();
        const totalTime = Math.round((endTime - this.startTime) / 1000);

        console.log('\n' + '='.repeat(60));
        console.log('📋 TEST SUMMARY');
        console.log('='.repeat(60));

        const testTypes = Object.keys(this.results);
        let totalPassed = 0;
        let totalRan = 0;

        testTypes.forEach(type => {
            const result = this.results[type];
            if (result !== null) {
                totalRan++;
                const status = result.success ? '✅ PASSED' : '❌ FAILED';
                const typeFormatted = type.charAt(0).toUpperCase() + type.slice(1);
                console.log(`${typeFormatted.padEnd(15)}: ${status}`);

                if (result.success) totalPassed++;
            }
        });

        console.log('='.repeat(60));
        console.log(`Total Tests: ${totalRan}`);
        console.log(`Passed: ${totalPassed}`);
        console.log(`Failed: ${totalRan - totalPassed}`);
        console.log(`Success Rate: ${Math.round((totalPassed / totalRan) * 100)}%`);
        console.log(`Total Time: ${totalTime}s`);
        console.log('='.repeat(60));

        // Exit with appropriate code
        const overallSuccess = totalRan === totalPassed;
        if (overallSuccess) {
            console.log('🎉 All tests passed!');
            process.exit(0);
        } else {
            console.log('💥 Some tests failed!');
            process.exit(1);
        }
    }

    async run() {
        try {
            console.log('🚀 Starting DOMtrack Extension Test Suite');
            console.log('Time:', new Date().toISOString());

            await this.installDependencies();
            await this.buildExtension();

            // Run tests based on command line arguments
            const args = process.argv.slice(2);

            if (args.includes('--unit') || args.length === 0) {
                await this.runUnitTests();
            }

            if (args.includes('--integration') || args.length === 0) {
                await this.runIntegrationTests();
            }

            if (args.includes('--e2e') || args.length === 0) {
                await this.runE2ETests();
            }

            if (args.includes('--performance')) {
                await this.runPerformanceTests();
            }

            if (args.includes('--coverage')) {
                await this.generateCoverageReport();
            }

            this.printSummary();

        } catch (error) {
            console.error('💥 Test suite failed:', error.message);
            console.error(error.stack);
            process.exit(1);
        }
    }
}

// Command line usage help
if (process.argv.includes('--help')) {
    console.log(`
DOMtrack Extension Test Runner

Usage: node tests/run-all-tests.js [options]

Options:
  --unit          Run only unit tests
  --integration   Run only integration tests
  --e2e           Run only E2E tests
  --performance   Run performance tests
  --coverage      Generate coverage report
  --help          Show this help message

Examples:
  node tests/run-all-tests.js                    # Run all tests
  node tests/run-all-tests.js --unit --coverage  # Run unit tests with coverage
  node tests/run-all-tests.js --e2e              # Run only E2E tests
`);
    process.exit(0);
}

// Run the test suite
const runner = new TestRunner();
runner.run();