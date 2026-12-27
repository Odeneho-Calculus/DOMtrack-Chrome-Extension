/**
 * DOMtrack DevTools Entry Point
 * Creates the DOMtrack panel in Chrome DevTools
 */

console.log('DOMtrack DevTools script loading...');

// Create the DOMtrack panel
chrome.devtools.panels.create(
    'DOMtrack',                    // Panel title
    'assets/icons/icon-32.png',    // Panel icon
    'devtools/panel.html',         // Panel HTML file
    (panel) => {
        console.log('DOMtrack panel created successfully');

        // Panel created callback
        panel.onShown.addListener((window) => {
            console.log('DOMtrack panel shown');

            // Inject panel initialization code
            if (window && window.initializePanel) {
                window.initializePanel();
            }
        });

        panel.onHidden.addListener(() => {
            console.log('DOMtrack panel hidden');
        });
    }
);

console.log('DOMtrack DevTools script loaded');