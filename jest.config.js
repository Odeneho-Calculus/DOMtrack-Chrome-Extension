/**
 * Jest Configuration for DOMtrack Chrome Extension
 * Configures test environment, mocks, and coverage reporting
 */

module.exports = {
    // Test environment
    testEnvironment: 'jsdom',

    // Setup files
    setupFilesAfterEnv: ['<rootDir>/tests/setup/jest.setup.js'],

    // Test file patterns
    testMatch: [
        '**/tests/unit/**/*.test.js',
        '**/tests/integration/**/*.test.js',
        '**/?(*.)+(spec|test).js'
    ],

    // Ignore patterns
    testPathIgnorePatterns: [
        '/node_modules/',
        '/dist/',
        '/tests/e2e/',
        '/tests/fixtures/'
    ],

    // Module name mapping for path aliases
    moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/$1',
        '^@lib/(.*)$': '<rootDir>/lib/$1',
        '^@content/(.*)$': '<rootDir>/content/$1',
        '^@devtools/(.*)$': '<rootDir>/devtools/$1',
        '^@background/(.*)$': '<rootDir>/background/$1'
    },

    // Transform configuration
    transform: {
        '^.+\\.js$': 'babel-jest'
    },

    // Module file extensions
    moduleFileExtensions: ['js', 'json'],

    // Coverage configuration
    collectCoverage: true,
    collectCoverageFrom: [
        'lib/**/*.js',
        'content/**/*.js',
        'background/**/*.js',
        'devtools/**/*.js',
        'popup/**/*.js',
        'ui/**/*.js',
        '!**/*.test.js',
        '!**/*.spec.js',
        '!**/node_modules/**',
        '!**/dist/**',
        '!**/tests/**'
    ],

    coverageDirectory: 'coverage',

    coverageReporters: [
        'html',
        'text',
        'text-summary',
        'lcov',
        'json'
    ],

    // Coverage thresholds
    coverageThreshold: {
        global: {
            branches: 75,
            functions: 80,
            lines: 80,
            statements: 80
        },
        './lib/': {
            branches: 85,
            functions: 90,
            lines: 90,
            statements: 90
        }
    },

    // Test timeout
    testTimeout: 10000,

    // Verbose output
    verbose: true,

    // Clear mocks between tests
    clearMocks: true,

    // Restore mocks after each test
    restoreMocks: true,

    // Error handling
    errorOnDeprecated: true,

    // Watch mode configuration
    watchPlugins: [
        'jest-watch-typeahead/filename',
        'jest-watch-typeahead/testname'
    ],

    // Global setup/teardown
    globalSetup: '<rootDir>/tests/setup/global-setup.js',
    globalTeardown: '<rootDir>/tests/setup/global-teardown.js',

    // Test results processor
    testResultsProcessor: '<rootDir>/tests/setup/results-processor.js',

    // Custom test environment options
    testEnvironmentOptions: {
        url: 'http://localhost',
        userAgent: 'DOMtrack-Test-Environment'
    },

    // Maximum worker processes
    maxWorkers: '50%',

    // Force exit after tests complete
    forceExit: true,

    // Detect open handles
    detectOpenHandles: true
};