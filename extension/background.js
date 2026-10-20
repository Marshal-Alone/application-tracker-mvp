const DEFAULT_API_BASE = 'https://application-tracker-mvp.vercel.app';

if (chrome.sidePanel?.setPanelBehavior) {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
}

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.action !== 'saveApplication') return false;

  chrome.storage.local.get(['apiBase'], async (res) => {
    const baseUrl = (res.apiBase || DEFAULT_API_BASE).trim().replace(/\/+$/, '');
    try {
      const response = await fetch(`${baseUrl}/api/applications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request.payload),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success) {
        sendResponse({ success: true, application: data.application });
      } else {
        sendResponse({ success: false, error: data.error || `HTTP ${response.status}` });
      }
    } catch (err) {
      sendResponse({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to reach server',
      });
    }
  });

  return true;
});
