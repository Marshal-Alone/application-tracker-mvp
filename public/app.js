const API_BASE = '/api/applications';

let allApplications = [];
let activeStatus = '';
let searchTimer = null;

const searchInput = document.getElementById('searchInput');
const filterPills = document.querySelectorAll('.pill');
const applicationsContainer = document.getElementById('applicationsContainer');
const resultCount = document.getElementById('resultCount');

const statTotal = document.getElementById('statTotal');
const statReview = document.getElementById('statReview');
const statInterview = document.getElementById('statInterview');
const statOffer = document.getElementById('statOffer');

const modal = document.getElementById('applicationModal');
const modalTitle = document.getElementById('modalTitle');
const form = document.getElementById('applicationForm');
const editingIdInput = document.getElementById('editingId');
const companyInput = document.getElementById('companyInput');
const roleInput = document.getElementById('roleInput');
const statusInput = document.getElementById('statusInput');
const appliedDateInput = document.getElementById('appliedDateInput');
const locationInput = document.getElementById('locationInput');
const notesInput = document.getElementById('notesInput');
const toastEl = document.getElementById('toast');

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text == null ? '' : String(text);
  return div.innerHTML;
}

function showToast(message, isError = false) {
  toastEl.textContent = message;
  toastEl.className = isError ? 'toast error' : 'toast';
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 2800);
}

function getStatusClass(status) {
  return 'status-' + String(status || 'Applied').toLowerCase().replace(/\s+/g, '-');
}

function getTodayDate() {
  return new Date().toISOString().split('T')[0];
}

function openModal(app = null) {
  if (app) {
    modalTitle.textContent = 'Edit application';
    editingIdInput.value = app._id;
    companyInput.value = app.company || '';
    roleInput.value = app.role || '';
    statusInput.value = app.status || 'Applied';
    appliedDateInput.value = app.appliedDate || getTodayDate();
    locationInput.value = app.location || '';
    notesInput.value = app.notes || '';
  } else {
    modalTitle.textContent = 'Add application';
    editingIdInput.value = '';
    form.reset();
    appliedDateInput.value = getTodayDate();
    statusInput.value = 'Applied';
  }
  modal.classList.remove('hidden');
  companyInput.focus();
}

function closeModal() {
  modal.classList.add('hidden');
  form.reset();
  editingIdInput.value = '';
}

function updateStats(apps) {
  statTotal.textContent = String(apps.length);
  statReview.textContent = String(apps.filter((a) => a.status === 'Under Review').length);
  statInterview.textContent = String(apps.filter((a) => a.status === 'Interview').length);
  statOffer.textContent = String(apps.filter((a) => a.status === 'Offer').length);
}

function renderApplications(apps) {
  resultCount.textContent = `${apps.length} ${apps.length === 1 ? 'entry' : 'entries'}`;

  if (apps.length === 0) {
    applicationsContainer.innerHTML =
      '<div class="empty-state">No applications match your current search or filter.</div>';
    return;
  }

  const statuses = ['Applied', 'Under Review', 'Interview', 'Offer', 'Rejected'];

  applicationsContainer.innerHTML = apps
    .map((app) => {
      const optionsHtml = statuses
        .map(
          (st) =>
            `<option value="${escapeHtml(st)}" ${app.status === st ? 'selected' : ''}>${escapeHtml(st)}</option>`
        )
        .join('');

      return `
        <article class="app-row" data-id="${escapeHtml(app._id)}">
          <div class="app-main">
            <div class="app-title-line">
              <span class="app-role">${escapeHtml(app.role)}</span>
              <span class="app-company">at ${escapeHtml(app.company)}</span>
            </div>
            <div class="app-meta">
              <span>Applied: ${escapeHtml(app.appliedDate)}</span>
              ${app.location ? `<span>Location: ${escapeHtml(app.location)}</span>` : ''}
            </div>
            ${app.notes ? `<p class="app-notes">${escapeHtml(app.notes)}</p>` : ''}
          </div>

          <div>
            <select
              class="status-select ${getStatusClass(app.status)}"
              aria-label="Update status for ${escapeHtml(app.role)} at ${escapeHtml(app.company)}"
              data-action="status"
              data-id="${escapeHtml(app._id)}"
            >
              ${optionsHtml}
            </select>
          </div>

          <div class="app-actions">
            <button class="btn btn-secondary btn-sm" type="button" data-action="edit" data-id="${escapeHtml(app._id)}">Edit</button>
            <button class="btn btn-danger btn-sm" type="button" data-action="delete" data-id="${escapeHtml(app._id)}">Delete</button>
          </div>
        </article>
      `;
    })
    .join('');
}

async function fetchApplications() {
  const params = new URLSearchParams();
  const query = searchInput.value.trim();
  if (query) params.set('search', query);
  if (activeStatus) params.set('status', activeStatus);

  const url = params.toString() ? `${API_BASE}?${params.toString()}` : API_BASE;

  try {
    const res = await fetch(url);
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load applications');

    allApplications = data.applications || [];
    renderApplications(allApplications);

    if (!query && !activeStatus) {
      updateStats(allApplications);
    } else {
      const fullRes = await fetch(API_BASE);
      const fullData = await fullRes.json();
      if (fullRes.ok && fullData.success) updateStats(fullData.applications || []);
    }
  } catch (err) {
    applicationsContainer.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
  }
}

async function handleFormSubmit(event) {
  event.preventDefault();
  const id = editingIdInput.value.trim();
  const payload = {
    company: companyInput.value.trim(),
    role: roleInput.value.trim(),
    status: statusInput.value,
    appliedDate: appliedDateInput.value,
    location: locationInput.value.trim(),
    notes: notesInput.value.trim(),
  };

  try {
    const res = await fetch(id ? `${API_BASE}/${id}` : API_BASE, {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save application');

    closeModal();
    showToast(id ? 'Application updated' : 'Application added');
    await fetchApplications();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function handleStatusChange(id, nextStatus) {
  try {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to update status');
    showToast(`Status updated to ${nextStatus}`);
    await fetchApplications();
  } catch (err) {
    showToast(err.message, true);
    await fetchApplications();
  }
}

async function handleDelete(id) {
  try {
    const res = await fetch(`${API_BASE}/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to delete application');
    showToast('Application deleted');
    await fetchApplications();
  } catch (err) {
    showToast(err.message, true);
  }
}

const extensionModal = document.getElementById('extensionModal');
const guideVideo = document.getElementById('guideVideo');

function closeExtensionModal() {
  extensionModal.classList.add('hidden');
  if (guideVideo && !guideVideo.paused) guideVideo.pause();
}

document.getElementById('openExtensionModalBtn').addEventListener('click', () => {
  extensionModal.classList.remove('hidden');
});
if (window.location.hash === '#extension') {
  extensionModal.classList.remove('hidden');
}
document.getElementById('closeExtensionModalBtn').addEventListener('click', closeExtensionModal);
extensionModal.addEventListener('click', (e) => {
  if (e.target === extensionModal) closeExtensionModal();
});

document.getElementById('openAddModalBtn').addEventListener('click', () => openModal());
document.getElementById('closeModalBtn').addEventListener('click', closeModal);
document.getElementById('cancelModalBtn').addEventListener('click', closeModal);
modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
form.addEventListener('submit', handleFormSubmit);

searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(fetchApplications, 220);
});

filterPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    filterPills.forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    activeStatus = pill.dataset.status || '';
    fetchApplications();
  });
});

applicationsContainer.addEventListener('change', (e) => {
  const select = e.target.closest('select[data-action="status"]');
  if (select) handleStatusChange(select.dataset.id, select.value);
});

applicationsContainer.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const { action, id } = btn.dataset;
  if (action === 'edit') {
    const app = allApplications.find((item) => item._id === id);
    if (app) openModal(app);
  } else if (action === 'delete') {
    handleDelete(id);
  }
});

fetchApplications();
