const DEFAULT_API_BASE = 'https://application-tracker-mvp.vercel.app';
const LOCAL_API_BASE = 'http://localhost:3001';
const JOB_SITE_HOSTS = ['linkedin.com/jobs', 'internshala.com', 'naukri.com', 'indeed.com'];

const captureForm = document.getElementById('captureForm');
const companyEl = document.getElementById('company');
const roleEl = document.getElementById('role');
const statusEl = document.getElementById('status');
const appliedDateEl = document.getElementById('appliedDate');
const locationEl = document.getElementById('location');
const notesEl = document.getElementById('notes');
const statusMsg = document.getElementById('statusMsg');
const hintText = document.getElementById('hintText');
const siteSubtitle = document.getElementById('siteSubtitle');
const saveBtn = document.getElementById('saveBtn');

const settingsPanel = document.getElementById('settingsPanel');
const apiBaseInput = document.getElementById('apiBaseInput');

let isFormDirty = false;
let statusTimer = null;

function todayDate() {
  return new Date().toISOString().split('T')[0];
}

function getHostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function isSupportedJobUrl(url) {
  return JOB_SITE_HOSTS.some((pattern) => String(url || '').includes(pattern));
}

function showStatus(text, tone = 'ok') {
  clearTimeout(statusTimer);
  statusMsg.textContent = text;
  statusMsg.className = `status ${tone}`;
  if (tone !== 'err') {
    statusTimer = setTimeout(() => {
      statusMsg.className = 'status';
      statusMsg.textContent = '';
    }, 3800);
  }
}

function resetForm(keepStatus = false) {
  captureForm.reset();
  statusEl.value = 'Applied';
  appliedDateEl.value = todayDate();
  isFormDirty = false;
  if (!keepStatus) {
    statusMsg.className = 'status';
    statusMsg.textContent = '';
  }
}

function populateFromJob(job, hostname) {
  companyEl.value = job.company || '';
  roleEl.value = job.role || '';
  statusEl.value = job.status || 'Applied';
  appliedDateEl.value = job.appliedDate || todayDate();
  locationEl.value = job.location || '';
  notesEl.value = job.notes || '';
  isFormDirty = false;
  hintText.textContent = hostname ? `Captured from ${hostname}` : 'Captured from active tab';
}

function scanCurrentTab(manual = false) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs?.[0];
    const url = tab?.url || '';
    const hostname = getHostname(url);
    siteSubtitle.textContent = hostname || 'Sidebar ready';

    if (!tab?.id || !/^https?:\/\//i.test(url)) {
      hintText.textContent = 'Open a job posting tab or enter details below.';
      if (manual) showStatus('Open a job posting tab first.', 'err');
      return;
    }

    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] }, () => {
      if (chrome.runtime.lastError) {
        hintText.textContent = 'Page cannot be scanned automatically.';
        if (manual) showStatus('Unable to read this page.', 'err');
        return;
      }

      chrome.tabs.sendMessage(tab.id, { action: 'extractJob' }, (res) => {
        if (chrome.runtime.lastError || !res?.job) {
          hintText.textContent = 'Could not detect fields — enter manually.';
          if (manual) showStatus('Could not extract fields automatically.', 'err');
          return;
        }

        const job = res.job;
        if (!job.company && !job.role) {
          if (job.notes && !notesEl.value) notesEl.value = job.notes;
          hintText.textContent = `No posting detected on ${hostname || 'this page'}.`;
          if (manual) showStatus('No job fields found; enter manually.', 'info');
          return;
        }

        populateFromJob(job, hostname);
        showStatus('Captured job details from active tab.', 'ok');
      });
    });
  });
}

function handleTabChange() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs?.[0];
    const url = tab?.url || '';
    const hostname = getHostname(url);
    siteSubtitle.textContent = hostname || 'Sidebar ready';

    if (!/^https?:\/\//i.test(url)) {
      if (!isFormDirty) hintText.textContent = 'Open a job posting tab or enter details below.';
      return;
    }

    if (isSupportedJobUrl(url)) {
      if (!isFormDirty) {
        scanCurrentTab(false);
      } else {
        hintText.textContent = `New tab (${hostname}) — click Scan tab to load`;
      }
    } else if (!isFormDirty) {
      hintText.textContent = 'Click Scan tab or enter details below.';
    }
  });
}

function toggleSettings(open) {
  if (open) {
    chrome.storage.local.get(['apiBase'], (res) => {
      apiBaseInput.value = res.apiBase || DEFAULT_API_BASE;
      settingsPanel.classList.add('active');
      settingsPanel.setAttribute('aria-hidden', 'false');
    });
  } else {
    settingsPanel.classList.remove('active');
    settingsPanel.setAttribute('aria-hidden', 'true');
  }
}

appliedDateEl.value = todayDate();

captureForm.addEventListener('input', () => {
  isFormDirty = true;
});

document.getElementById('extractBtn').addEventListener('click', () => scanCurrentTab(true));
document.getElementById('scanHeaderBtn').addEventListener('click', () => scanCurrentTab(true));

document.getElementById('clearFormBtn').addEventListener('click', () => {
  resetForm(false);
  hintText.textContent = 'Cleared form — ready to enter or scan.';
});

document.getElementById('openDashboardBtn').addEventListener('click', () => {
  chrome.storage.local.get(['apiBase'], (res) => {
    const raw = (res.apiBase || DEFAULT_API_BASE).trim().replace(/\/+$/, '');
    const base = /^https?:\/\//i.test(raw) ? raw : DEFAULT_API_BASE;
    chrome.tabs.create({ url: `${base}/dashboard` });
  });
});

document.getElementById('openSettingsBtn').addEventListener('click', () => toggleSettings(true));
document.getElementById('closeSettingsBtn').addEventListener('click', () => toggleSettings(false));
document.getElementById('useProdUrlBtn').addEventListener('click', () => {
  apiBaseInput.value = DEFAULT_API_BASE;
});
document.getElementById('useLocalUrlBtn').addEventListener('click', () => {
  apiBaseInput.value = LOCAL_API_BASE;
});

document.getElementById('saveSettingsBtn').addEventListener('click', () => {
  const raw = apiBaseInput.value.trim().replace(/\/+$/, '');
  const nextBase = /^https?:\/\//i.test(raw) ? raw : DEFAULT_API_BASE;
  chrome.storage.local.set({ apiBase: nextBase }, () => {
    toggleSettings(false);
    showStatus(`Using server: ${getHostname(nextBase) || nextBase}`, 'info');
  });
});

captureForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (saveBtn.disabled) return;

  const payload = {
    company: companyEl.value.trim(),
    role: roleEl.value.trim(),
    status: statusEl.value,
    appliedDate: appliedDateEl.value,
    location: locationEl.value.trim(),
    notes: notesEl.value.trim(),
  };

  if (!payload.company || !payload.role) {
    showStatus('Company and Role are required.', 'err');
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';

  chrome.runtime.sendMessage({ action: 'saveApplication', payload }, (res) => {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save application';

    if (chrome.runtime.lastError || !res?.success) {
      showStatus(res?.error || 'Failed to save application.', 'err');
      return;
    }

    resetForm(true);
    hintText.textContent = 'Saved! Open another job or scan again.';
    showStatus('Saved to ApplicationTracker!', 'ok');
  });
});

chrome.tabs.onActivated.addListener(handleTabChange);
chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  if (tab.active && changeInfo.status === 'complete') {
    handleTabChange();
  }
});

scanCurrentTab(false);
