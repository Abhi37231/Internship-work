# Client Deliverable Review Tracker

A full-stack **Client Deliverable Review Tracker** web application where developers submit project deliverables with GitHub repository links, and reviewers inspect linked repositories, approve submissions, or request changes with mandatory feedback.

---

## Features

### Developer Dashboard
- Submit new project deliverables (`Project Title`, `GitHub Repository URL`, `Project Description / Summary`).
- Client-side and server-side input validation.
- Automatic assignment of `Pending` status on creation.
- Live statistics cards (`Total Submissions`, `Pending`, `Approved`, `Changes Requested`).
- Search and status filter pills (`All`, `Pending`, `Approved`, `Changes Requested`).
- Displays reviewer feedback whenever available.

### Reviewer Dashboard
- Dedicated reviewer queue accessible from the sidebar navigation or top view switcher.
- Displays project title, summary, submission date, current status badge, and clickable GitHub repository link.
- **Approve** button to mark a deliverable as `Approved` (with optional reviewer notes).
- **Request Changes** button that enforces a mandatory feedback comment before updating status to `Changes Requested`.
- Immediate UI updates, confirmation toast notifications, and persistent SQLite storage.

---

## Technology Stack

- **Frontend:** HTML5, CSS3 (responsive SaaS layout), Vanilla JavaScript (Fetch API)
- **Backend:** Node.js, Express.js
- **Database:** SQLite (`sqlite3`)
- **API Style:** REST JSON API

---

## Project Structure

```text
.
├── client/
│   ├── css/
│   │   └── style.css          # Responsive SaaS styling (desktop, tablet, mobile)
│   ├── js/
│   │   └── app.js             # Frontend state, API calls, validation, rendering
│   └── index.html             # Single-page dashboard shell (Developer & Reviewer views)
├── database/
│   └── submissions.db         # SQLite database (auto-created & seeded on startup)
├── screenshots/
│   ├── developer-dashboard.png
│   ├── reviewer-dashboard.png
│   ├── mobile-developer-dashboard.png
│   └── mobile-sidebar-open.png
├── server/
│   ├── routes/
│   │   └── submissions.js     # Express REST API routes & validation
│   ├── database.js            # SQLite connection, schema init & demo seed data
│   └── server.js              # Express server entry point & static hosting
├── .gitignore
├── package.json
└── README.md
```

---

## REST API Endpoints

The backend exposes **three** REST API endpoints under `/api/submissions`:

1. **`GET /api/submissions`**
   - Retrieves all project submissions ordered newest first.
   - Returns `200 OK` with `{ success: true, data: [...] }`.

2. **`POST /api/submissions`**
   - Validates `project_title` (3–120 chars), `github_url` (valid `github.com/owner/repo` URL), and `summary` (10–1000 chars).
   - Saves the submission with `Pending` status.
   - Returns `201 Created` on success, or `400 Bad Request` with validation errors.

3. **`PATCH /api/submissions/:id/review`**
   - Updates `status` (`Approved` or `Changes Requested`) and `feedback`.
   - Enforces non-empty `feedback` when `status` is `Changes Requested`.
   - Returns `200 OK` on success, `400 Bad Request` on invalid input, or `404 Not Found` if the ID does not exist.

---

## SQLite Database Schema

Table: `submissions`

| Column | Type | Description |
| --- | --- | --- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | Unique submission ID |
| `project_title` | `TEXT NOT NULL` | Title of the deliverable |
| `github_url` | `TEXT NOT NULL` | GitHub repository URL |
| `summary` | `TEXT NOT NULL` | Short description of deliverables |
| `status` | `TEXT NOT NULL` | `Pending`, `Approved`, or `Changes Requested` |
| `feedback` | `TEXT DEFAULT ''` | Reviewer feedback comment |
| `created_at` | `TEXT NOT NULL` | ISO-8601 creation timestamp |
| `updated_at` | `TEXT NOT NULL` | ISO-8601 last-update timestamp |

On first startup, if `submissions` is empty, the application automatically creates the table and seeds **6 realistic demo submissions** across all three statuses.

---

## Running Locally on Windows (VS Code or PowerShell)

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended; tested on Node v24.18.1)
- npm (included with Node.js)

### Steps Using PowerShell
1. Open **PowerShell** and navigate to the project folder:
   ```powershell
   cd "C:\Users\Dell\Desktop\Internship"
   ```
2. Install dependencies:
   ```powershell
   npm install
   ```
3. Start the server:
   ```powershell
   npm start
   ```
4. Open your browser and visit:
   ```text
   http://localhost:3000
   ```

### Steps Using VS Code
1. Open VS Code and select **File → Open Folder...** (`C:\Users\Dell\Desktop\Internship`).
2. Open the integrated terminal (**Ctrl + `**).
3. Run `npm install` (first time only), then `npm start`.
4. Ctrl+Click `http://localhost:3000` in the terminal output to launch the app in your browser.

---

## Screenshots

### Developer Dashboard (Desktop)
![Developer Dashboard](screenshots/developer-dashboard.png)

### Reviewer Dashboard (Desktop)
![Reviewer Dashboard](screenshots/reviewer-dashboard.png)

### Responsive Mobile View
![Mobile Developer Dashboard](screenshots/mobile-developer-dashboard.png)
