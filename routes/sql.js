'use strict';

const express = require('express');
const db      = require('../db');
const router  = express.Router();

/**
 * POST /api/sql
 * Body: { sql: "SELECT * FROM volunteers" }
 *
 * Returns results in the same shape as sql.js db.exec() so the
 * existing frontend runQuery() function needs minimal changes:
 *   { results: [{ columns: [...], values: [[...], ...] }] }
 * or for non-SELECT:
 *   { results: [], changes: N, message: "..." }
 */
router.post('/', (req, res) => {
  const { sql: rawSql } = req.body;
  if (!rawSql || !rawSql.trim()) {
    return res.status(400).json({ error: 'No SQL provided' });
  }

  // Split on semicolons to handle multi-statement input
  const statements = rawSql
    .split(';')
    .map(s => s.trim())
    .filter(Boolean);

  const t0 = Date.now();

  try {
    let lastResults = [];
    let totalChanges = 0;

    for (const stmt of statements) {
      const upper = stmt.toUpperCase().trimStart();

      if (
        upper.startsWith('SELECT') ||
        upper.startsWith('WITH')   ||
        upper.startsWith('EXPLAIN')
      ) {
        // READ path — return rows as columns + values arrays
        const prepared = db.prepare(stmt);
        const rows     = prepared.all();

        if (rows.length === 0) {
          // Still return column names from the statement info
          const cols = prepared.columns().map(c => c.name);
          lastResults = [{ columns: cols, values: [] }];
        } else {
          const columns = Object.keys(rows[0]);
          const values  = rows.map(r => Object.values(r));
          lastResults = [{ columns, values }];
        }
      } else {
        // WRITE path — INSERT / UPDATE / DELETE / CREATE / DROP etc.
        const info = db.prepare(stmt).run();
        totalChanges += info.changes || 0;
        lastResults = [];
      }
    }

    const elapsed = Date.now() - t0;

    res.json({
      results:  lastResults,
      changes:  totalChanges,
      elapsed,
      message:  lastResults.length === 0
        ? `Query executed — ${totalChanges} row(s) affected`
        : undefined,
    });

  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
