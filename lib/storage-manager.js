/**
 * Storage Manager - Chrome Extension Storage Utilities
 * Provides high-level interface for managing extension data storage
 */

/**
 * Storage Manager Class
 * Handles chrome.storage.local operations with optimization and error handling
 */
class StorageManager {
    constructor() {
        this.cache = new Map();
        this.maxCacheSize = 100;
        this.compressionThreshold = 1024; // Bytes
    }

    /**
     * Save data to storage with optional compression
     */
    async save(key, data, options = {}) {
        try {
            const { compress = false, ttl = null } = options;

            let processedData = {
                data,
                timestamp: Date.now(),
                version: '1.0.0'
            };

            // Add TTL if specified
            if (ttl) {
                processedData.expires = Date.now() + ttl;
            }

            // Compress large data if needed
            if (compress || this.shouldCompress(data)) {
                processedData.data = this.compress(data);
                processedData.compressed = true;
            }

            // Save to chrome storage
            await chrome.storage.local.set({ [key]: processedData });

            // Update cache
            this.updateCache(key, processedData);

            console.log(`Saved data to storage: ${key}`);
            return true;

        } catch (error) {
            console.error('Storage save error:', error);
            throw new StorageError(`Failed to save ${key}: ${error.message}`);
        }
    }

    /**
     * Load data from storage with automatic decompression
     */
    async load(key, defaultValue = null) {
        try {
            // Check cache first
            const cached = this.cache.get(key);
            if (cached && !this.isExpired(cached)) {
                return this.processLoadedData(cached);
            }

            // Load from chrome storage
            const result = await chrome.storage.local.get([key]);
            const storedData = result[key];

            if (!storedData) {
                return defaultValue;
            }

            // Check if data is expired
            if (this.isExpired(storedData)) {
                await this.remove(key);
                return defaultValue;
            }

            // Update cache
            this.updateCache(key, storedData);

            return this.processLoadedData(storedData);

        } catch (error) {
            console.error('Storage load error:', error);
            return defaultValue;
        }
    }

    /**
     * Load multiple keys at once
     */
    async loadMultiple(keys, defaultValue = {}) {
        try {
            const result = await chrome.storage.local.get(keys);
            const processed = {};

            for (const key of keys) {
                const storedData = result[key];

                if (!storedData || this.isExpired(storedData)) {
                    processed[key] = defaultValue[key] || null;
                } else {
                    processed[key] = this.processLoadedData(storedData);
                    this.updateCache(key, storedData);
                }
            }

            return processed;

        } catch (error) {
            console.error('Storage load multiple error:', error);
            return defaultValue;
        }
    }

    /**
     * Remove data from storage
     */
    async remove(key) {
        try {
            await chrome.storage.local.remove([key]);
            this.cache.delete(key);
            console.log(`Removed data from storage: ${key}`);
            return true;

        } catch (error) {
            console.error('Storage remove error:', error);
            throw new StorageError(`Failed to remove ${key}: ${error.message}`);
        }
    }

    /**
     * Clear all storage data
     */
    async clear() {
        try {
            await chrome.storage.local.clear();
            this.cache.clear();
            console.log('Cleared all storage data');
            return true;

        } catch (error) {
            console.error('Storage clear error:', error);
            throw new StorageError(`Failed to clear storage: ${error.message}`);
        }
    }

    /**
     * Get storage usage information
     */
    async getStorageInfo() {
        try {
            const bytesInUse = await chrome.storage.local.getBytesInUse();
            const quota = chrome.storage.local.QUOTA_BYTES || 5242880; // 5MB default

            return {
                bytesInUse,
                quota,
                percentUsed: (bytesInUse / quota) * 100,
                available: quota - bytesInUse
            };

        } catch (error) {
            console.error('Storage info error:', error);
            return null;
        }
    }

    /**
     * List all storage keys
     */
    async listKeys(pattern = null) {
        try {
            const allData = await chrome.storage.local.get();
            let keys = Object.keys(allData);

            if (pattern) {
                const regex = new RegExp(pattern);
                keys = keys.filter(key => regex.test(key));
            }

            return keys;

        } catch (error) {
            console.error('Storage list keys error:', error);
            return [];
        }
    }

    /**
     * Cleanup expired entries
     */
    async cleanup() {
        try {
            const allData = await chrome.storage.local.get();
            const keysToRemove = [];

            for (const [key, data] of Object.entries(allData)) {
                if (data && typeof data === 'object' && this.isExpired(data)) {
                    keysToRemove.push(key);
                }
            }

            if (keysToRemove.length > 0) {
                await chrome.storage.local.remove(keysToRemove);
                keysToRemove.forEach(key => this.cache.delete(key));
                console.log(`Cleaned up ${keysToRemove.length} expired entries`);
            }

            return keysToRemove.length;

        } catch (error) {
            console.error('Storage cleanup error:', error);
            return 0;
        }
    }

    /**
     * Batch operations for better performance
     */
    async batch(operations) {
        const results = [];

        try {
            for (const op of operations) {
                switch (op.type) {
                    case 'save':
                        await this.save(op.key, op.data, op.options);
                        results.push({ key: op.key, success: true });
                        break;

                    case 'load':
                        const data = await this.load(op.key, op.defaultValue);
                        results.push({ key: op.key, success: true, data });
                        break;

                    case 'remove':
                        await this.remove(op.key);
                        results.push({ key: op.key, success: true });
                        break;

                    default:
                        results.push({ key: op.key, success: false, error: 'Unknown operation' });
                }
            }

            return results;

        } catch (error) {
            console.error('Storage batch error:', error);
            throw new StorageError(`Batch operation failed: ${error.message}`);
        }
    }

    /**
     * Private helper methods
     */
    processLoadedData(storedData) {
        let data = storedData.data;

        // Decompress if needed
        if (storedData.compressed) {
            data = this.decompress(data);
        }

        return data;
    }

    shouldCompress(data) {
        const size = JSON.stringify(data).length;
        return size > this.compressionThreshold;
    }

    compress(data) {
        // Simple compression using JSON stringification
        // In production, consider using a proper compression library
        try {
            return btoa(JSON.stringify(data));
        } catch (error) {
            console.warn('Compression failed, storing uncompressed:', error);
            return data;
        }
    }

    decompress(compressedData) {
        try {
            return JSON.parse(atob(compressedData));
        } catch (error) {
            console.warn('Decompression failed, returning as-is:', error);
            return compressedData;
        }
    }

    isExpired(data) {
        return data.expires && Date.now() > data.expires;
    }

    updateCache(key, data) {
        // Implement LRU cache behavior
        if (this.cache.size >= this.maxCacheSize) {
            const firstKey = this.cache.keys().next().value;
            this.cache.delete(firstKey);
        }

        this.cache.set(key, data);
    }
}

/**
 * Storage Error Class
 */
class StorageError extends Error {
    constructor(message) {
        super(message);
        this.name = 'StorageError';
    }
}

/**
 * Snapshot Storage Helper
 * Specialized methods for managing DOM snapshots
 */
class SnapshotStorage extends StorageManager {
    constructor() {
        super();
        this.snapshotPrefix = 'snapshot_';
        this.metadataKey = 'snapshot_metadata';
    }

    /**
     * Save a DOM snapshot with metadata
     */
    async saveSnapshot(tabId, snapshot, metadata = {}) {
        const snapshotId = `${this.snapshotPrefix}${tabId}_${Date.now()}`;

        // Save snapshot data
        await this.save(snapshotId, {
            snapshot,
            metadata: {
                ...metadata,
                tabId,
                timestamp: Date.now(),
                id: snapshotId
            }
        }, { compress: true });

        // Update metadata index
        await this.updateSnapshotIndex(tabId, snapshotId, metadata);

        return snapshotId;
    }

    /**
     * Load snapshot by ID
     */
    async loadSnapshot(snapshotId) {
        return await this.load(snapshotId);
    }

    /**
     * Get all snapshots for a tab
     */
    async getTabSnapshots(tabId) {
        const pattern = `${this.snapshotPrefix}${tabId}_`;
        const keys = await this.listKeys(pattern);

        const snapshots = [];
        for (const key of keys) {
            const snapshot = await this.load(key);
            if (snapshot) {
                snapshots.push(snapshot);
            }
        }

        // Sort by timestamp
        return snapshots.sort((a, b) => a.metadata.timestamp - b.metadata.timestamp);
    }

    /**
     * Remove old snapshots for a tab (keep only most recent N)
     */
    async cleanupTabSnapshots(tabId, keepCount = 50) {
        const snapshots = await this.getTabSnapshots(tabId);

        if (snapshots.length <= keepCount) {
            return 0;
        }

        // Remove oldest snapshots
        const toRemove = snapshots
            .sort((a, b) => a.metadata.timestamp - b.metadata.timestamp)
            .slice(0, snapshots.length - keepCount);

        for (const snapshot of toRemove) {
            await this.remove(snapshot.metadata.id);
        }

        return toRemove.length;
    }

    /**
     * Update snapshot metadata index
     */
    async updateSnapshotIndex(tabId, snapshotId, metadata) {
        const indexKey = `${this.metadataKey}_${tabId}`;
        const index = await this.load(indexKey, []);

        index.push({
            id: snapshotId,
            timestamp: Date.now(),
            ...metadata
        });

        // Keep only last 100 entries in index
        if (index.length > 100) {
            index.splice(0, index.length - 100);
        }

        await this.save(indexKey, index);
    }

    /**
     * Get snapshot statistics
     */
    async getSnapshotStats(tabId = null) {
        if (tabId) {
            const snapshots = await this.getTabSnapshots(tabId);
            return {
                tabId,
                count: snapshots.length,
                oldestTimestamp: snapshots.length > 0 ? snapshots[0].metadata.timestamp : null,
                newestTimestamp: snapshots.length > 0 ? snapshots[snapshots.length - 1].metadata.timestamp : null
            };
        }

        // Global stats
        const allKeys = await this.listKeys(this.snapshotPrefix);
        const storageInfo = await this.getStorageInfo();

        return {
            totalSnapshots: allKeys.length,
            storageUsed: storageInfo?.bytesInUse || 0,
            storageAvailable: storageInfo?.available || 0
        };
    }
}

/**
 * Factory function to create storage manager instances
 */
function createStorageManager(type = 'general') {
    switch (type) {
        case 'snapshot':
            return new SnapshotStorage();
        case 'general':
        default:
            return new StorageManager();
    }
}

// Export for different module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        StorageManager,
        SnapshotStorage,
        StorageError,
        createStorageManager
    };
} else if (typeof window !== 'undefined') {
    window.StorageManager = StorageManager;
    window.SnapshotStorage = SnapshotStorage;
    window.StorageError = StorageError;
    window.createStorageManager = createStorageManager;
}