/**
 * DOMtrack - Export Manager
 * Phase 5: Export functionality for snapshots and diffs in multiple formats
 */

class ExportManager {
    constructor(options = {}) {
        this.options = {
            formats: ['html', 'json', 'png', 'pdf'],
            compression: true,
            includeStyles: true,
            includeScripts: false,
            maxImageWidth: 1920,
            maxImageHeight: 1080,
            pdfOptions: {
                format: 'A4',
                orientation: 'portrait',
                margin: '1cm'
            },
            ...options
        };

        // Export templates
        this.templates = {
            html: this.getHtmlTemplate(),
            styles: this.getStyleTemplate()
        };

        // Canvas for image generation
        this.canvas = null;
        this.context = null;

        this.initialize();
    }

    /**
     * Initialize export manager
     */
    initialize() {
        // Create canvas for image generation
        if (typeof OffscreenCanvas !== 'undefined') {
            this.canvas = new OffscreenCanvas(this.options.maxImageWidth, this.options.maxImageHeight);
        } else if (typeof document !== 'undefined') {
            this.canvas = document.createElement('canvas');
            this.canvas.width = this.options.maxImageWidth;
            this.canvas.height = this.options.maxImageHeight;
        }

        if (this.canvas) {
            this.context = this.canvas.getContext('2d');
        }
    }

    /**
     * Export snapshot data in specified format
     */
    async exportSnapshot(snapshot, format = 'json', options = {}) {
        const exportOptions = { ...this.options, ...options };

        try {
            switch (format.toLowerCase()) {
                case 'json':
                    return await this.exportAsJson(snapshot, exportOptions);

                case 'html':
                    return await this.exportAsHtml(snapshot, exportOptions);

                case 'png':
                case 'image':
                    return await this.exportAsImage(snapshot, exportOptions);

                case 'pdf':
                    return await this.exportAsPdf(snapshot, exportOptions);

                default:
                    throw new Error(`Unsupported export format: ${format}`);
            }
        } catch (error) {
            console.error('Export failed:', error);
            throw new Error(`Export failed: ${error.message}`);
        }
    }

    /**
     * Export diff comparison in specified format
     */
    async exportDiff(beforeSnapshot, afterSnapshot, diff, format = 'html', options = {}) {
        const exportOptions = { ...this.options, ...options };

        try {
            switch (format.toLowerCase()) {
                case 'json':
                    return await this.exportDiffAsJson(beforeSnapshot, afterSnapshot, diff, exportOptions);

                case 'html':
                    return await this.exportDiffAsHtml(beforeSnapshot, afterSnapshot, diff, exportOptions);

                case 'png':
                case 'image':
                    return await this.exportDiffAsImage(beforeSnapshot, afterSnapshot, diff, exportOptions);

                case 'pdf':
                    return await this.exportDiffAsPdf(beforeSnapshot, afterSnapshot, diff, exportOptions);

                default:
                    throw new Error(`Unsupported diff export format: ${format}`);
            }
        } catch (error) {
            console.error('Diff export failed:', error);
            throw new Error(`Diff export failed: ${error.message}`);
        }
    }

    /**
     * Export snapshot as JSON
     */
    async exportAsJson(snapshot, options) {
        const exportData = {
            metadata: {
                exportedAt: new Date().toISOString(),
                tool: 'DOMtrack',
                version: '1.0.0',
                format: 'json'
            },
            snapshot: {
                id: snapshot.id,
                timestamp: snapshot.timestamp,
                url: snapshot.metadata?.url,
                title: snapshot.metadata?.title,
                nodeCount: this.countNodes(snapshot.data),
                data: snapshot.data
            }
        };

        const jsonString = JSON.stringify(exportData, null, 2);

        if (options.compression) {
            return this.compressData(jsonString);
        }

        return {
            data: jsonString,
            filename: `domtrack-snapshot-${snapshot.id}.json`,
            mimeType: 'application/json',
            size: jsonString.length
        };
    }

    /**
     * Export snapshot as HTML
     */
    async exportAsHtml(snapshot, options) {
        const htmlContent = this.generateSnapshotHtml(snapshot, options);

        return {
            data: htmlContent,
            filename: `domtrack-snapshot-${snapshot.id}.html`,
            mimeType: 'text/html',
            size: htmlContent.length
        };
    }

    /**
     * Export snapshot as PNG image
     */
    async exportAsImage(snapshot, options) {
        if (!this.canvas || !this.context) {
            throw new Error('Canvas not available for image export');
        }

        // Render snapshot to canvas
        await this.renderSnapshotToCanvas(snapshot, options);

        // Convert canvas to blob
        let blob;
        if (this.canvas.convertToBlob) {
            blob = await this.canvas.convertToBlob({ type: 'image/png' });
        } else if (this.canvas.toBlob) {
            blob = await new Promise(resolve => {
                this.canvas.toBlob(resolve, 'image/png');
            });
        } else {
            throw new Error('Canvas blob conversion not supported');
        }

        return {
            data: blob,
            filename: `domtrack-snapshot-${snapshot.id}.png`,
            mimeType: 'image/png',
            size: blob.size
        };
    }

    /**
     * Export snapshot as PDF (requires additional library)
     */
    async exportAsPdf(snapshot, options) {
        // This is a placeholder for PDF generation
        // In a real implementation, you'd use a library like jsPDF or Puppeteer
        throw new Error('PDF export requires additional PDF library');
    }

    /**
     * Export diff as JSON
     */
    async exportDiffAsJson(beforeSnapshot, afterSnapshot, diff, options) {
        const exportData = {
            metadata: {
                exportedAt: new Date().toISOString(),
                tool: 'DOMtrack',
                version: '1.0.0',
                format: 'diff-json'
            },
            comparison: {
                before: {
                    id: beforeSnapshot.id,
                    timestamp: beforeSnapshot.timestamp
                },
                after: {
                    id: afterSnapshot.id,
                    timestamp: afterSnapshot.timestamp
                },
                duration: afterSnapshot.timestamp - beforeSnapshot.timestamp
            },
            diff: {
                summary: this.generateDiffSummary(diff),
                changes: diff.changes
            }
        };

        const jsonString = JSON.stringify(exportData, null, 2);

        if (options.compression) {
            return this.compressData(jsonString);
        }

        return {
            data: jsonString,
            filename: `domtrack-diff-${beforeSnapshot.id}-${afterSnapshot.id}.json`,
            mimeType: 'application/json',
            size: jsonString.length
        };
    }

    /**
     * Export diff as HTML
     */
    async exportDiffAsHtml(beforeSnapshot, afterSnapshot, diff, options) {
        const htmlContent = this.generateDiffHtml(beforeSnapshot, afterSnapshot, diff, options);

        return {
            data: htmlContent,
            filename: `domtrack-diff-${beforeSnapshot.id}-${afterSnapshot.id}.html`,
            mimeType: 'text/html',
            size: htmlContent.length
        };
    }

    /**
     * Export diff as PNG image
     */
    async exportDiffAsImage(beforeSnapshot, afterSnapshot, diff, options) {
        if (!this.canvas || !this.context) {
            throw new Error('Canvas not available for image export');
        }

        // Render diff to canvas
        await this.renderDiffToCanvas(beforeSnapshot, afterSnapshot, diff, options);

        // Convert canvas to blob
        let blob;
        if (this.canvas.convertToBlob) {
            blob = await this.canvas.convertToBlob({ type: 'image/png' });
        } else if (this.canvas.toBlob) {
            blob = await new Promise(resolve => {
                this.canvas.toBlob(resolve, 'image/png');
            });
        } else {
            throw new Error('Canvas blob conversion not supported');
        }

        return {
            data: blob,
            filename: `domtrack-diff-${beforeSnapshot.id}-${afterSnapshot.id}.png`,
            mimeType: 'image/png',
            size: blob.size
        };
    }

    /**
     * Export diff as PDF
     */
    async exportDiffAsPdf(beforeSnapshot, afterSnapshot, diff, options) {
        // Placeholder for PDF generation
        throw new Error('PDF export requires additional PDF library');
    }

    /**
     * Generate HTML content for snapshot
     */
    generateSnapshotHtml(snapshot, options) {
        const styles = options.includeStyles ? this.templates.styles : '';
        const treeHtml = this.generateDomTreeHtml(snapshot.data);

        return this.templates.html
            .replace('{{TITLE}}', `DOM Snapshot - ${snapshot.metadata?.title || 'Unknown Page'}`)
            .replace('{{STYLES}}', styles)
            .replace('{{METADATA}}', this.generateMetadataHtml(snapshot))
            .replace('{{CONTENT}}', treeHtml)
            .replace('{{SCRIPTS}}', options.includeScripts ? this.getScriptTemplate() : '');
    }

    /**
     * Generate HTML content for diff
     */
    generateDiffHtml(beforeSnapshot, afterSnapshot, diff, options) {
        const styles = options.includeStyles ? this.templates.styles : '';
        const diffHtml = this.generateDiffTreeHtml(diff);
        const summary = this.generateDiffSummary(diff);

        return this.templates.html
            .replace('{{TITLE}}', `DOM Diff - ${beforeSnapshot.metadata?.title || 'Unknown Page'}`)
            .replace('{{STYLES}}', styles)
            .replace('{{METADATA}}', this.generateDiffMetadataHtml(beforeSnapshot, afterSnapshot, summary))
            .replace('{{CONTENT}}', diffHtml)
            .replace('{{SCRIPTS}}', options.includeScripts ? this.getScriptTemplate() : '');
    }

    /**
     * Generate DOM tree HTML representation
     */
    generateDomTreeHtml(node, depth = 0) {
        if (!node) return '';

        const indent = '  '.repeat(depth);
        const tagName = node.tagName || node.nodeType;
        const attributes = this.formatAttributes(node.attributes || {});

        let html = `${indent}<div class="dom-node" data-depth="${depth}">\n`;
        html += `${indent}  <div class="node-header">\n`;
        html += `${indent}    <span class="node-tag">&lt;${tagName}${attributes}&gt;</span>\n`;

        if (node.text && node.text.trim()) {
            html += `${indent}    <span class="node-text">${this.escapeHtml(node.text.trim())}</span>\n`;
        }

        html += `${indent}  </div>\n`;

        if (node.children && node.children.length > 0) {
            html += `${indent}  <div class="node-children">\n`;
            for (const child of node.children) {
                html += this.generateDomTreeHtml(child, depth + 1);
            }
            html += `${indent}  </div>\n`;
        }

        html += `${indent}</div>\n`;
        return html;
    }

    /**
     * Generate diff tree HTML representation
     */
    generateDiffTreeHtml(diff) {
        if (!diff || !diff.changes) return '<div class="no-changes">No changes detected</div>';

        let html = '<div class="diff-container">\n';

        for (const change of diff.changes) {
            html += this.generateDiffChangeHtml(change);
        }

        html += '</div>';
        return html;
    }

    /**
     * Generate HTML for individual diff change
     */
    generateDiffChangeHtml(change) {
        const changeClass = `change-${change.type.toLowerCase()}`;
        const icon = this.getChangeIcon(change.type);

        let html = `  <div class="diff-change ${changeClass}">\n`;
        html += `    <div class="change-header">\n`;
        html += `      <span class="change-icon">${icon}</span>\n`;
        html += `      <span class="change-type">${change.type}</span>\n`;
        html += `      <span class="change-path">${change.path || 'Unknown'}</span>\n`;
        html += `    </div>\n`;

        if (change.before || change.after) {
            html += `    <div class="change-content">\n`;

            if (change.before) {
                html += `      <div class="change-before">\n`;
                html += `        <div class="change-label">Before:</div>\n`;
                html += `        <div class="change-value">${this.formatChangeValue(change.before)}</div>\n`;
                html += `      </div>\n`;
            }

            if (change.after) {
                html += `      <div class="change-after">\n`;
                html += `        <div class="change-label">After:</div>\n`;
                html += `        <div class="change-value">${this.formatChangeValue(change.after)}</div>\n`;
                html += `      </div>\n`;
            }

            html += `    </div>\n`;
        }

        html += `  </div>\n`;
        return html;
    }

    /**
     * Generate metadata HTML
     */
    generateMetadataHtml(snapshot) {
        return `
            <div class="metadata">
                <h2>Snapshot Information</h2>
                <div class="metadata-grid">
                    <div class="metadata-item">
                        <strong>Captured:</strong> ${new Date(snapshot.timestamp).toLocaleString()}
                    </div>
                    <div class="metadata-item">
                        <strong>URL:</strong> ${snapshot.metadata?.url || 'Unknown'}
                    </div>
                    <div class="metadata-item">
                        <strong>Title:</strong> ${snapshot.metadata?.title || 'Unknown'}
                    </div>
                    <div class="metadata-item">
                        <strong>Nodes:</strong> ${this.countNodes(snapshot.data)}
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * Generate diff metadata HTML
     */
    generateDiffMetadataHtml(beforeSnapshot, afterSnapshot, summary) {
        const duration = afterSnapshot.timestamp - beforeSnapshot.timestamp;

        return `
            <div class="metadata">
                <h2>Diff Comparison</h2>
                <div class="metadata-grid">
                    <div class="metadata-item">
                        <strong>Before:</strong> ${new Date(beforeSnapshot.timestamp).toLocaleString()}
                    </div>
                    <div class="metadata-item">
                        <strong>After:</strong> ${new Date(afterSnapshot.timestamp).toLocaleString()}
                    </div>
                    <div class="metadata-item">
                        <strong>Duration:</strong> ${duration}ms
                    </div>
                    <div class="metadata-item">
                        <strong>Changes:</strong> ${summary.total}
                    </div>
                </div>
                <div class="diff-summary">
                    <div class="summary-item added">Added: ${summary.added}</div>
                    <div class="summary-item removed">Removed: ${summary.removed}</div>
                    <div class="summary-item modified">Modified: ${summary.modified}</div>
                    <div class="summary-item moved">Moved: ${summary.moved}</div>
                </div>
            </div>
        `;
    }

    /**
     * Render snapshot to canvas
     */
    async renderSnapshotToCanvas(snapshot, options) {
        const ctx = this.context;
        const canvas = this.canvas;

        // Clear canvas
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Set text properties
        ctx.fillStyle = '#333333';
        ctx.font = '12px monospace';

        // Render title
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(`DOM Snapshot - ${snapshot.metadata?.title || 'Unknown'}`, 20, 30);

        // Render metadata
        ctx.font = '12px sans-serif';
        ctx.fillText(`Captured: ${new Date(snapshot.timestamp).toLocaleString()}`, 20, 60);
        ctx.fillText(`URL: ${snapshot.metadata?.url || 'Unknown'}`, 20, 80);

        // Render DOM tree (simplified)
        let y = 120;
        this.renderNodeToCanvas(ctx, snapshot.data, 20, y, 0);
    }

    /**
     * Render diff to canvas
     */
    async renderDiffToCanvas(beforeSnapshot, afterSnapshot, diff, options) {
        const ctx = this.context;
        const canvas = this.canvas;

        // Clear canvas
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Render title
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('DOM Diff Comparison', 20, 30);

        // Render summary
        const summary = this.generateDiffSummary(diff);
        ctx.font = '12px sans-serif';
        ctx.fillText(`Total Changes: ${summary.total}`, 20, 60);

        // Render changes with colors
        let y = 100;
        const colors = {
            'ADDED': '#28a745',
            'REMOVED': '#dc3545',
            'MODIFIED': '#ffc107',
            'MOVED': '#17a2b8'
        };

        for (const change of (diff.changes || []).slice(0, 30)) { // Limit to prevent overflow
            ctx.fillStyle = colors[change.type] || '#333333';
            ctx.fillText(`${change.type}: ${change.path || 'Unknown'}`, 20, y);
            y += 20;

            if (y > canvas.height - 50) break;
        }
    }

    /**
     * Render DOM node to canvas (simplified)
     */
    renderNodeToCanvas(ctx, node, x, y, depth) {
        if (!node || y > this.canvas.height - 50) return y;

        const indent = depth * 20;
        const text = `${'  '.repeat(depth)}<${node.tagName || node.nodeType}>`;

        ctx.fillStyle = '#333333';
        ctx.font = '10px monospace';
        ctx.fillText(text, x + indent, y);

        y += 15;

        if (node.children && depth < 5) { // Limit depth to prevent overflow
            for (const child of node.children.slice(0, 10)) { // Limit children
                y = this.renderNodeToCanvas(ctx, child, x, y, depth + 1);
                if (y > this.canvas.height - 50) break;
            }
        }

        return y;
    }

    /**
     * Generate diff summary
     */
    generateDiffSummary(diff) {
        const summary = { added: 0, removed: 0, modified: 0, moved: 0, total: 0 };

        if (!diff || !diff.changes) return summary;

        for (const change of diff.changes) {
            switch (change.type) {
                case 'ADDED':
                    summary.added++;
                    break;
                case 'REMOVED':
                    summary.removed++;
                    break;
                case 'MODIFIED':
                    summary.modified++;
                    break;
                case 'MOVED':
                    summary.moved++;
                    break;
            }
        }

        summary.total = summary.added + summary.removed + summary.modified + summary.moved;
        return summary;
    }

    /**
     * Utility functions
     */
    countNodes(node, count = 0) {
        if (!node) return count;

        count++;
        if (node.children) {
            for (const child of node.children) {
                count = this.countNodes(child, count);
            }
        }

        return count;
    }

    formatAttributes(attributes) {
        if (!attributes || Object.keys(attributes).length === 0) return '';

        return ' ' + Object.entries(attributes)
            .map(([key, value]) => `${key}="${this.escapeHtml(value)}"`)
            .join(' ');
    }

    formatChangeValue(value) {
        if (typeof value === 'object') {
            return this.escapeHtml(JSON.stringify(value, null, 2));
        }
        return this.escapeHtml(String(value));
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    getChangeIcon(type) {
        const icons = {
            'ADDED': '+',
            'REMOVED': '-',
            'MODIFIED': '~',
            'MOVED': '→'
        };
        return icons[type] || '?';
    }

    async compressData(data) {
        // Placeholder for compression
        // In real implementation, could use CompressionStream or gzip
        return {
            data: data,
            compressed: false,
            originalSize: data.length,
            compressedSize: data.length
        };
    }

    /**
     * HTML template for exports
     */
    getHtmlTemplate() {
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{TITLE}}</title>
    {{STYLES}}
</head>
<body>
    <div class="export-container">
        <header class="export-header">
            <h1>{{TITLE}}</h1>
            <div class="export-info">
                Exported from DOMtrack on ${new Date().toLocaleString()}
            </div>
        </header>

        {{METADATA}}

        <main class="export-content">
            {{CONTENT}}
        </main>
    </div>
    {{SCRIPTS}}
</body>
</html>`;
    }

    /**
     * CSS template for exports
     */
    getStyleTemplate() {
        return `<style>
    body {
        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        line-height: 1.6;
        color: #333;
        background: #f8f9fa;
        margin: 0;
        padding: 20px;
    }

    .export-container {
        max-width: 1200px;
        margin: 0 auto;
        background: white;
        border-radius: 8px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        padding: 30px;
    }

    .export-header {
        border-bottom: 2px solid #e9ecef;
        padding-bottom: 20px;
        margin-bottom: 30px;
    }

    .export-header h1 {
        margin: 0;
        color: #495057;
    }

    .export-info {
        color: #6c757d;
        font-size: 14px;
        margin-top: 10px;
    }

    .metadata {
        background: #f8f9fa;
        border: 1px solid #e9ecef;
        border-radius: 6px;
        padding: 20px;
        margin-bottom: 30px;
    }

    .metadata h2 {
        margin-top: 0;
        color: #495057;
    }

    .metadata-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
        gap: 15px;
        margin-bottom: 20px;
    }

    .metadata-item {
        padding: 10px;
        background: white;
        border-radius: 4px;
        border: 1px solid #dee2e6;
    }

    .diff-summary {
        display: flex;
        gap: 15px;
        flex-wrap: wrap;
    }

    .summary-item {
        padding: 8px 15px;
        border-radius: 4px;
        font-weight: bold;
        color: white;
    }

    .summary-item.added { background: #28a745; }
    .summary-item.removed { background: #dc3545; }
    .summary-item.modified { background: #ffc107; color: #212529; }
    .summary-item.moved { background: #17a2b8; }

    .dom-node {
        margin: 5px 0;
        border-left: 2px solid #e9ecef;
        padding-left: 15px;
    }

    .node-header {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 5px 0;
    }

    .node-tag {
        font-family: 'Consolas', 'Monaco', monospace;
        color: #0969da;
        font-weight: bold;
    }

    .node-text {
        color: #24292f;
        font-style: italic;
    }

    .node-children {
        margin-left: 20px;
    }

    .diff-container {
        font-family: 'Consolas', 'Monaco', monospace;
    }

    .diff-change {
        margin: 10px 0;
        padding: 15px;
        border-radius: 6px;
        border: 1px solid #dee2e6;
    }

    .change-added { background: #d4edda; border-color: #c3e6cb; }
    .change-removed { background: #f8d7da; border-color: #f5c6cb; }
    .change-modified { background: #fff3cd; border-color: #ffeaa7; }
    .change-moved { background: #d1ecf1; border-color: #bee5eb; }

    .change-header {
        display: flex;
        align-items: center;
        gap: 10px;
        font-weight: bold;
        margin-bottom: 10px;
    }

    .change-icon {
        width: 20px;
        text-align: center;
        font-weight: bold;
        font-size: 16px;
    }

    .change-type {
        text-transform: uppercase;
        font-size: 12px;
        padding: 2px 6px;
        border-radius: 3px;
        background: rgba(0,0,0,0.1);
    }

    .change-path {
        color: #6c757d;
        font-size: 14px;
    }

    .change-content {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 20px;
        margin-top: 10px;
    }

    .change-before, .change-after {
        padding: 10px;
        border-radius: 4px;
        background: rgba(0,0,0,0.05);
    }

    .change-label {
        font-weight: bold;
        margin-bottom: 5px;
        font-size: 12px;
        text-transform: uppercase;
    }

    .change-value {
        font-family: 'Consolas', 'Monaco', monospace;
        white-space: pre-wrap;
        word-break: break-all;
    }

    .no-changes {
        text-align: center;
        padding: 40px;
        color: #6c757d;
        font-style: italic;
    }

    @media (max-width: 768px) {
        body { padding: 10px; }
        .export-container { padding: 15px; }
        .metadata-grid { grid-template-columns: 1fr; }
        .diff-summary { flex-direction: column; }
        .change-content { grid-template-columns: 1fr; }
    }
</style>`;
    }

    /**
     * JavaScript template for exports
     */
    getScriptTemplate() {
        return `<script>
    // Interactive features for exported HTML
    document.addEventListener('DOMContentLoaded', function() {
        // Add collapsible functionality to DOM nodes
        const nodeHeaders = document.querySelectorAll('.node-header');
        nodeHeaders.forEach(header => {
            const parent = header.parentElement;
            const children = parent.querySelector('.node-children');

            if (children) {
                header.style.cursor = 'pointer';
                header.addEventListener('click', function() {
                    const isCollapsed = children.style.display === 'none';
                    children.style.display = isCollapsed ? 'block' : 'none';
                    header.style.opacity = isCollapsed ? '1' : '0.6';
                });
            }
        });

        // Add expand/collapse all functionality
        const toolbar = document.createElement('div');
        toolbar.innerHTML = \`
            <button onclick="expandAll()">Expand All</button>
            <button onclick="collapseAll()">Collapse All</button>
        \`;
        toolbar.style.cssText = 'margin: 20px 0; text-align: center;';

        const content = document.querySelector('.export-content');
        if (content) {
            content.insertBefore(toolbar, content.firstChild);
        }
    });

    function expandAll() {
        document.querySelectorAll('.node-children').forEach(el => {
            el.style.display = 'block';
        });
        document.querySelectorAll('.node-header').forEach(el => {
            el.style.opacity = '1';
        });
    }

    function collapseAll() {
        document.querySelectorAll('.node-children').forEach(el => {
            el.style.display = 'none';
        });
        document.querySelectorAll('.node-header').forEach(el => {
            el.style.opacity = '0.6';
        });
    }
</script>`;
    }

    /**
     * Destroy export manager
     */
    destroy() {
        this.canvas = null;
        this.context = null;
    }
}

// Export for use in extension context
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ExportManager;
} else if (typeof window !== 'undefined') {
    window.ExportManager = ExportManager;
}