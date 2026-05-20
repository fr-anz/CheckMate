// Background service worker for UI-only mode.
// In UI-only mode, we don't perform network calls from the background.
// Keep this file minimal so the extension can still load a service worker if needed later.

console.log('CheckMate background (UI-only mode): no background network calls will be made.');

// Keep a listener for potential future messages but respond with a non-network placeholder.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'check') {
    sendResponse({ error: 'Background network disabled in UI-only mode. Use popup/content simulated analyzer.' });
  }
  
  // Handle auth page opening
  if (msg && msg.action === 'openAuth') {
    chrome.tabs.create({ url: chrome.runtime.getURL('auth.html') });
  }
});
