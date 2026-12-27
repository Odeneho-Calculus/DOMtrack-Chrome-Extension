/**
 * Unit Tests for Performance Monitor
 * Tests performance monitoring, metrics collection, and auto-optimization
 */

import { PerformanceMonitor } from '../../lib/performance-monitor.js';

describe('PerformanceMonitor', () => {
    let monitor;

    beforeEach(() => {
        monitor = new PerformanceMonitor();

        // Reset performance tracking
        performance.clearMarks = jest.fn();
        performance.clearMeasures = jest.fn();
    });

    afterEach(() => {
        monitor.destroy();
    });

    describe('Initialization', () => {
        test('should initialize with default configuration', () => {
            expect(monitor.isActive).toBe(true);
            expect(monitor.getOptimizationLevel()).toBe(0);
            expect(monitor.getMetrics()).toBeDefined();
        });

        test('should accept custom configuration', () => {
            const customMonitor = new PerformanceMonitor({
                maxMemoryMB: 100,
                targetFPS: 30,
                sampleInterval: 2000
            });

            expect(customMonitor.config.maxMemoryMB).toBe(100);
            expect(customMonitor.config.targetFPS).toBe(30);
            expect(customMonitor.config.sampleInterval).toBe(2000);
        });
    });

    describe('Metrics Collection', () => {
        test('should track capture performance', () => {
            monitor.startCapture();

            // Simulate work
            const start = Date.now();
            while (Date.now() - start < 10) {
                // Busy wait
            }

            monitor.endCapture();

            const metrics = monitor.getMetrics();
            expect(metrics.capture.count).toBe(1);
            expect(metrics.capture.averageTime).toBeGreaterThan(0);
        });

        test('should track diff computation time', () => {
            monitor.startDiff();

            // Simulate diff work
            setTimeout(() => { }, 5);

            monitor.endDiff();

            const metrics = monitor.getMetrics();
            expect(metrics.diff.count).toBe(1);
            expect(metrics.diff.totalTime).toBeGreaterThan(0);
        });

        test('should track render performance', () => {
            monitor.startRender();

            // Simulate render work
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            for (let i = 0; i < 100; i++) {
                ctx.fillRect(i, i, 1, 1);
            }

            monitor.endRender();

            const metrics = monitor.getMetrics();
            expect(metrics.render.count).toBe(1);
            expect(metrics.render.averageTime).toBeGreaterThan(0);
        });

        test('should track memory usage', () => {
            // Mock memory usage
            Object.defineProperty(performance, 'memory', {
                value: {
                    usedJSHeapSize: 10000000, // 10MB
                    totalJSHeapSize: 20000000,
                    jsHeapSizeLimit: 100000000
                },
                configurable: true
            });

            monitor.checkMemoryUsage();

            const metrics = monitor.getMetrics();
            expect(metrics.memory.current).toBe(10);
            expect(metrics.memory.peak).toBeGreaterThanOrEqual(10);
        });
    });

    describe('Performance Thresholds', () => {
        test('should detect slow captures', () => {
            const slowCaptureSpy = jest.spyOn(monitor, 'onSlowCapture');

            monitor.startCapture();

            // Mock a slow capture by manipulating the start time
            monitor.captureStart = Date.now() - 200; // 200ms ago

            monitor.endCapture();

            expect(slowCaptureSpy).toHaveBeenCalled();
        });

        test('should detect slow diff computations', () => {
            const slowDiffSpy = jest.spyOn(monitor, 'onSlowDiff');

            monitor.startDiff();
            monitor.diffStart = Date.now() - 300; // 300ms ago
            monitor.endDiff();

            expect(slowDiffSpy).toHaveBeenCalled();
        });

        test('should detect low FPS', () => {
            const lowFPSSpy = jest.spyOn(monitor, 'onLowFPS');

            // Simulate low FPS by adding many slow frame times
            for (let i = 0; i < 10; i++) {
                monitor.recordFrameTime(20); // 20ms = 50fps (below 60fps threshold)
            }

            expect(lowFPSSpy).toHaveBeenCalled();
        });

        test('should detect high memory usage', () => {
            const highMemorySpy = jest.spyOn(monitor, 'onHighMemory');

            // Mock high memory usage
            Object.defineProperty(performance, 'memory', {
                value: {
                    usedJSHeapSize: 60000000, // 60MB (above 50MB threshold)
                    totalJSHeapSize: 80000000,
                    jsHeapSizeLimit: 100000000
                },
                configurable: true
            });

            monitor.checkMemoryUsage();

            expect(highMemorySpy).toHaveBeenCalled();
        });
    });

    describe('Auto-Optimization', () => {
        test('should escalate optimization levels', () => {
            expect(monitor.getOptimizationLevel()).toBe(0);

            monitor.escalateOptimization();
            expect(monitor.getOptimizationLevel()).toBe(1);

            monitor.escalateOptimization();
            expect(monitor.getOptimizationLevel()).toBe(2);

            monitor.escalateOptimization();
            expect(monitor.getOptimizationLevel()).toBe(3);

            // Should not exceed level 3
            monitor.escalateOptimization();
            expect(monitor.getOptimizationLevel()).toBe(3);
        });

        test('should apply level 1 optimizations', () => {
            const applySpy = jest.spyOn(monitor, 'applyOptimizations');

            monitor.escalateOptimization();

            expect(applySpy).toHaveBeenCalledWith(1);
            expect(monitor.config.captureInterval).toBeGreaterThan(1000);
        });

        test('should apply level 2 optimizations', () => {
            monitor.setOptimizationLevel(2);

            expect(monitor.config.useWebWorkers).toBe(true);
            expect(monitor.config.maxDepth).toBeLessThan(20);
        });

        test('should apply level 3 optimizations', () => {
            monitor.setOptimizationLevel(3);

            expect(monitor.config.virtualScrolling).toBe(true);
            expect(monitor.config.batchSize).toBeLessThan(50);
        });

        test('should deescalate when performance improves', () => {
            monitor.setOptimizationLevel(3);

            // Simulate good performance
            for (let i = 0; i < 10; i++) {
                monitor.recordFrameTime(16); // 60fps
            }

            monitor.checkForDeescalation();
            expect(monitor.getOptimizationLevel()).toBe(2);
        });
    });

    describe('Event Handling', () => {
        test('should emit performance events', (done) => {
            monitor.on('performance-warning', (data) => {
                expect(data.type).toBe('slow-capture');
                expect(data.value).toBeGreaterThan(100);
                done();
            });

            monitor.startCapture();
            monitor.captureStart = Date.now() - 200;
            monitor.endCapture();
        });

        test('should emit optimization events', (done) => {
            monitor.on('optimization-changed', (data) => {
                expect(data.level).toBe(1);
                expect(data.reason).toBe('performance-degradation');
                done();
            });

            monitor.escalateOptimization();
        });

        test('should emit memory warnings', (done) => {
            monitor.on('memory-warning', (data) => {
                expect(data.usage).toBeGreaterThan(50);
                done();
            });

            Object.defineProperty(performance, 'memory', {
                value: {
                    usedJSHeapSize: 60000000, // 60MB
                    totalJSHeapSize: 80000000,
                    jsHeapSizeLimit: 100000000
                },
                configurable: true
            });

            monitor.checkMemoryUsage();
        });
    });

    describe('Statistics and Reporting', () => {
        test('should calculate average performance metrics', () => {
            // Record multiple captures
            monitor.startCapture();
            monitor.captureStart = Date.now() - 50;
            monitor.endCapture();

            monitor.startCapture();
            monitor.captureStart = Date.now() - 30;
            monitor.endCapture();

            monitor.startCapture();
            monitor.captureStart = Date.now() - 70;
            monitor.endCapture();

            const metrics = monitor.getMetrics();
            expect(metrics.capture.averageTime).toBeCloseTo(50, 0);
            expect(metrics.capture.count).toBe(3);
        });

        test('should track performance trends', () => {
            const trends = monitor.getPerformanceTrends();

            expect(trends).toHaveProperty('capture');
            expect(trends).toHaveProperty('diff');
            expect(trends).toHaveProperty('render');
            expect(trends).toHaveProperty('memory');
        });

        test('should generate performance report', () => {
            // Add some performance data
            monitor.startCapture();
            monitor.captureStart = Date.now() - 50;
            monitor.endCapture();

            monitor.recordFrameTime(16);
            monitor.recordFrameTime(18);
            monitor.recordFrameTime(14);

            const report = monitor.generateReport();

            expect(report).toHaveProperty('summary');
            expect(report).toHaveProperty('metrics');
            expect(report).toHaveProperty('recommendations');
            expect(report.summary.overallHealth).toMatch(/good|fair|poor/);
        });
    });

    describe('Configuration Updates', () => {
        test('should update configuration dynamically', () => {
            monitor.updateConfig({
                maxMemoryMB: 75,
                targetFPS: 30
            });

            expect(monitor.config.maxMemoryMB).toBe(75);
            expect(monitor.config.targetFPS).toBe(30);
        });

        test('should validate configuration changes', () => {
            expect(() => {
                monitor.updateConfig({
                    maxMemoryMB: -10 // Invalid negative value
                });
            }).toThrow();

            expect(() => {
                monitor.updateConfig({
                    targetFPS: 0 // Invalid zero value
                });
            }).toThrow();
        });

        test('should reset to defaults', () => {
            monitor.updateConfig({
                maxMemoryMB: 75,
                targetFPS: 30
            });

            monitor.resetConfig();

            expect(monitor.config.maxMemoryMB).toBe(50); // Default value
            expect(monitor.config.targetFPS).toBe(60); // Default value
        });
    });

    describe('Cleanup and Destruction', () => {
        test('should stop monitoring on destroy', () => {
            const observer = monitor.performanceObserver;
            const disconnectSpy = jest.spyOn(observer, 'disconnect');

            monitor.destroy();

            expect(disconnectSpy).toHaveBeenCalled();
            expect(monitor.isActive).toBe(false);
        });

        test('should clear all timers on destroy', () => {
            const clearIntervalSpy = jest.spyOn(global, 'clearInterval');

            monitor.destroy();

            expect(clearIntervalSpy).toHaveBeenCalled();
        });

        test('should remove all event listeners on destroy', () => {
            const removeAllListenersSpy = jest.spyOn(monitor, 'removeAllListeners');

            monitor.destroy();

            expect(removeAllListenersSpy).toHaveBeenCalled();
        });
    });
});