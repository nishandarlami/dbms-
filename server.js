'use strict';

const express = require('express');
const cors    = require('cors');
const path    = require('path');

// Initialise DB first (runs DDL + seed)
require('./db');

const volunteersRouter            = require('./routes/volunteers');
const distributionRouter          = require('./routes/distribution');
const inventoryRouter             = require('./routes/inventory');
const sqlRouter                   = require('./routes/sql');
const { zonesRouter, restockRouter, schemaRouter } = require('./routes/misc');

const app  = express();
const PORT = process.env.PORT || 3000;

/* ── Middleware ─────────────────────────────────── */
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Serve the frontend (HTML / CSS / app.js) from the parent folder.
// Put disaster-relief.html, style.css, and app.js one level up, or
// change this path to wherever your static files live.
app.use(express.static(path.join(__dirname, 'public')));

/* ── API Routes ─────────────────────────────────── */
app.use('/api/volunteers',  volunteersRouter);
app.use('/api/distribution', distributionRouter);
app.use('/api/inventory',   inventoryRouter);
app.use('/api/zones',       zonesRouter);
app.use('/api/restock',     restockRouter);
app.use('/api/schema',      schemaRouter);
app.use('/api/sql',         sqlRouter);

/* ── Health check ───────────────────────────────── */
app.get('/api/health', (req, res) => {
  res.json({
    status:   'ok',
    engine:   'SQLite 3 (better-sqlite3)',
    database: 'relief_ops_db',
    time:     new Date().toISOString(),
  });
});

/* ── Delivery Summary (view) ────────────────────── */
app.get('/api/summary', (req, res) => {
  const db = require('./db');
  try {
    const rows = db.prepare('SELECT * FROM v_delivery_summary').all();
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ── 404 fallback ───────────────────────────────── */
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
});

/* ── Global error handler ───────────────────────── */
app.use((err, req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message });
});

/* ── Start ──────────────────────────────────────── */
app.listen(PORT, () => {
  console.log(`\n🚨 ReliefOPS backend running → http://localhost:${PORT}`);
  console.log(`   API root  : http://localhost:${PORT}/api`);
  console.log(`   Health    : http://localhost:${PORT}/api/health`);
  console.log(`   Frontend  : place your HTML/CSS/JS in ./public/\n`);
});

module.exports = app;
