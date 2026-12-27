/**
 * Unit Tests for DOM Differ Algorithm
 * Tests tree diffing functionality with Myers' algorithm and LCS optimization
 */

import { DOMDiffer } from '../../lib/dom-differ.js';
import { AdvancedDOMDiffer } from '../../lib/advanced-dom-differ.js';

describe('DOMDiffer', () => {
    let differ;

    beforeEach(() => {
        differ = new DOMDiffer();
    });

    describe('Basic Diff Operations', () => {
        test('should detect added elements', () => {
            const oldTree = {
                id: 'root',
                tagName: 'div',
                children: []
            };

            const newTree = {
                id: 'root',
                tagName: 'div',
                children: [{
                    id: 'child1',
                    tagName: 'p',
                    textContent: 'New paragraph',
                    children: []
                }]
            };

            const diff = differ.diff(oldTree, newTree);

            expect(diff.added).toHaveLength(1);
            expect(diff.added[0].id).toBe('child1');
            expect(diff.added[0].type).toBe('ADDED');
        });

        test('should detect removed elements', () => {
            const oldTree = {
                id: 'root',
                tagName: 'div',
                children: [{
                    id: 'child1',
                    tagName: 'p',
                    textContent: 'Paragraph to remove',
                    children: []
                }]
            };

            const newTree = {
                id: 'root',
                tagName: 'div',
                children: []
            };

            const diff = differ.diff(oldTree, newTree);

            expect(diff.removed).toHaveLength(1);
            expect(diff.removed[0].id).toBe('child1');
            expect(diff.removed[0].type).toBe('REMOVED');
        });

        test('should detect modified elements', () => {
            const oldTree = {
                id: 'root',
                tagName: 'div',
                attributes: { class: 'old-class' },
                children: []
            };

            const newTree = {
                id: 'root',
                tagName: 'div',
                attributes: { class: 'new-class' },
                children: []
            };

            const diff = differ.diff(oldTree, newTree);

            expect(diff.modified).toHaveLength(1);
            expect(diff.modified[0].id).toBe('root');
            expect(diff.modified[0].type).toBe('MODIFIED');
            expect(diff.modified[0].changes.attributes).toBeDefined();
        });

        test('should detect text content changes', () => {
            const oldTree = {
                id: 'root',
                tagName: 'p',
                textContent: 'Old text',
                children: []
            };

            const newTree = {
                id: 'root',
                tagName: 'p',
                textContent: 'New text',
                children: []
            };

            const diff = differ.diff(oldTree, newTree);

            expect(diff.modified).toHaveLength(1);
            expect(diff.modified[0].changes.textContent).toEqual({
                from: 'Old text',
                to: 'New text'
            });
        });
    });

    describe('Complex Diff Scenarios', () => {
        test('should handle nested changes', () => {
            const oldTree = {
                id: 'root',
                tagName: 'div',
                children: [{
                    id: 'container',
                    tagName: 'div',
                    children: [{
                        id: 'item1',
                        tagName: 'p',
                        textContent: 'Item 1',
                        children: []
                    }]
                }]
            };

            const newTree = {
                id: 'root',
                tagName: 'div',
                children: [{
                    id: 'container',
                    tagName: 'div',
                    children: [{
                        id: 'item1',
                        tagName: 'p',
                        textContent: 'Modified Item 1',
                        children: []
                    }, {
                        id: 'item2',
                        tagName: 'p',
                        textContent: 'Item 2',
                        children: []
                    }]
                }]
            };

            const diff = differ.diff(oldTree, newTree);

            expect(diff.added).toHaveLength(1);
            expect(diff.modified).toHaveLength(1);
            expect(diff.added[0].id).toBe('item2');
            expect(diff.modified[0].id).toBe('item1');
        });

        test('should detect element reordering', () => {
            const oldTree = {
                id: 'root',
                tagName: 'div',
                children: [
                    { id: 'item1', tagName: 'p', textContent: 'Item 1', children: [] },
                    { id: 'item2', tagName: 'p', textContent: 'Item 2', children: [] }
                ]
            };

            const newTree = {
                id: 'root',
                tagName: 'div',
                children: [
                    { id: 'item2', tagName: 'p', textContent: 'Item 2', children: [] },
                    { id: 'item1', tagName: 'p', textContent: 'Item 1', children: [] }
                ]
            };

            const diff = differ.diff(oldTree, newTree);

            expect(diff.moved).toHaveLength(2);
            expect(diff.moved.some(m => m.id === 'item1')).toBe(true);
            expect(diff.moved.some(m => m.id === 'item2')).toBe(true);
        });

        test('should handle multiple simultaneous changes', () => {
            const oldTree = {
                id: 'root',
                tagName: 'div',
                children: [
                    { id: 'keep', tagName: 'p', textContent: 'Keep me', children: [] },
                    { id: 'remove', tagName: 'p', textContent: 'Remove me', children: [] },
                    { id: 'modify', tagName: 'p', textContent: 'Modify me', children: [] }
                ]
            };

            const newTree = {
                id: 'root',
                tagName: 'div',
                children: [
                    { id: 'keep', tagName: 'p', textContent: 'Keep me', children: [] },
                    { id: 'modify', tagName: 'p', textContent: 'Modified!', children: [] },
                    { id: 'add', tagName: 'p', textContent: 'Add me', children: [] }
                ]
            };

            const diff = differ.diff(oldTree, newTree);

            expect(diff.added).toHaveLength(1);
            expect(diff.removed).toHaveLength(1);
            expect(diff.modified).toHaveLength(1);
            expect(diff.added[0].id).toBe('add');
            expect(diff.removed[0].id).toBe('remove');
            expect(diff.modified[0].id).toBe('modify');
        });
    });

    describe('Performance Optimization', () => {
        test('should use early termination for large trees', () => {
            // Create large trees
            const createLargeTree = (size, prefix = '') => ({
                id: `root${prefix}`,
                tagName: 'div',
                children: Array.from({ length: size }, (_, i) => ({
                    id: `item${prefix}_${i}`,
                    tagName: 'div',
                    textContent: `Item ${i}`,
                    children: []
                }))
            });

            const oldTree = createLargeTree(1000, '_old');
            const newTree = createLargeTree(1000, '_new');

            const start = performance.now();
            const diff = differ.diff(oldTree, newTree, { maxChanges: 100 });
            const end = performance.now();

            expect(end - start).toBeLessThan(1000); // Should complete quickly
            expect(diff.truncated).toBe(true); // Should indicate truncation
        });

        test('should handle identical trees efficiently', () => {
            const tree = {
                id: 'root',
                tagName: 'div',
                children: Array.from({ length: 100 }, (_, i) => ({
                    id: `item_${i}`,
                    tagName: 'p',
                    textContent: `Item ${i}`,
                    children: []
                }))
            };

            const start = performance.now();
            const diff = differ.diff(tree, tree);
            const end = performance.now();

            expect(end - start).toBeLessThan(50); // Should be very fast
            expect(diff.added).toHaveLength(0);
            expect(diff.removed).toHaveLength(0);
            expect(diff.modified).toHaveLength(0);
        });
    });

    describe('Edge Cases', () => {
        test('should handle null/undefined trees', () => {
            expect(() => differ.diff(null, null)).toThrow();
            expect(() => differ.diff({}, null)).toThrow();
            expect(() => differ.diff(null, {})).toThrow();
        });

        test('should handle malformed tree structures', () => {
            const malformedTree = {
                // Missing required properties
                children: [{ tagName: 'div' }] // Missing id
            };

            expect(() => differ.diff(malformedTree, malformedTree)).toThrow();
        });

        test('should handle circular references', () => {
            const tree1 = { id: 'root', tagName: 'div', children: [] };
            const tree2 = { id: 'root', tagName: 'div', children: [] };

            // Create circular reference
            tree1.children.push(tree1);
            tree2.children.push(tree2);

            expect(() => differ.diff(tree1, tree2)).not.toThrow();
        });
    });
});

describe('AdvancedDOMDiffer', () => {
    let advancedDiffer;

    beforeEach(() => {
        advancedDiffer = new AdvancedDOMDiffer();
    });

    describe('Myers Algorithm Integration', () => {
        test('should use LCS for optimal diff sequences', () => {
            const oldTree = {
                id: 'root',
                tagName: 'div',
                children: [
                    { id: 'a', tagName: 'p', textContent: 'A', children: [] },
                    { id: 'b', tagName: 'p', textContent: 'B', children: [] },
                    { id: 'c', tagName: 'p', textContent: 'C', children: [] }
                ]
            };

            const newTree = {
                id: 'root',
                tagName: 'div',
                children: [
                    { id: 'a', tagName: 'p', textContent: 'A', children: [] },
                    { id: 'd', tagName: 'p', textContent: 'D', children: [] },
                    { id: 'c', tagName: 'p', textContent: 'C', children: [] }
                ]
            };

            const diff = advancedDiffer.diff(oldTree, newTree);

            expect(diff.added).toHaveLength(1);
            expect(diff.removed).toHaveLength(1);
            expect(diff.added[0].id).toBe('d');
            expect(diff.removed[0].id).toBe('b');
        });

        test('should minimize edit distance', () => {
            const createSequence = (chars) => ({
                id: 'root',
                tagName: 'div',
                children: chars.map(char => ({
                    id: char,
                    tagName: 'span',
                    textContent: char,
                    children: []
                }))
            });

            const oldTree = createSequence(['A', 'B', 'C', 'D']);
            const newTree = createSequence(['A', 'C', 'D', 'E']);

            const diff = advancedDiffer.diff(oldTree, newTree);

            // Should find minimal set of changes
            expect(diff.added).toHaveLength(1);
            expect(diff.removed).toHaveLength(1);
            expect(diff.added[0].id).toBe('E');
            expect(diff.removed[0].id).toBe('B');
        });
    });

    describe('Advanced Change Detection', () => {
        test('should detect style-only changes', () => {
            const oldTree = {
                id: 'root',
                tagName: 'div',
                attributes: { style: 'color: red;' },
                children: []
            };

            const newTree = {
                id: 'root',
                tagName: 'div',
                attributes: { style: 'color: blue;' },
                children: []
            };

            const diff = advancedDiffer.diff(oldTree, newTree);

            expect(diff.styleChanged).toHaveLength(1);
            expect(diff.styleChanged[0].id).toBe('root');
            expect(diff.styleChanged[0].type).toBe('STYLE_CHANGED');
        });

        test('should track element position changes', () => {
            const oldTree = {
                id: 'root',
                tagName: 'div',
                children: [
                    { id: 'item1', tagName: 'p', position: 0, children: [] },
                    { id: 'item2', tagName: 'p', position: 1, children: [] }
                ]
            };

            const newTree = {
                id: 'root',
                tagName: 'div',
                children: [
                    { id: 'item2', tagName: 'p', position: 0, children: [] },
                    { id: 'item1', tagName: 'p', position: 1, children: [] }
                ]
            };

            const diff = advancedDiffer.diff(oldTree, newTree);

            expect(diff.moved).toHaveLength(2);
            expect(diff.moved.find(m => m.id === 'item1').fromPosition).toBe(0);
            expect(diff.moved.find(m => m.id === 'item1').toPosition).toBe(1);
        });
    });

    describe('Framework-Aware Diffing', () => {
        test('should detect React component changes', () => {
            const oldTree = {
                id: 'root',
                tagName: 'div',
                attributes: { 'data-reactroot': '' },
                componentInfo: { name: 'MyComponent', props: { value: 1 } },
                children: []
            };

            const newTree = {
                id: 'root',
                tagName: 'div',
                attributes: { 'data-reactroot': '' },
                componentInfo: { name: 'MyComponent', props: { value: 2 } },
                children: []
            };

            const diff = advancedDiffer.diff(oldTree, newTree, {
                frameworkMode: 'react'
            });

            expect(diff.componentChanged).toHaveLength(1);
            expect(diff.componentChanged[0].component).toBe('MyComponent');
            expect(diff.componentChanged[0].propChanges).toEqual({
                value: { from: 1, to: 2 }
            });
        });

        test('should handle Vue.js reactive changes', () => {
            const oldTree = {
                id: 'root',
                tagName: 'div',
                attributes: { 'v-bind:value': '1' },
                vueInfo: { reactive: true, data: { count: 1 } },
                children: []
            };

            const newTree = {
                id: 'root',
                tagName: 'div',
                attributes: { 'v-bind:value': '2' },
                vueInfo: { reactive: true, data: { count: 2 } },
                children: []
            };

            const diff = advancedDiffer.diff(oldTree, newTree, {
                frameworkMode: 'vue'
            });

            expect(diff.reactiveChanged).toHaveLength(1);
            expect(diff.reactiveChanged[0].dataChanges).toEqual({
                count: { from: 1, to: 2 }
            });
        });
    });
});