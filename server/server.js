const path = require('path');
const express = require('express');
const { initializeDatabase, closeDatabase } = require('./database');
const submissionsRouter = require('./routes/submissions');

const PORT = Number(process.env.PORT) || 3000;
const CLIENT_DIR = path.join(__dirname, '..', 'client');

const app = express();

app.use(express.json({ limit: '100kb' }));

// Handle malformed JSON payloads cleanly
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    res.status(400).json({
      success: false,
      error: 'Invalid JSON payload.'
    });
    return;
  }
  next(err);
});

app.use(express.static(CLIENT_DIR));
app.use('/api/submissions', submissionsRouter);

// Return JSON 404 for unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'API endpoint not found.'
  });
});

// Serve the frontend application for any other GET request
app.get('*', (req, res) => {
  res.sendFile(path.join(CLIENT_DIR, 'index.html'));
});

// Centralized error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({
    success: false,
    error: 'An unexpected server error occurred. Please try again.'
  });
});

let serverInstance = null;

async function startServer() {
  await initializeDatabase();

  serverInstance = app.listen(PORT, () => {
    console.log(`Client Deliverable Review Tracker running at http://localhost:${PORT}`);
  });

  return serverInstance;
}

async function shutdown() {
  if (serverInstance) {
    await new Promise((resolve) => serverInstance.close(resolve));
  }
  await closeDatabase();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { app, startServer };
