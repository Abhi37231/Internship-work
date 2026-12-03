const API_BASE = '/api/submissions';

const state = {
  activeView: 'developer',
  submissions: [],
  isLoading: false,
  devFilter: 'All',
  revFilter: 'All',
  devSearch: '',
  revSearch: '',
  reviewDrafts: {}
};

// DOM Elements
const sidebar = document.getElementById('sidebar');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const openSidebarBtn = document.getElementById('open-sidebar-btn');
const closeSidebarBtn = document.getElementById('close-sidebar-btn');

const navButtons = document.querySelectorAll('.nav-item[data-view]');
const switcherButtons = document.querySelectorAll('.switcher-btn[data-view]');
const developerView = document.getElementById('developer-view');
const reviewerView = document.getElementById('reviewer-view');
const pageTitle = document.getElementById('page-title');
const pageSubtitle = document.getElementById('page-subtitle');

const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const retryLoadBtn = document.getElementById('retry-load-btn');
const globalErrorBanner = document.getElementById('global-error-banner');
const globalErrorText = document.getElementById('global-error-text');
const apiStatusDot = document.getElementById('api-status-dot');
const apiStatusText = document.getElementById('api-status-text');

// Stats elements
const statTotal = document.getElementById('stat-total');
const statPending = document.getElementById('stat-pending');
const statApproved = document.getElementById('stat-approved');
const statChanges = document.getElementById('stat-changes');
const sidebarPendingPill = document.getElementById('sidebar-pending-pill');

// Form elements
const submissionForm = document.getElementById('submission-form');
const projectTitleInput = document.getElementById('project-title');
const githubUrlInput = document.getElementById('github-url');
const summaryInput = document.getElementById('project-summary');
const summaryCharCount = document.getElementById('summary-char-count');
const formErrorAlert = document.getElementById('form-error-alert');
const submitBtn = document.getElementById('submit-btn');
const submitSpinner = document.getElementById('submit-spinner');
const submitBtnText = document.getElementById('submit-btn-text');

const fieldErrors = {
  project_title: document.getElementById('error-project-title'),
  github_url: document.getElementById('error-github-url'),
  summary: document.getElementById('error-summary')
};

// Lists & Filters
const devLoading = document.getElementById('dev-loading');
const revLoading = document.getElementById('rev-loading');
const devList = document.getElementById('dev-submissions-list');
const revList = document.getElementById('rev-submissions-list');
const devSearchInput = document.getElementById('dev-search-input');
const revSearchInput = document.getElementById('rev-search-input');
const devFilterPills = document.getElementById('dev-filter-pills');
const revFilterPills = document.getElementById('rev-filter-pills');
const toastContainer = document.getElementById('toast-container');

/**
 * Escapes HTML special characters to prevent XSS when rendering user content.
 */
function escapeHtml(text) {
  if (text == null) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Ensures URLs use http/https before rendering into href attributes.
 */
function sanitizeHref(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    // Fall through to safe anchor
  }
  return '#';
}

/**
 * Formats an ISO timestamp into a concise, readable local date/time string.
 */
function formatDateTime(isoString) {
  if (!isoString) return 'N/A';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Maps submission status to CSS class suffix.
 */
function getStatusClass(status) {
  if (status === 'Approved') return 'status-approved';
  if (status === 'Changes Requested') return 'status-changes';
  return 'status-pending';
}

/**
 * Displays a dismissible toast notification.
 */
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 180ms ease';
    setTimeout(() => toast.remove(), 200);
  }, 3600);
}

/**
 * Switches between Developer Dashboard and Reviewer Dashboard.
 */
function setActiveView(viewName) {
  state.activeView = viewName === 'reviewer' ? 'reviewer' : 'developer';

  navButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === state.activeView);
  });

  switcherButtons.forEach((btn) => {
    const isActive = btn.dataset.view === state.activeView;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });

  if (state.activeView === 'developer') {
    developerView.classList.remove('hidden');
    reviewerView.classList.add('hidden');
    pageTitle.textContent = 'Developer Dashboard';
    pageSubtitle.textContent =
      'Submit project deliverables with GitHub links and track client review status.';
  } else {
    developerView.classList.add('hidden');
    reviewerView.classList.remove('hidden');
    pageTitle.textContent = 'Reviewer Dashboard';
    pageSubtitle.textContent =
      'Inspect linked GitHub repositories, approve deliverables, or request changes with feedback.';
  }

  if (window.location.hash !== `#${state.activeView}`) {
    history.replaceState(null, '', `#${state.activeView}`);
  }

  closeMobileSidebar();
}

function openMobileSidebar() {
  sidebar.classList.add('open');
  sidebarBackdrop.classList.add('open');
}

function closeMobileSidebar() {
  sidebar.classList.remove('open');
  sidebarBackdrop.classList.remove('open');
}

/**
 * Updates the four KPI summary cards and sidebar pending counter.
 */
function updateStatistics() {
  const total = state.submissions.length;
  const pending = state.submissions.filter((item) => item.status === 'Pending').length;
  const approved = state.submissions.filter((item) => item.status === 'Approved').length;
  const changes = state.submissions.filter((item) => item.status === 'Changes Requested').length;

  statTotal.textContent = String(total);
  statPending.textContent = String(pending);
  statApproved.textContent = String(approved);
  statChanges.textContent = String(changes);
  sidebarPendingPill.textContent = String(pending);
}

/**
 * Filters submissions by status pill and search query.
 */
function getFilteredSubmissions(statusFilter, searchTerm) {
  const query = searchTerm.trim().toLowerCase();

  return state.submissions.filter((item) => {
    const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
    if (!matchesStatus) return false;

    if (!query) return true;
    return (
      item.project_title.toLowerCase().includes(query) ||
      item.summary.toLowerCase().includes(query) ||
      item.github_url.toLowerCase().includes(query) ||
      (item.feedback && item.feedback.toLowerCase().includes(query))
    );
  });
}

/**
 * Renders the feedback callout block for a submission card.
 */
function renderFeedbackCallout(item) {
  if (item.feedback && item.feedback.trim()) {
    const toneClass =
      item.status === 'Approved'
        ? 'feedback-approved'
        : item.status === 'Changes Requested'
          ? 'feedback-changes'
          : '';
    return `
      <div class="feedback-box ${toneClass}">
        <div class="feedback-heading">Reviewer Feedback</div>
        <p class="feedback-text">${escapeHtml(item.feedback)}</p>
      </div>
    `;
  }

  return `
    <div class="feedback-box feedback-empty">
      <div class="feedback-heading">Reviewer Feedback</div>
      <p class="feedback-text feedback-muted">
        ${item.status === 'Pending' ? 'Awaiting reviewer evaluation.' : 'No additional comments provided.'}
      </p>
    </div>
  `;
}

/**
 * Renders the Developer Dashboard submissions list.
 */
function renderDeveloperList() {
  if (state.isLoading && state.submissions.length === 0) {
    devLoading.classList.remove('hidden');
    devList.innerHTML = '';
    return;
  }

  devLoading.classList.add('hidden');
  const items = getFilteredSubmissions(state.devFilter, state.devSearch);

  if (items.length === 0) {
    devList.innerHTML = `
      <div class="empty-state">
        <h3>No deliverables match this view</h3>
        <p>Try clearing your filter or submit a new project deliverable on the left.</p>
      </div>
    `;
    return;
  }

  devList.innerHTML = items
    .map((item) => {
      const safeHref = sanitizeHref(item.github_url);
      return `
        <article class="submission-card" data-id="${item.id}">
          <div class="card-top">
            <div class="card-title-group">
              <span class="card-id">Deliverable #${item.id}</span>
              <h3 class="card-title">${escapeHtml(item.project_title)}</h3>
            </div>
            <span class="status-badge ${getStatusClass(item.status)}">${escapeHtml(item.status)}</span>
          </div>

          <p class="card-summary">${escapeHtml(item.summary)}</p>

          <div class="card-meta-row">
            <a
              class="repo-link"
              href="${escapeHtml(safeHref)}"
              target="_blank"
              rel="noopener noreferrer"
              title="Open repository in new tab"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" stroke-linecap="round" />
                <path d="M15 3h6v6M10 14L21 3" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              <span>${escapeHtml(item.github_url)}</span>
            </a>
            <span>Submitted: ${escapeHtml(formatDateTime(item.created_at))}</span>
            <span>Updated: ${escapeHtml(formatDateTime(item.updated_at))}</span>
          </div>

          ${renderFeedbackCallout(item)}
        </article>
      `;
    })
    .join('');
}

/**
 * Renders the Reviewer Dashboard cards with Approve and Request Changes controls.
 */
function renderReviewerList() {
  if (state.isLoading && state.submissions.length === 0) {
    revLoading.classList.remove('hidden');
    revList.innerHTML = '';
    return;
  }

  revLoading.classList.add('hidden');
  const items = getFilteredSubmissions(state.revFilter, state.revSearch);

  if (items.length === 0) {
    revList.innerHTML = `
      <div class="empty-state">
        <h3>No submissions found in queue</h3>
        <p>Adjust your status filter or search term to view other project deliverables.</p>
      </div>
    `;
    return;
  }

  revList.innerHTML = items
    .map((item) => {
      const safeHref = sanitizeHref(item.github_url);
      const draftFeedback =
        state.reviewDrafts[item.id] !== undefined
          ? state.reviewDrafts[item.id]
          : item.feedback || '';

      return `
        <article class="review-card" data-id="${item.id}">
          <div class="card-top">
            <div class="card-title-group">
              <span class="card-id">Deliverable #${item.id}</span>
              <h3 class="card-title">${escapeHtml(item.project_title)}</h3>
            </div>
            <span class="status-badge ${getStatusClass(item.status)}">${escapeHtml(item.status)}</span>
          </div>

          <p class="card-summary">${escapeHtml(item.summary)}</p>

          <div class="card-meta-row">
            <a
              class="repo-link"
              href="${escapeHtml(safeHref)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" stroke-linecap="round" />
                <path d="M15 3h6v6M10 14L21 3" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              <span>View Repository on GitHub</span>
            </a>
            <span>Submitted: ${escapeHtml(formatDateTime(item.created_at))}</span>
          </div>

          ${item.feedback ? renderFeedbackCallout(item) : ''}

          <div class="review-actions-panel">
            <div class="form-group">
              <label for="feedback-${item.id}" class="form-label">
                Feedback Comment <span class="field-hint">(Required for Request Changes)</span>
              </label>
              <textarea
                id="feedback-${item.id}"
                class="form-control form-textarea review-feedback-input"
                data-id="${item.id}"
                rows="3"
                maxlength="1000"
                placeholder="Write review notes or required changes..."
              >${escapeHtml(draftFeedback)}</textarea>
              <span id="review-error-${item.id}" class="field-error" aria-live="polite"></span>
            </div>

            <div class="review-btn-row">
              <button
                type="button"
                class="btn btn-approve review-action-btn"
                data-action="Approved"
                data-id="${item.id}"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M20 6L9 17l-5-5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>Approve</span>
              </button>

              <button
                type="button"
                class="btn btn-changes review-action-btn"
                data-action="Changes Requested"
                data-id="${item.id}"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" stroke-linecap="round" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>Request Changes</span>
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderAll() {
  updateStatistics();
  renderDeveloperList();
  renderReviewerList();
}

/**
 * Fetches all submissions from GET /api/submissions.
 */
async function fetchSubmissions(showLoadingIndicator = true) {
  if (showLoadingIndicator) {
    state.isLoading = true;
    renderAll();
  }
  refreshIcon.classList.add('spin');
  globalErrorBanner.classList.add('hidden');

  try {
    const response = await fetch(API_BASE);
    const payload = await response.json();

    if (!response.ok || !payload.success) {
      throw new Error(payload.error || 'Failed to load project submissions.');
    }

    state.submissions = Array.isArray(payload.data) ? payload.data : [];
    apiStatusDot.classList.remove('offline');
    apiStatusText.textContent = 'SQLite Connected';
  } catch (err) {
    apiStatusDot.classList.add('offline');
    apiStatusText.textContent = 'Connection Error';
    globalErrorText.textContent = err.message || 'Unable to connect to server.';
    globalErrorBanner.classList.remove('hidden');
  } finally {
    state.isLoading = false;
    refreshIcon.classList.remove('spin');
    renderAll();
  }
}

/**
 * Clears validation errors on the submission form.
 */
function clearFormErrors() {
  formErrorAlert.classList.add('hidden');
  formErrorAlert.textContent = '';

  [projectTitleInput, githubUrlInput, summaryInput].forEach((input) => {
    input.classList.remove('is-invalid');
  });

  Object.values(fieldErrors).forEach((el) => {
    el.textContent = '';
  });
}

/**
 * Performs client-side validation matching server rules for instant UX feedback.
 */
function validateFormInputs() {
  const errors = {};
  const projectTitle = projectTitleInput.value.trim();
  const githubUrl = githubUrlInput.value.trim();
  const summary = summaryInput.value.trim();

  if (!projectTitle || projectTitle.length < 3) {
    errors.project_title = 'Project title must be at least 3 characters.';
  }

  let validUrl = false;
  try {
    const parsed = new URL(githubUrl);
    const isHttp = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    const isGitHub = parsed.hostname === 'github.com' || parsed.hostname === 'www.github.com';
    const hasRepoPath = /^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/.*)?$/.test(parsed.pathname);
    validUrl = isHttp && isGitHub && hasRepoPath;
  } catch {
    validUrl = false;
  }

  if (!githubUrl) {
    errors.github_url = 'GitHub repository URL is required.';
  } else if (!validUrl) {
    errors.github_url = 'Enter a valid GitHub repo URL (e.g., https://github.com/owner/repo).';
  }

  if (!summary || summary.length < 10) {
    errors.summary = 'Project summary must be at least 10 characters.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    payload: {
      project_title: projectTitle,
      github_url: githubUrl,
      summary
    }
  };
}

function applyFieldErrors(errors) {
  if (errors.project_title) {
    projectTitleInput.classList.add('is-invalid');
    fieldErrors.project_title.textContent = errors.project_title;
  }
  if (errors.github_url) {
    githubUrlInput.classList.add('is-invalid');
    fieldErrors.github_url.textContent = errors.github_url;
  }
  if (errors.summary) {
    summaryInput.classList.add('is-invalid');
    fieldErrors.summary.textContent = errors.summary;
  }
}

/**
 * Handles submitting a new deliverable via POST /api/submissions.
 */
async function handleSubmissionSubmit(event) {
  event.preventDefault();
  clearFormErrors();

  const validation = validateFormInputs();
  if (!validation.isValid) {
    applyFieldErrors(validation.errors);
    return;
  }

  submitBtn.disabled = true;
  submitSpinner.classList.remove('hidden');
  submitBtnText.textContent = 'Submitting...';

  try {
    const response = await fetch(API_BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validation.payload)
    });

    const result = await response.json();
    if (!response.ok || !result.success) {
      if (result.details) {
        applyFieldErrors(result.details);
      }
      formErrorAlert.textContent = result.error || 'Submission failed.';
      formErrorAlert.classList.remove('hidden');
      showToast(result.error || 'Failed to submit deliverable.', 'error');
      return;
    }

    state.submissions.unshift(result.data);
    submissionForm.reset();
    summaryCharCount.textContent = '0 / 1000';
    state.devFilter = 'All';
    updateFilterPills(devFilterPills, 'All');
    renderAll();
    showToast('Deliverable submitted with Pending status!', 'success');
  } catch (err) {
    formErrorAlert.textContent = 'Network error while submitting deliverable.';
    formErrorAlert.classList.remove('hidden');
    showToast('Network error while submitting deliverable.', 'error');
  } finally {
    submitBtn.disabled = false;
    submitSpinner.classList.add('hidden');
    submitBtnText.textContent = 'Submit Deliverable';
  }
}

/**
 * Handles Approve or Request Changes via PATCH /api/submissions/:id/review.
 */
async function handleReviewAction(submissionId, status) {
  const card = revList.querySelector(`.review-card[data-id="${submissionId}"]`);
  if (!card) return;

  const textarea = card.querySelector('.review-feedback-input');
  const errorEl = document.getElementById(`review-error-${submissionId}`);
  const buttons = card.querySelectorAll('.review-action-btn');

  const feedback = textarea ? textarea.value.trim() : '';
  if (errorEl) errorEl.textContent = '';
  if (textarea) textarea.classList.remove('is-invalid');

  if (status === 'Changes Requested' && !feedback) {
    if (textarea) {
      textarea.classList.add('is-invalid');
      textarea.focus();
    }
    if (errorEl) {
      errorEl.textContent = 'Please provide feedback explaining the requested changes.';
    }
    showToast('Feedback comment is required when requesting changes.', 'error');
    return;
  }

  buttons.forEach((btn) => {
    btn.disabled = true;
  });

  try {
    const response = await fetch(`${API_BASE}/${submissionId}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, feedback })
    });

    const result = await response.json();
    if (!response.ok || !result.success) {
      if (errorEl) {
        errorEl.textContent = result.error || 'Could not update review.';
      }
      showToast(result.error || 'Failed to save review.', 'error');
      return;
    }

    const index = state.submissions.findIndex((item) => item.id === submissionId);
    if (index !== -1) {
      state.submissions[index] = result.data;
    }
    state.reviewDrafts[submissionId] = result.data.feedback || '';

    renderAll();
    showToast(
      status === 'Approved'
        ? `Deliverable #${submissionId} approved.`
        : `Changes requested for Deliverable #${submissionId}.`,
      'success'
    );
  } catch (err) {
    if (errorEl) {
      errorEl.textContent = 'Network error while updating review.';
    }
    showToast('Network error while saving review.', 'error');
  } finally {
    buttons.forEach((btn) => {
      btn.disabled = false;
    });
  }
}

function updateFilterPills(container, activeStatus) {
  container.querySelectorAll('.filter-pill').forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.status === activeStatus);
  });
}

// Event Listeners
openSidebarBtn.addEventListener('click', openMobileSidebar);
closeSidebarBtn.addEventListener('click', closeMobileSidebar);
sidebarBackdrop.addEventListener('click', closeMobileSidebar);

navButtons.forEach((btn) => {
  btn.addEventListener('click', () => setActiveView(btn.dataset.view));
});

switcherButtons.forEach((btn) => {
  btn.addEventListener('click', () => setActiveView(btn.dataset.view));
});

refreshBtn.addEventListener('click', () => fetchSubmissions(false));
retryLoadBtn.addEventListener('click', () => fetchSubmissions(true));

submissionForm.addEventListener('submit', handleSubmissionSubmit);

summaryInput.addEventListener('input', () => {
  summaryCharCount.textContent = `${summaryInput.value.length} / 1000`;
});

devSearchInput.addEventListener('input', (e) => {
  state.devSearch = e.target.value;
  renderDeveloperList();
});

revSearchInput.addEventListener('input', (e) => {
  state.revSearch = e.target.value;
  renderReviewerList();
});

devFilterPills.addEventListener('click', (e) => {
  const pill = e.target.closest('.filter-pill');
  if (!pill) return;
  state.devFilter = pill.dataset.status;
  updateFilterPills(devFilterPills, state.devFilter);
  renderDeveloperList();
});

revFilterPills.addEventListener('click', (e) => {
  const pill = e.target.closest('.filter-pill');
  if (!pill) return;
  state.revFilter = pill.dataset.status;
  updateFilterPills(revFilterPills, state.revFilter);
  renderReviewerList();
});

revList.addEventListener('input', (e) => {
  const textarea = e.target.closest('.review-feedback-input');
  if (!textarea) return;
  const id = Number(textarea.dataset.id);
  state.reviewDrafts[id] = textarea.value;
  textarea.classList.remove('is-invalid');
  const errorEl = document.getElementById(`review-error-${id}`);
  if (errorEl) errorEl.textContent = '';
});

revList.addEventListener('click', (e) => {
  const actionBtn = e.target.closest('.review-action-btn');
  if (!actionBtn) return;
  const id = Number(actionBtn.dataset.id);
  const status = actionBtn.dataset.action;
  handleReviewAction(id, status);
});

// Initialize Application
const initialView = window.location.hash === '#reviewer' ? 'reviewer' : 'developer';
setActiveView(initialView);
fetchSubmissions(true);
