/**
 * Lighthouse CI Configuration for DOMtrack Extension Performance Testing
 */

export default {
    ci: {
        collect: {
            url: [
                'http://localhost:3000/',
                'http://localhost:3000/react-app',
                'http://localhost:3000/dynamic'
            ],
            chromePath: process.env.CHROME_PATH,
            chromeFlags: [
                '--disable-extensions-except=./dist',
                '--load-extension=./dist',
                '--disable-web-security',
                '--no-sandbox',
                '--disable-dev-shm-usage'
            ],
            numberOfRuns: 3,
            settings: {
                onlyCategories: ['performance'],
                skipAudits: [
                    'uses-http2',
                    'uses-long-cache-ttl',
                    'uses-optimized-images',
                    'uses-text-compression',
                    'uses-rel-preconnect',
                    'font-display',
                    'third-party-summary'
                ]
            }
        },
        assert: {
            assertions: {
                'categories:performance': ['error', { minScore: 0.7 }],
                'first-contentful-paint': ['error', { maxNumericValue: 2000 }],
                'largest-contentful-paint': ['error', { maxNumericValue: 3000 }],
                'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
                'total-blocking-time': ['error', { maxNumericValue: 500 }],
                'interactive': ['error', { maxNumericValue: 3000 }]
            }
        },
        upload: {
            target: 'temporary-public-storage'
        }
    }
};