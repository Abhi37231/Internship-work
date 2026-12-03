const express = require('express');
const { allQuery, getQuery, runQuery } = require('../database');

const router = express.Router();

const ALLOWED_REVIEW_STATUSES = ['Approved', 'Changes Requested'];
const GITHUB_REPO_PATTERN = /^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/.*)?$/;

/**
 * Validates that a string is an HTTP/HTTPS URL pointing to a GitHub repository.
 */
function isValidGitHubRepoUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return false;
  }

  try {
    const parsed = new URL(rawUrl.trim());
    const validProtocol = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    const validHost = parsed.hostname === 'github.com' || parsed.hostname === 'www.github.com';
    return validProtocol && validHost && GITHUB_REPO_PATTERN.test(parsed.pathname);
  } catch {
    return false;
  }
}

/**
 * Validates and normalizes payload fields for creating a new submission.
 */
function validateNewSubmission(body) {
  const errors = {};
  const projectTitle = typeof body?.project_title === 'string' ? body.project_title.trim() : '';
  const githubUrl = typeof body?.github_url === 'string' ? body.github_url.trim() : '';
  const summary = typeof body?.summary === 'string' ? body.summary.trim() : '';

  if (!projectTitle) {
    errors.project_title = 'Project title is required.';
  } else if (projectTitle.length < 3 || projectTitle.length > 120) {
    errors.project_title = 'Project title must be between 3 and 120 characters.';
  }

  if (!githubUrl) {
    errors.github_url = 'GitHub repository URL is required.';
  } else if (githubUrl.length > 300 || !isValidGitHubRepoUrl(githubUrl)) {
    errors.github_url =
      'Please enter a valid GitHub repository URL (e.g., https://github.com/owner/repository).';
  }

  if (!summary) {
    errors.summary = 'Project summary is required.';
  } else if (summary.length < 10 || summary.length > 1000) {
    errors.summary = 'Project summary must be between 10 and 1000 characters.';
  }

  const firstError = Object.values(errors)[0] || null;
  return {
    isValid: Object.keys(errors).length === 0,
    error: firstError,
    errors,
    data: {
      project_title: projectTitle,
      github_url: githubUrl,
      summary
    }
  };
}

/**
 * GET /api/submissions
 * Retrieve all project submissions ordered newest first.
 */
router.get('/', async (req, res, next) => {
  try {
    const submissions = await allQuery(
      `SELECT id, project_title, github_url, summary, status, feedback, created_at, updated_at
       FROM submissions
       ORDER BY datetime(created_at) DESC, id DESC`
    );

    res.status(200).json({
      success: true,
      data: submissions
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/submissions
 * Validate and create a new deliverable submission with Pending status.
 */
router.post('/', async (req, res, next) => {
  try {
    const validation = validateNewSubmission(req.body);
    if (!validation.isValid) {
      res.status(400).json({
        success: false,
        error: validation.error,
        details: validation.errors
      });
      return;
    }

    const now = new Date().toISOString();
    const { project_title, github_url, summary } = validation.data;

    const result = await runQuery(
      `INSERT INTO submissions (project_title, github_url, summary, status, feedback, created_at, updated_at)
       VALUES (?, ?, ?, 'Pending', '', ?, ?)`,
      [project_title, github_url, summary, now, now]
    );

    const created = await getQuery(
      `SELECT id, project_title, github_url, summary, status, feedback, created_at, updated_at
       FROM submissions
       WHERE id = ?`,
      [result.lastID]
    );

    res.status(201).json({
      success: true,
      message: 'Deliverable submitted successfully with Pending status.',
      data: created
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/submissions/:id/review
 * Update submission review status (Approved or Changes Requested) and feedback.
 */
router.patch('/:id/review', async (req, res, next) => {
  try {
    const rawId = req.params.id;
    if (!/^\d+$/.test(rawId)) {
      res.status(400).json({
        success: false,
        error: 'Invalid submission ID.'
      });
      return;
    }

    const submissionId = Number(rawId);
    const existing = await getQuery('SELECT id FROM submissions WHERE id = ?', [submissionId]);
    if (!existing) {
      res.status(404).json({
        success: false,
        error: 'Submission not found.'
      });
      return;
    }

    const status = typeof req.body?.status === 'string' ? req.body.status.trim() : '';
    const feedback = typeof req.body?.feedback === 'string' ? req.body.feedback.trim() : '';

    if (!ALLOWED_REVIEW_STATUSES.includes(status)) {
      res.status(400).json({
        success: false,
        error: "Status must be either 'Approved' or 'Changes Requested'."
      });
      return;
    }

    if (status === 'Changes Requested' && !feedback) {
      res.status(400).json({
        success: false,
        error: 'Feedback comment is mandatory when requesting changes.'
      });
      return;
    }

    if (feedback.length > 1000) {
      res.status(400).json({
        success: false,
        error: 'Feedback comment cannot exceed 1000 characters.'
      });
      return;
    }

    const updatedAt = new Date().toISOString();
    await runQuery(
      `UPDATE submissions
       SET status = ?, feedback = ?, updated_at = ?
       WHERE id = ?`,
      [status, feedback, updatedAt, submissionId]
    );

    const updated = await getQuery(
      `SELECT id, project_title, github_url, summary, status, feedback, created_at, updated_at
       FROM submissions
       WHERE id = ?`,
      [submissionId]
    );

    res.status(200).json({
      success: true,
      message:
        status === 'Approved'
          ? 'Submission marked as Approved.'
          : 'Changes requested with reviewer feedback.',
      data: updated
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
