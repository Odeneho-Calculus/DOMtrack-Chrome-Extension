/**
 * DOMtrack - Performance Monitor
 * Phase 5: Performance monitoring and optimization utilities
 */

class PerformanceMonitor {
    constructor(options = {}) {
        this.options = {
            enableProfiling: true,
            memoryThreshold: 50 * 1024 * 1024, // 50MB
            renderBudget: 16.67, // 60fps = 16.67ms per frame
            autoOptimize: true,
            ...options
        };

        // Performance metrics storage
        this.metrics = {
            capture: [],
            diff: [],
            render: [],
            memory: []
        };

        // Performance observers
        this.observers = new Map();

        // Optimization state
        this.optimizationLevel = 0; // 0-3: none, basic, aggressive, emergency

        this.initialize();
    }

    /**
     * Initialize performance monitoring
     */
    initialize() {
        if (this.options.enableProfiling) {
            this.setupPerformanceObservers();
            this.startMemoryMonitoring();
        }
    }

    /**
     * Setup performance observers for key metrics
     */
    setupPerformanceObservers() {
        try {
            // Measure key operations
            if (typeof PerformanceObserver !== 'undefined') {
                const observer = new PerformanceObserver((list) => {
                    for (const entry of list.getEntries()) {
                        this.recordMetric(entry.name, entry.duration);
                    }
                });

                observer.observe({ entryTypes: ['measure'] });
                this.observers.set('measure', observer);
            }

            // Monitor long tasks that might block the main thread
            if (typeof PerformanceObserver !== 'undefined' && 'PerformanceLongTaskTiming' in window) {
                const longTaskObserver = new PerformanceObserver((list) => {
                    for (const entry of list.getEntries()) {
                        console.warn('Long task detected:', {
                            duration: entry.duration,
                            startTime: entry.startTime,
                            name: entry.name
                        });

                        if (entry.duration > 100 && this.options.autoOptimize) {
                            this.escalateOptimization();
                        }
                    }
                });

                longTaskObserver.observe({ entryTypes: ['longtask'] });
                this.observers.set('longtask', longTaskObserver);
            }

        } catch (error) {
            console.warn('Performance observers not supported:', error);
        }
    }

    /**
     * Start monitoring memory usage
     */
    startMemoryMonitoring() {
        if (!performance.memory) {
            console.warn('Memory API not available');
            return;
        }

        const checkMemory = () => {
            const memInfo = {
                used: performance.memory.usedJSHeapSize,
                total: performance.memory.totalJSHeapSize,
                limit: performance.memory.jsHeapSizeLimit,
                timestamp: Date.now()
            };

            this.metrics.memory.push(memInfo);

            // Keep only last 100 readings
            if (this.metrics.memory.length > 100) {
                this.metrics.memory.shift();
            }

            // Check for memory pressure
            if (memInfo.used > this.options.memoryThreshold && this.options.autoOptimize) {
                this.escalateOptimization();
            }

            // Schedule next check
            setTimeout(checkMemory, 5000);
        };

        checkMemory();
    }

    /**
     * Measure and record performance of operations
     */
    measureOperation(name, operation) {
        const startMark = `${name}-start`;
        const endMark = `${name}-end`;
        const measureName = `${name}-duration`;

        return new Promise((resolve, reject) => {
            try {
                performance.mark(startMark);

                Promise.resolve(operation()).then((result) => {
                    performance.mark(endMark);
                    performance.measure(measureName, startMark, endMark);

                    const measure = performance.getEntriesByName(measureName)[0];
                    this.recordMetric(name, measure.duration);

                    // Clean up marks
                    performance.clearMarks(startMark);
                    performance.clearMarks(endMark);
                    performance.clearMeasures(measureName);

                    resolve(result);
                }).catch(reject);

            } catch (error) {
                reject(error);
            }
        });
    }

    /**
     * Record performance metric
     */
    recordMetric(type, duration) {
        if (!this.metrics[type]) {
            this.metrics[type] = [];
        }

        this.metrics[type].push({
            duration,
            timestamp: Date.now()
        });

        // Keep only last 50 measurements per type
        if (this.metrics[type].length > 50) {
            this.metrics[type].shift();
        }

        // Check for performance degradation
        if (duration > this.options.renderBudget * 3 && this.options.autoOptimize) {
            this.suggestOptimization(type, duration);
        }
    }

    /**
     * Get performance statistics
     */
    getStats(type = null) {
        if (type) {
            return this.calculateStats(this.metrics[type] || []);
        }

        const stats = {};
        for (const [metricType, measurements] of Object.entries(this.metrics)) {
            stats[metricType] = this.calculateStats(measurements);
        }

        return stats;
    }

    /**
     * Calculate statistics for measurements
     */
    calculateStats(measurements) {
        if (measurements.length === 0) {
            return { count: 0, avg: 0, min: 0, max: 0, latest: 0 };
        }

        const durations = measurements.map(m => m.duration || m.used || 0);
        const sum = durations.reduce((a, b) => a + b, 0);

        return {
            count: measurements.length,
            avg: sum / measurements.length,
            min: Math.min(...durations),
            max: Math.max(...durations),
            latest: durations[durations.length - 1],
            trend: this.calculateTrend(durations)
        };
    }

    /**
     * Calculate trend (improving/degrading/stable)
     */
    calculateTrend(values) {
        if (values.length < 5) return 'insufficient_data';

        const recent = values.slice(-5);
        const earlier = values.slice(-10, -5);

        if (earlier.length === 0) return 'insufficient_data';

        const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
        const earlierAvg = earlier.reduce((a, b) => a + b, 0) / earlier.length;

        const threshold = 0.1; // 10% change threshold
        const change = (recentAvg - earlierAvg) / earlierAvg;

        if (change > threshold) return 'degrading';
        if (change < -threshold) return 'improving';
        return 'stable';
    }

    /**
     * Suggest optimization based on performance issues
     */
    suggestOptimization(type, duration) {
        console.warn(`Performance issue detected: ${type} took ${duration.toFixed(2)}ms`);

        const suggestions = {
            capture: [
                'Reduce DOM depth scan limit',
                'Enable selective element capture',
                'Increase capture debounce interval'
            ],
            diff: [
                'Use web worker for diff computation',
                'Reduce diff comparison depth',
                'Enable smart change filtering'
            ],
            render: [
                'Enable virtual scrolling',
                'Reduce visible node count',
                'Defer non-critical renders'
            ]
        };

        if (suggestions[type]) {
            console.log('Optimization suggestions:', suggestions[type]);

            if (this.options.autoOptimize) {
                this.applyAutoOptimization(type);
            }
        }
    }

    /**
     * Escalate optimization level
     */
    escalateOptimization() {
        const prevLevel = this.optimizationLevel;
        this.optimizationLevel = Math.min(3, this.optimizationLevel + 1);

        if (this.optimizationLevel !== prevLevel) {
            console.warn(`Performance degradation detected. Escalating optimization level to ${this.optimizationLevel}`);
            this.applyOptimizationLevel();
        }
    }

    /**
     * Apply auto-optimization based on performance issues
     */
    applyAutoOptimization(type) {
        const optimizations = {
            capture: () => {
                // Reduce capture frequency and depth
                this.emitOptimization('capture.reduceFrequency', { interval: 2000 });
                this.emitOptimization('capture.reduceDepth', { maxDepth: 5 });
            },
            diff: () => {
                // Optimize diff computation
                this.emitOptimization('diff.useWebWorker', { enabled: true });
                this.emitOptimization('diff.reduceComparisons', { threshold: 100 });
            },
            render: () => {
                // Optimize rendering
                this.emitOptimization('render.enableVirtualScrolling', { enabled: true });
                this.emitOptimization('render.reduceVisible', { maxVisible: 500 });
            }
        };

        if (optimizations[type]) {
            optimizations[type]();
        }
    }

    /**
     * Apply optimization level settings
     */
    applyOptimizationLevel() {
        const levelSettings = {
            0: { // No optimization
                captureDelay: 100,
                diffWorker: false,
                virtualScroll: false,
                maxVisible: 1000
            },
            1: { // Basic optimization
                captureDelay: 300,
                diffWorker: false,
                virtualScroll: true,
                maxVisible: 800
            },
            2: { // Aggressive optimization
                captureDelay: 500,
                diffWorker: true,
                virtualScroll: true,
                maxVisible: 500
            },
            3: { // Emergency optimization
                captureDelay: 1000,
                diffWorker: true,
                virtualScroll: true,
                maxVisible: 200
            }
        };

        const settings = levelSettings[this.optimizationLevel];

        // Apply optimizations
        Object.entries(settings).forEach(([key, value]) => {
            this.emitOptimization(`level.${key}`, value);
        });
    }

    /**
     * Emit optimization event
     */
    emitOptimization(type, data) {
        const event = new CustomEvent('domtrack:optimization', {
            detail: { type, data, level: this.optimizationLevel }
        });

        if (typeof window !== 'undefined') {
            window.dispatchEvent(event);
        }

        console.log('Applied optimization:', type, data);
    }

    /**
     * Generate performance report
     */
    generateReport() {
        const stats = this.getStats();
        const memoryStats = this.getMemoryStats();

        return {
            timestamp: Date.now(),
            optimizationLevel: this.optimizationLevel,
            performance: stats,
            memory: memoryStats,
            recommendations: this.generateRecommendations(stats, memoryStats)
        };
    }

    /**
     * Get memory statistics
     */
    getMemoryStats() {
        if (this.metrics.memory.length === 0) {
            return { available: false };
        }

        const latest = this.metrics.memory[this.metrics.memory.length - 1];
        const usageHistory = this.metrics.memory.map(m => m.used);

        return {
            available: true,
            current: {
                used: latest.used,
                total: latest.total,
                utilization: (latest.used / latest.total * 100).toFixed(2) + '%'
            },
            trend: this.calculateTrend(usageHistory),
            peak: Math.max(...usageHistory),
            threshold: this.options.memoryThreshold
        };
    }

    /**
     * Generate optimization recommendations
     */
    generateRecommendations(perfStats, memoryStats) {
        const recommendations = [];

        // Performance recommendations
        Object.entries(perfStats).forEach(([type, stats]) => {
            if (stats.trend === 'degrading' && stats.avg > this.options.renderBudget) {
                recommendations.push({
                    type: 'performance',
                    severity: 'high',
                    message: `${type} performance is degrading (${stats.avg.toFixed(2)}ms avg)`,
                    action: `Consider enabling optimizations for ${type}`
                });
            }
        });

        // Memory recommendations
        if (memoryStats.available) {
            const utilizationPercent = parseFloat(memoryStats.current.utilization);
            if (utilizationPercent > 80) {
                recommendations.push({
                    type: 'memory',
                    severity: 'high',
                    message: `High memory usage: ${memoryStats.current.utilization}`,
                    action: 'Enable memory optimization and consider clearing old snapshots'
                });
            }
        }

        // Optimization level recommendations
        if (this.optimizationLevel === 0 && recommendations.length > 0) {
            recommendations.push({
                type: 'optimization',
                severity: 'medium',
                message: 'Performance issues detected but auto-optimization is disabled',
                action: 'Consider enabling auto-optimization'
            });
        }

        return recommendations;
    }

    /**
     * Reset performance metrics
     */
    reset() {
        this.metrics = {
            capture: [],
            diff: [],
            render: [],
            memory: []
        };
        this.optimizationLevel = 0;
    }

    /**
     * Destroy performance monitor
     */
    destroy() {
        // Disconnect observers
        this.observers.forEach(observer => {
            try {
                observer.disconnect();
            } catch (error) {
                console.warn('Error disconnecting observer:', error);
            }
        });

        this.observers.clear();
        this.reset();
    }
}

// Export for use in extension context
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PerformanceMonitor;
} else if (typeof window !== 'undefined') {
    window.PerformanceMonitor = PerformanceMonitor;
}