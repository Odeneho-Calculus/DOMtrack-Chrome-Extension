/**
 * Integration Tests for Extension Communication
 * Tests message passing between service worker, content script, and DevTools panel
 */

import { MessageBridge } from '../../lib/message-bridge.js';

describe('Extension Communication Integration', () => {
    let serviceBridge;
    let contentBridge;
    let devtoolsBridge;
    let mockTabId;

    beforeEach(() => {
        mockTabId = 123;

        // Setup message bridges for different contexts
        serviceBridge = new MessageBridge('service-worker');
        contentBridge = new MessageBridge('content-script');
        devtoolsBridge = new MessageBridge('devtools');

        // Reset Chrome API mocks
        jest.clearAllMocks();
    });

    describe('Service Worker Message Routing', () => {
        test('should route messages between content script and DevTools', async () => {
            const testMessage = {
                type: 'DOM_SNAPSHOT',
                data: { nodes: [], timestamp: Date.now() },
                tabId: mockTabId
            };

            // Mock service worker message routing
            chrome.runtime.onMessage.addListener.mockImplementation((listener) => {
                // Simulate message from content script
                setTimeout(() => {
                    listener(testMessage, { tab: { id: mockTabId } }, jest.fn());
                }, 10);
            });

            const messagePromise = new Promise((resolve) => {
                devtoolsBridge.on('DOM_SNAPSHOT', resolve);
            });

            // Send message from content script
            await contentBridge.sendToServiceWorker(testMessage);

            // Should receive in DevTools
            const receivedMessage = await messagePromise;
            expect(receivedMessage.type).toBe('DOM_SNAPSHOT');
            expect(receivedMessage.tabId).toBe(mockTabId);
        });

        test('should handle message routing errors gracefully', async () => {
            const errorMessage = {
                type: 'INVALID_MESSAGE',
                data: null
            };

            // Mock Chrome API to simulate error
            chrome.runtime.sendMessage.mockImplementation((message, callback) => {
                callback(null);
                if (chrome.runtime.lastError) {
                    chrome.runtime.lastError.message = 'Receiving end does not exist';
                }
            });

            await expect(contentBridge.sendToServiceWorker(errorMessage))
                .rejects.toThrow('Receiving end does not exist');
        });

        test('should queue messages when DevTools is not connected', async () => {
            const messages = [
                { type: 'DOM_SNAPSHOT', data: { id: 1 } },
                { type: 'DOM_MUTATION', data: { id: 2 } },
                { type: 'PERFORMANCE_UPDATE', data: { id: 3 } }
            ];

            // Simulate DevTools not connected
            let devtoolsConnected = false;
            chrome.runtime.connect.mockImplementation(() => ({
                postMessage: jest.fn(),
                onMessage: { addListener: jest.fn() },
                onDisconnect: { addListener: jest.fn() }
            }));

            // Send messages while disconnected
            for (const message of messages) {
                await contentBridge.sendToServiceWorker(message);
            }

            // Connect DevTools
            devtoolsConnected = true;
            await devtoolsBridge.connect();

            // Should receive all queued messages
            expect(serviceBridge.messageQueue.length).toBe(3);
        });
    });

    describe('Content Script Communication', () => {
        test('should capture and send DOM snapshots', async () => {
            const mockSnapshot = {
                id: 'snapshot-1',
                timestamp: Date.now(),
                nodes: [
                    { id: 'node-1', tagName: 'div', children: [] }
                ]
            };

            // Mock DOM capture
            const captureSpy = jest.fn().mockResolvedValue(mockSnapshot);
            contentBridge.captureDOM = captureSpy;

            // Mock message sending
            chrome.runtime.sendMessage.mockImplementation((message, callback) => {
                callback({ success: true });
            });

            await contentBridge.captureAndSendSnapshot();

            expect(captureSpy).toHaveBeenCalled();
            expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({
                type: 'DOM_SNAPSHOT',
                data: mockSnapshot,
                tabId: expect.any(Number)
            });
        });

        test('should handle mutation observer events', (done) => {
            const mockMutations = [
                {
                    type: 'childList',
                    target: document.createElement('div'),
                    addedNodes: [document.createElement('p')],
                    removedNodes: []
                }
            ];

            contentBridge.on('DOM_MUTATION', (data) => {
                expect(data.mutations).toHaveLength(1);
                expect(data.mutations[0].type).toBe('childList');
                done();
            });

            // Simulate mutation observer callback
            contentBridge.handleMutations(mockMutations);
        });

        test('should batch mutation events for performance', (done) => {
            const mutations = Array.from({ length: 50 }, (_, i) => ({
                type: 'attributes',
                target: document.createElement('div'),
                attributeName: `attr-${i}`
            }));

            let batchCount = 0;
            contentBridge.on('DOM_MUTATION_BATCH', (data) => {
                batchCount++;
                if (batchCount === 1) {
                    expect(data.mutations).toHaveLength(25); // Default batch size
                    done();
                }
            });

            // Send mutations rapidly
            mutations.forEach(mutation => {
                contentBridge.handleMutations([mutation]);
            });
        });
    });

    describe('DevTools Panel Communication', () => {
        test('should request initial DOM snapshot on panel open', async () => {
            chrome.runtime.sendMessage.mockImplementation((message, callback) => {
                if (message.type === 'GET_INITIAL_SNAPSHOT') {
                    callback({
                        snapshot: {
                            id: 'initial',
                            nodes: [{ id: 'root', tagName: 'html', children: [] }]
                        }
                    });
                }
            });

            const snapshot = await devtoolsBridge.requestInitialSnapshot(mockTabId);

            expect(snapshot.id).toBe('initial');
            expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({
                type: 'GET_INITIAL_SNAPSHOT',
                tabId: mockTabId
            });
        });

        test('should handle diff computation requests', async () => {
            const mockDiff = {
                added: [{ id: 'new-node', type: 'ADDED' }],
                removed: [],
                modified: []
            };

            chrome.runtime.sendMessage.mockImplementation((message, callback) => {
                if (message.type === 'COMPUTE_DIFF') {
                    callback({ diff: mockDiff });
                }
            });

            const diff = await devtoolsBridge.requestDiffComputation({
                oldSnapshotId: 'snap1',
                newSnapshotId: 'snap2'
            });

            expect(diff.added).toHaveLength(1);
            expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({
                type: 'COMPUTE_DIFF',
                data: {
                    oldSnapshotId: 'snap1',
                    newSnapshotId: 'snap2'
                }
            });
        });

        test('should handle export functionality', async () => {
            const exportData = {
                format: 'html',
                snapshots: ['snap1', 'snap2'],
                includeStyles: true
            };

            chrome.runtime.sendMessage.mockImplementation((message, callback) => {
                if (message.type === 'EXPORT_DATA') {
                    callback({
                        success: true,
                        data: '<html>Export content</html>',
                        filename: 'domtrack-export.html'
                    });
                }
            });

            const result = await devtoolsBridge.requestExport(exportData);

            expect(result.success).toBe(true);
            expect(result.data).toContain('<html>');
            expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({
                type: 'EXPORT_DATA',
                data: exportData
            });
        });
    });

    describe('Error Handling and Retry Logic', () => {
        test('should retry failed messages', async () => {
            const testMessage = { type: 'TEST_MESSAGE', data: 'test' };
            let attemptCount = 0;

            chrome.runtime.sendMessage.mockImplementation((message, callback) => {
                attemptCount++;
                if (attemptCount < 3) {
                    // Fail first 2 attempts
                    chrome.runtime.lastError = { message: 'Connection error' };
                    callback(null);
                } else {
                    // Succeed on 3rd attempt
                    chrome.runtime.lastError = null;
                    callback({ success: true });
                }
            });

            const result = await contentBridge.sendWithRetry(testMessage, { maxRetries: 3 });

            expect(result.success).toBe(true);
            expect(attemptCount).toBe(3);
        });

        test('should handle connection timeouts', async () => {
            const testMessage = { type: 'SLOW_MESSAGE', data: 'test' };

            chrome.runtime.sendMessage.mockImplementation((message, callback) => {
                // Never call callback to simulate timeout
            });

            await expect(
                contentBridge.sendWithTimeout(testMessage, 1000)
            ).rejects.toThrow('Message timeout');
        });

        test('should maintain connection health', (done) => {
            let healthChecks = 0;

            devtoolsBridge.on('connection-status', (status) => {
                if (status === 'healthy' && healthChecks === 2) {
                    done();
                }
            });

            chrome.runtime.sendMessage.mockImplementation((message, callback) => {
                if (message.type === 'HEALTH_CHECK') {
                    healthChecks++;
                    callback({ status: 'ok', timestamp: Date.now() });
                }
            });

            // Start health monitoring
            devtoolsBridge.startHealthChecks(500); // Check every 500ms
        });
    });

    describe('Message Validation and Security', () => {
        test('should validate message format', () => {
            const validMessage = {
                type: 'DOM_SNAPSHOT',
                data: { nodes: [] },
                timestamp: Date.now()
            };

            const invalidMessage = {
                // Missing type
                data: { nodes: [] }
            };

            expect(contentBridge.validateMessage(validMessage)).toBe(true);
            expect(contentBridge.validateMessage(invalidMessage)).toBe(false);
        });

        test('should sanitize message content', () => {
            const unsafeMessage = {
                type: 'DOM_SNAPSHOT',
                data: {
                    nodes: [{
                        innerHTML: '<script>alert("xss")</script>',
                        onclick: 'maliciousFunction()'
                    }]
                }
            };

            const sanitized = contentBridge.sanitizeMessage(unsafeMessage);

            expect(sanitized.data.nodes[0].innerHTML).not.toContain('<script>');
            expect(sanitized.data.nodes[0].onclick).toBeUndefined();
        });

        test('should enforce message size limits', () => {
            const largeMessage = {
                type: 'DOM_SNAPSHOT',
                data: {
                    nodes: Array.from({ length: 10000 }, (_, i) => ({
                        id: `node-${i}`,
                        content: 'x'.repeat(1000) // Large content
                    }))
                }
            };

            expect(() => {
                contentBridge.sendMessage(largeMessage);
            }).toThrow('Message size exceeds limit');
        });
    });

    describe('Performance and Optimization', () => {
        test('should compress large messages', async () => {
            const largeSnapshot = {
                type: 'DOM_SNAPSHOT',
                data: {
                    nodes: Array.from({ length: 1000 }, (_, i) => ({
                        id: `node-${i}`,
                        tagName: 'div',
                        className: 'repeated-class-name'
                    }))
                }
            };

            const compressed = await contentBridge.compressMessage(largeSnapshot);

            expect(compressed.compressed).toBe(true);
            expect(compressed.originalSize).toBeGreaterThan(compressed.compressedSize);
        });

        test('should throttle high-frequency messages', (done) => {
            let messageCount = 0;
            const throttleDelay = 100;

            devtoolsBridge.on('DOM_MUTATION', () => {
                messageCount++;
            });

            // Send messages rapidly
            for (let i = 0; i < 10; i++) {
                contentBridge.sendThrottled('DOM_MUTATION', { id: i }, throttleDelay);
            }

            setTimeout(() => {
                // Should have throttled to fewer messages
                expect(messageCount).toBeLessThan(10);
                done();
            }, 200);
        });

        test('should batch related messages', (done) => {
            const mutations = [
                { type: 'attributes', target: 'node1' },
                { type: 'attributes', target: 'node2' },
                { type: 'childList', target: 'node3' }
            ];

            devtoolsBridge.on('DOM_MUTATION_BATCH', (batch) => {
                expect(batch.mutations).toHaveLength(3);
                expect(batch.batchId).toBeDefined();
                done();
            });

            // Send mutations with batching enabled
            contentBridge.enableBatching(50); // 50ms batch window
            mutations.forEach(mutation => {
                contentBridge.sendBatched('DOM_MUTATION', mutation);
            });
        });
    });
});