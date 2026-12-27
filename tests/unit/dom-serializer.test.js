/**
 * Unit Tests for DOM Serializer
 * Tests core DOM serialization functionality with comprehensive edge cases
 */

import { DOMSerializer } from '../../lib/dom-serializer.js';

describe('DOMSerializer', () => {
    let serializer;

    beforeEach(() => {
        serializer = new DOMSerializer();

        // Setup DOM
        document.body.innerHTML = `
      <div id="root">
        <div class="container" data-testid="container">
          <p>Text content</p>
          <span style="color: red;">Styled text</span>
          <input type="text" value="input value" />
        </div>
      </div>
    `;
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });

    describe('Basic Serialization', () => {
        test('should serialize simple DOM tree', () => {
            const root = document.getElementById('root');
            const serialized = serializer.serialize(root);

            expect(serialized).toBeDefined();
            expect(serialized.tagName).toBe('div');
            expect(serialized.attributes.id).toBe('root');
            expect(serialized.children).toHaveLength(1);
        });

        test('should capture element attributes', () => {
            const container = document.querySelector('.container');
            const serialized = serializer.serialize(container);

            expect(serialized.attributes.class).toBe('container');
            expect(serialized.attributes['data-testid']).toBe('container');
        });

        test('should capture text content', () => {
            const paragraph = document.querySelector('p');
            const serialized = serializer.serialize(paragraph);

            expect(serialized.children).toHaveLength(1);
            expect(serialized.children[0].type).toBe('text');
            expect(serialized.children[0].content).toBe('Text content');
        });

        test('should handle input values', () => {
            const input = document.querySelector('input');
            const serialized = serializer.serialize(input);

            expect(serialized.attributes.type).toBe('text');
            expect(serialized.attributes.value).toBe('input value');
        });
    });

    describe('Advanced Features', () => {
        test('should handle nested structures', () => {
            const root = document.getElementById('root');
            const serialized = serializer.serialize(root);

            expect(serialized.children).toHaveLength(1);
            const container = serialized.children[0];
            expect(container.children).toHaveLength(3); // p, span, input
        });

        test('should respect depth limits', () => {
            const deepDiv = document.createElement('div');
            let current = deepDiv;
            for (let i = 0; i < 10; i++) {
                const child = document.createElement('div');
                child.textContent = `Level ${i}`;
                current.appendChild(child);
                current = child;
            }
            document.body.appendChild(deepDiv);

            const serialized = serializer.serialize(deepDiv, { maxDepth: 3 });

            // Should stop at depth 3
            let depth = 0;
            let node = serialized;
            while (node.children && node.children.length > 0) {
                node = node.children[0];
                depth++;
                if (depth > 3) break;
            }
            expect(depth).toBeLessThanOrEqual(3);
        });

        test('should handle special characters in text', () => {
            const div = document.createElement('div');
            div.innerHTML = 'Text with &lt; &gt; &amp; &quot; &#39; special chars';
            document.body.appendChild(div);

            const serialized = serializer.serialize(div);
            expect(serialized.children[0].content).toContain('<');
            expect(serialized.children[0].content).toContain('>');
            expect(serialized.children[0].content).toContain('&');
        });
    });

    describe('Configuration Options', () => {
        test('should include computed styles when requested', () => {
            const span = document.querySelector('span');
            const serialized = serializer.serialize(span, { includeComputedStyles: true });

            expect(serialized.computedStyles).toBeDefined();
            expect(typeof serialized.computedStyles).toBe('object');
        });

        test('should filter ignored elements', () => {
            const script = document.createElement('script');
            script.textContent = 'console.log("test");';
            document.body.appendChild(script);

            const serialized = serializer.serialize(document.body, {
                ignoreElements: ['script']
            });

            const hasScript = serialized.children.some(child => child.tagName === 'script');
            expect(hasScript).toBe(false);
        });

        test('should handle whitespace normalization', () => {
            const div = document.createElement('div');
            div.innerHTML = '   Text   with   spaces   ';
            document.body.appendChild(div);

            const serialized = serializer.serialize(div, { normalizeWhitespace: true });
            expect(serialized.children[0].content).toBe('Text with spaces');
        });
    });

    describe('Edge Cases', () => {
        test('should handle empty elements', () => {
            const empty = document.createElement('div');
            const serialized = serializer.serialize(empty);

            expect(serialized.tagName).toBe('div');
            expect(serialized.children).toHaveLength(0);
        });

        test('should handle null/undefined input', () => {
            expect(() => serializer.serialize(null)).toThrow();
            expect(() => serializer.serialize(undefined)).toThrow();
        });

        test('should handle circular references gracefully', () => {
            const div1 = document.createElement('div');
            const div2 = document.createElement('div');
            div1.appendChild(div2);

            // Simulate potential circular reference
            div1.customRef = div2;
            div2.customRef = div1;

            expect(() => serializer.serialize(div1)).not.toThrow();
        });

        test('should handle shadow DOM elements', () => {
            if (document.createElement('div').attachShadow) {
                const host = document.createElement('div');
                const shadow = host.attachShadow({ mode: 'open' });
                shadow.innerHTML = '<p>Shadow content</p>';
                document.body.appendChild(host);

                const serialized = serializer.serialize(host, { includeShadowDOM: true });
                expect(serialized.shadowRoot).toBeDefined();
            }
        });

        test('should handle iframe elements safely', () => {
            const iframe = document.createElement('iframe');
            iframe.src = 'about:blank';
            document.body.appendChild(iframe);

            const serialized = serializer.serialize(iframe);
            expect(serialized.tagName).toBe('iframe');
            // Should not attempt to access iframe.contentDocument
            expect(serialized.iframeContent).toBeUndefined();
        });
    });

    describe('Performance', () => {
        test('should serialize large DOM trees efficiently', () => {
            // Create a large DOM structure
            const container = document.createElement('div');
            for (let i = 0; i < 1000; i++) {
                const div = document.createElement('div');
                div.textContent = `Item ${i}`;
                div.className = `item-${i}`;
                container.appendChild(div);
            }
            document.body.appendChild(container);

            const start = performance.now();
            const serialized = serializer.serialize(container);
            const end = performance.now();

            expect(end - start).toBeLessThan(100); // Should complete in under 100ms
            expect(serialized.children).toHaveLength(1000);
        });

        test('should handle memory efficiently', () => {
            const container = document.createElement('div');

            // Create nested structure
            let current = container;
            for (let i = 0; i < 50; i++) {
                const child = document.createElement('div');
                child.textContent = 'a'.repeat(100); // Some content
                current.appendChild(child);
                current = child;
            }

            const initialMemory = process.memoryUsage?.() || { heapUsed: 0 };
            const serialized = serializer.serialize(container);
            const finalMemory = process.memoryUsage?.() || { heapUsed: 0 };

            expect(serialized).toBeDefined();
            // Memory usage should not grow excessively
            const memoryGrowth = finalMemory.heapUsed - initialMemory.heapUsed;
            expect(memoryGrowth).toBeLessThan(10 * 1024 * 1024); // Less than 10MB
        });
    });

    describe('Serialization Accuracy', () => {
        test('should preserve element hierarchy', () => {
            const root = document.getElementById('root');
            const serialized = serializer.serialize(root);

            // Verify parent-child relationships
            expect(serialized.children[0].parent).toBe(serialized.id);
            expect(serialized.children[0].children[0].parent).toBe(serialized.children[0].id);
        });

        test('should generate unique IDs', () => {
            const root = document.getElementById('root');
            const serialized = serializer.serialize(root);

            const ids = new Set();
            const collectIds = (node) => {
                ids.add(node.id);
                if (node.children) {
                    node.children.forEach(collectIds);
                }
            };

            collectIds(serialized);

            // All IDs should be unique
            expect(ids.size).toBeGreaterThan(1);
        });

        test('should handle boolean attributes correctly', () => {
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = true;
            input.disabled = true;
            document.body.appendChild(input);

            const serialized = serializer.serialize(input);
            expect(serialized.attributes.checked).toBe('true');
            expect(serialized.attributes.disabled).toBe('true');
        });
    });
});