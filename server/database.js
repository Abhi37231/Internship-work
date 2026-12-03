const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const DB_DIR = path.join(__dirname, '..', 'database');
const DB_PATH = path.join(DB_DIR, 'submissions.db');

let dbInstance = null;

/**
 * Returns the singleton SQLite database connection, creating the database
 * directory if it does not already exist.
 */
function getDb() {
  if (!dbInstance) {
    fs.mkdirSync(DB_DIR, { recursive: true });
    dbInstance = new sqlite3.Database(DB_PATH);
  }
  return dbInstance;
}

/**
 * Executes an INSERT, UPDATE, DELETE, or DDL SQL statement.
 * Resolves with `{ lastID, changes }`.
 */
function runQuery(sql, params = []) {
  const db = getDb();
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) {
        reject(err);
        return;
      }
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

/**
 * Executes a SELECT query returning a single row or undefined.
 */
function getQuery(sql, params = []) {
  const db = getDb();
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(row);
    });
  });
}

/**
 * Executes a SELECT query returning all matching rows.
 */
function allQuery(sql, params = []) {
  const db = getDb();
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(rows);
    });
  });
}

const DEMO_SUBMISSIONS = [
  {
    project_title: 'E-Commerce Checkout Microservice',
    github_url: 'https://github.com/acme-studio/ecommerce-checkout-api',
    summary:
      'Stripe payment intent integration with idempotency keys, webhook signature verification, and automated order confirmation emails.',
    status: 'Approved',
    feedback:
      'Clean webhook signature verification and thorough error handling. Ready for staging deployment.',
    daysAgo: 5
  },
  {
    project_title: 'Healthcare Appointment Portal',
    github_url: 'https://github.com/acme-studio/medbook-patient-portal',
    summary:
      'Patient intake workflow, real-time slot availability calendar, and automated SMS appointment reminder scheduler.',
    status: 'Changes Requested',
    feedback:
      'Please add server-side validation for overlapping time slots and escape patient notes before rendering in the admin view.',
    daysAgo: 4
  },
  {
    project_title: 'Inventory Sync CLI & Worker',
    github_url: 'https://github.com/acme-studio/warehouse-inventory-sync',
    summary:
      'Scheduled background worker reconciling SKU stock levels between retail POS terminals and the central SQLite warehouse store.',
    status: 'Approved',
    feedback:
      'Tested batch reconciliation with 10,000 SKUs; exponential retry backoff behaves as expected. Approved.',
    daysAgo: 3
  },
  {
    project_title: 'SaaS Billing & Invoice Engine',
    github_url: 'https://github.com/acme-studio/saas-invoice-engine',
    summary:
      'Multi-currency PDF invoice generator, prorated subscription plan upgrades, and downloadable quarterly tax summary exports.',
    status: 'Changes Requested',
    feedback:
      'Tax calculation rounds down on EUR invoices under 10 EUR. Please switch to integer minor-unit arithmetic and add unit tests.',
    daysAgo: 2
  },
  {
    project_title: 'Customer Analytics Dashboard',
    github_url: 'https://github.com/acme-studio/customer-analytics-ui',
    summary:
      'Interactive retention cohort charts, CSV export pipeline, and role-based KPI cards built for client executive reporting.',
    status: 'Pending',
    feedback: '',
    daysAgo: 1
  },
  {
    project_title: 'Real-Time Support Ticket Queue',
    github_url: 'https://github.com/acme-studio/support-triage-queue',
    summary:
      'Priority-based ticket routing engine with SLA breach indicators, agent assignment filters, and keyboard navigation shortcuts.',
    status: 'Pending',
    feedback: '',
    daysAgo: 0
  }
];

/**
 * Creates the submissions table if missing and seeds realistic demo records
 * when the database is empty.
 */
async function initializeDatabase() {
  await runQuery(`
    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_title TEXT NOT NULL,
      github_url TEXT NOT NULL,
      summary TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Changes Requested')),
      feedback TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

  const row = await getQuery('SELECT COUNT(*) AS count FROM submissions');
  if (row && row.count === 0) {
    const now = Date.now();
    for (const item of DEMO_SUBMISSIONS) {
      const createdAt = new Date(now - item.daysAgo * 24 * 60 * 60 * 1000).toISOString();
      const updatedAt =
        item.status === 'Pending'
          ? createdAt
          : new Date(now - item.daysAgo * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000).toISOString();

      await runQuery(
        `INSERT INTO submissions (project_title, github_url, summary, status, feedback, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          item.project_title,
          item.github_url,
          item.summary,
          item.status,
          item.feedback,
          createdAt,
          updatedAt
        ]
      );
    }
  }
}

/**
 * Closes the active SQLite database connection gracefully.
 */
function closeDatabase() {
  return new Promise((resolve, reject) => {
    if (!dbInstance) {
      resolve();
      return;
    }
    const db = dbInstance;
    dbInstance = null;
    db.close((err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });
}

module.exports = {
  DB_PATH,
  runQuery,
  getQuery,
  allQuery,
  initializeDatabase,
  closeDatabase
};
