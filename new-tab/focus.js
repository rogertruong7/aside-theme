// Put the cursor in the address bar, like a normal new tab.
//
// Opened from one of Aside's own pages (a chat, Settings), which hide the toolbar, a new
// tab ends up with the cursor nowhere, and an extension can't move it to the address
// bar. A new tab opened from a new tab does get it right. So a freshly opened new tab
// opens another new tab in its place and closes itself, which takes a moment and lands
// the cursor in the address bar.
const freshlyOpened = history.length === 1
  && performance.getEntriesByType('navigation')[0]?.type === 'navigate';
if (freshlyOpened) {
  chrome.storage.session.get('swappedAt').then(({ swappedAt }) => {
    if (Date.now() - (swappedAt || 0) < 2000) return; // this is the replacement
    chrome.tabs.getCurrent((tab) => {
      if (!tab?.active) return;
      chrome.storage.session.set({ swappedAt: Date.now() });
      chrome.tabs.create({ index: tab.index + 1, windowId: tab.windowId }, () => chrome.tabs.remove(tab.id));
    });
  });
}
