const DEFAULT_DASHBOARD_URL = 'https://application-tracker-mvp.vercel.app';

const companyEl = document.getElementById('company');
const roleEl = document.getElementById('role');
const statusEl = document.getElementById('status');
const appliedDateEl = document.getElementById('appliedDate');
const locationEl = document.getElementById('location');
const notesEl = document.getElementById('notes');
const statusMsg = document.getElementById('statusMsg');

appliedDateEl.value = new Date().toISOString().split('T')[0];

function showStatus(text, isError = false) {
  statusMsg.textContent = text;
  statusMsg.className = isError ? 'status err' : 'status ok';
}

function scanCurrentTab() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs?.[0];
    if (!tab?.id || !/^https?:\/\//i.test(tab.url || '')) {
      showStatus('Open a job posting tab first.', true);
      return;
    }

    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] }, () => {
      if (chrome.runtime.lastError) {
        showStatus('Unable to read this page.', true);
        return;
      }

      chrome.tabs.sendMessage(tab.id, { action: 'extractJob' }, (res) => {
        if (chrome.runtime.lastError || !res?.job) {
          showStatus('Could not extract fields automatically.', true);
          return;
        }
        const job = res.job;
        if (job.company) companyEl.value = job.company;
        if (job.role) roleEl.value = job.role;
        if (job.location) locationEl.value = job.location;
        if (job.appliedDate) appliedDateEl.value = job.appliedDate;
        if (job.notes) notesEl.value = job.notes;
        showStatus('Captured job details from active tab.');
      });
    });
  });
}

document.getElementById('extractBtn').addEventListener('click', scanCurrentTab);

document.getElementById('openDashboardBtn').addEventListener('click', () => {
  chrome.tabs.create({ url: DEFAULT_DASHBOARD_URL });
});

document.getElementById('captureForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const payload = {
    company: companyEl.value.trim(),
    role: roleEl.value.trim(),
    status: statusEl.value,
    appliedDate: appliedDateEl.value,
    location: locationEl.value.trim(),
    notes: notesEl.value.trim(),
  };

  chrome.runtime.sendMessage({ action: 'saveApplication', payload }, (res) => {
    if (chrome.runtime.lastError || !res?.success) {
      showStatus(res?.error || 'Failed to save application.', true);
      return;
    }
    showStatus('Saved to ApplicationTracker!');
  });
});

scanCurrentTab();
