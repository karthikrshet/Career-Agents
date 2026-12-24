// Clicking the icon is what lets the extension read a page, and only that page.
chrome.action.onClicked.addListener((tab) => {
  if (tab.id === undefined) return;
  void chrome.sidePanel.open({ tabId: tab.id });
  // The panel reads the page again when it was already open. When it is not, nobody listens, which is fine.
  chrome.runtime.sendMessage({ type: "page-allowed", tabId: tab.id }).catch(() => {});
});
