# **DOMtrack** - Real-Time DOM Diff Visualizer
### Tagline: "See Every DOM Change Like a Git Diff"

---

## AI Development Prompt

You are building a Chrome extension called **DOMtrack** - a developer tool that visualizes DOM changes in real-time with a beautiful diff interface similar to Git diffs.

### Core Functionality

**Main Features:**
1. **Snapshot System**: Capture DOM snapshots at any point in time with a single click or automatically before/after user interactions (clicks, form submissions, route changes)

2. **Visual Diff Display**: Show DOM changes in a side-by-side or unified diff view with color coding:
   - Green/added background: New elements added to DOM
   - Red/removed background: Elements removed from DOM
   - Yellow/modified background: Elements whose attributes or text content changed
   - Show exact attribute changes (class added/removed, style changes, data attributes)

3. **Timeline Feature**: Keep a history of all snapshots with timestamps, allowing developers to jump between any two points and see the diff

4. **Smart Filtering**:
   - Filter by element type (div, span, button, etc.)
   - Filter by change type (added, removed, modified)
   - Ignore certain elements (scripts, styles, comments)
   - Search for specific elements by class, id, or tag

5. **Export Capabilities**: Export diffs as HTML reports, JSON, or screenshots for bug reports and documentation

### Technical Architecture

**Extension Structure:**
- **manifest.json**: Chrome extension manifest v3 with necessary permissions (activeTab, storage, scripting)
- **DevTools Panel**: Custom panel in Chrome DevTools where the main UI lives
- **Content Script**: Injected into the page to capture DOM snapshots and detect mutations
- **Background Service Worker**: Manages communication between content script and DevTools panel
- **Popup**: Quick access to start/stop tracking and view recent snapshots

**Key Technologies to Use:**
- **DOM Serialization**: Efficiently serialize DOM trees for comparison
- **Diff Algorithm**: Use a tree diffing algorithm (similar to React's reconciliation) to compare DOM snapshots
- **MutationObserver API**: Optionally track changes in real-time and trigger automatic snapshots
- **Chrome DevTools API**: Create custom DevTools panels
- **Storage API**: Store snapshot history (with size limits)

### UI/UX Design

**DevTools Panel Layout:**
1. **Top Toolbar**:
   - "Capture Snapshot" button (camera icon)
   - "Auto-capture" toggle (captures before/after clicks automatically)
   - "Clear History" button
   - Snapshot selector dropdowns (compare snapshot #1 vs snapshot #2)
   - Filter/search bar

2. **Main Diff View** (split screen):
   - **Left side**: "Before" snapshot with line numbers
   - **Right side**: "After" snapshot with line numbers
   - Color-coded highlighting for changes
   - Expandable/collapsible tree structure
   - Click on any element to see detailed attribute changes

3. **Bottom Info Panel**:
   - Summary stats: "12 elements added, 3 removed, 8 modified"
   - Change type legend with color codes
   - Export options

4. **Sidebar Timeline**:
   - Vertical timeline showing all captured snapshots
   - Timestamp and label for each snapshot
   - Quick preview of change magnitude (bar graph)

**Visual Style**:
- Dark mode by default (matches DevTools theme)
- Use Monaco Editor-style syntax highlighting for HTML
- Smooth animations when expanding/collapsing elements
- Monospace font for code
- Clean, minimal interface focused on the diff

### Advanced Features

1. **Smart Change Detection**:
   - Highlight React component updates specifically
   - Detect framework-specific changes (data-react-id, v-if attributes, etc.)
   - Show component name if detectable

2. **Performance Metrics**:
   - Show snapshot capture time
   - Display DOM tree size and depth
   - Warning if snapshot is too large

3. **Bookmarking**:
   - Let users name snapshots ("Before form submission", "After modal opened")
   - Star important snapshots to prevent auto-deletion

4. **Comparison Modes**:
   - Side-by-side view
   - Unified diff view (like GitHub)
   - Tree view (hierarchical structure)

5. **Integration Helpers**:
   - Generate bug report with snapshot diff
   - Copy element path (CSS selector or XPath)
   - Jump to element in Elements panel

### User Workflow Example

1. Developer opens DOMtrack panel in DevTools
2. Clicks "Capture Snapshot" to save initial state
3. Performs action on the page (clicks a button that should add items to a list)
4. Clicks "Capture Snapshot" again or it auto-captures
5. DOMtrack immediately shows the diff highlighting the newly added list items in green
6. Developer can see exactly which elements were added, with full HTML structure
7. Clicks "Export" to save the diff for documentation

### Error Handling & Edge Cases

- Handle very large DOM trees gracefully (pagination or virtual scrolling)
- Warn when comparing snapshots from different pages
- Handle iframes appropriately (ask user if they want to include iframe content)
- Deal with shadow DOM elements
- Handle dynamic content that changes constantly (timestamps, etc.) - offer ignore patterns

### Testing Scenarios

The extension should work perfectly for:
- React applications with frequent re-renders
- SPAs with client-side routing
- Dynamic forms with conditional fields
- Modal/dialog interactions
- Infinite scroll implementations
- Real-time data updates

### File Structure
```
domtrack/
├── manifest.json
├── devtools/
│   ├── panel.html
│   ├── panel.js
│   ├── panel.css
│   └── devtools.js
├── content/
│   └── content-script.js
├── background/
│   └── service-worker.js
├── popup/
│   ├── popup.html
│   ├── popup.js
│   └── popup.css
├── lib/
│   ├── dom-differ.js (core diff algorithm)
│   └── dom-serializer.js
└── assets/
    └── icons/
```

### Success Metrics
- Diff computation completes in under 100ms for typical web pages
- Supports DOM trees up to 10,000 nodes
- Zero performance impact when not actively capturing
- Intuitive enough that developers understand it without a tutorial

---

**Build this as a production-ready Chrome extension with clean, documented code. Focus on performance, developer experience, and making DOM debugging delightful.**