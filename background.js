// Background service worker for the Chrome extension

chrome.runtime.onInstalled.addListener(() => {
    console.log('Phone Webcam Viewer extension installed');

    // Set default values
    chrome.storage.local.set({
        serverUrl: 'ws://localhost:8080/ws',
        autoConnect: false
    });
});

// Handle messages from popup or content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'getStatus') {
        // Return connection status
        chrome.storage.local.get(['connected'], (result) => {
            sendResponse({ connected: result.connected || false });
        });
        return true; // Keep channel open for async response
    }
});

// Keep service worker alive
chrome.runtime.onConnect.addListener((port) => {
    console.log('Port connected:', port.name);
});
